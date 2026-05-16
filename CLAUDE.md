# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Projet

NightMap — PWA de carte collaborative pour la vie nocturne (bars, cocktail bars, boîtes, beer halls). Monorepo pnpm + Turborepo. Spec produit dans `NightMap_Spec.docx`.

## Commandes

Toutes les commandes pnpm s'exécutent depuis la racine sauf indication contraire.

```bash
# Dev (lance tout en parallèle via Turbo : api + web + types --watch)
pnpm dev

# Cibler un workspace seul
pnpm --filter @nightmap/web dev          # Vite sur :5173
pnpm --filter @nightmap/api dev          # Fastify sur :3001 (tsx watch)
pnpm --filter @nightmap/types dev        # tsc --watch (consommé par api/web)

# Build / lint / format
pnpm build                                # turbo build (respecte ^build)
pnpm --filter @nightmap/web lint          # eslint src
pnpm format                               # prettier sur **/*.{ts,tsx,md}

# Typecheck sans émettre (utilisé fréquemment pour valider)
pnpm --filter @nightmap/web exec tsc --noEmit
pnpm --filter @nightmap/api exec tsc --noEmit

# Base de données (depuis apps/api)
pnpm --filter @nightmap/api db:generate   # prisma generate
pnpm --filter @nightmap/api db:migrate    # prisma migrate dev
pnpm --filter @nightmap/api db:push       # prisma db push (sync sans migration)
pnpm --filter @nightmap/api seed          # tsx scripts/seed.ts

# DB locale Dockerisée (PostGIS, exposée sur :5438)
docker compose up -d
```

Pas de suite de tests configurée à ce stade.

## Setup local

1. `docker compose up -d` — lance PostgreSQL+PostGIS sur `localhost:5438` (user/db/password = `nightmap`).
2. Créer `apps/api/.env` à partir de `apps/api/.env.example` (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `FRONTEND_URL`, `PORT`).
3. Créer `apps/web/.env` avec `VITE_MAPBOX_TOKEN` (mapbox.com) et `VITE_API_URL` (par défaut `http://localhost:3001`).
4. `pnpm --filter @nightmap/api db:migrate` puis `pnpm dev`.

Note : `@nightmap/types` émet du JS compilé (`dist/`) consommé par `apps/api` et `apps/web`. Il doit être buildé au moins une fois ou tourner en `--watch` (inclus dans `pnpm dev`).

## Architecture

### Monorepo (pnpm workspaces + Turbo)

- `apps/api` — Fastify + Better Auth + Prisma (ESM, `type: "module"`)
- `apps/web` — React 18 + Vite + TypeScript + Tailwind, alias `@/* → src/*`
- `packages/types` — types partagés `@nightmap/types`, importés en `workspace:*`

`tsconfig.base.json` à la racine définit ES2022 / ESNext / strict / `moduleResolution: bundler`. Chaque sous-projet l'étend et override ce qui est nécessaire (l'API repasse en `moduleResolution: node`).

### Backend (apps/api)

Point d'entrée [src/index.ts](apps/api/src/index.ts). Tous les routes plugins sont préfixés `/api` sauf `liveRoutes` (WebSocket à `/ws/...`). Chaque handler récupère la session via `auth.api.getSession({ headers: request.headers as any })` et renvoie 401 si absente.

**Better Auth ↔ Fastify** ([src/index.ts:31](apps/api/src/index.ts#L31)) : Better Auth attend un Web `Request`. Fastify ayant déjà parsé le body, on reconstruit manuellement un `Request` à partir de `request.headers/body/url`, on délègue à `auth.handler()`, puis on recopie status + headers + body dans la `reply`. Ne pas remplacer par `toNodeHandler` — ça consommerait `request.raw` une seconde fois et casserait le flow.

**Schéma Prisma** ([prisma/schema.prisma](apps/api/prisma/schema.prisma)) — modèles métier :
- `Place` (pin personnel), `Visit` (note/rating sur un Place), `Group`+`GroupMember` (groupes d'amis), `Barathon`+`BarathonStop`+`BarathonParticipant` (circuits), `Friendship` (relations bidirectionnelles).
- Tables Better Auth : `User`, `Session`, `Account`, `Verification` (gérées par l'adapter Prisma).
- Enums : `PlaceType`, `GroupRole`, `BarathonStatus`, `FriendshipStatus`.

**Cache POIs Overpass** ([src/lib/overpass.ts](apps/api/src/lib/overpass.ts)) — quand l'utilisateur déplace la carte, le front demande `GET /api/pois?lat&lng&radius` ([src/routes/pois.ts](apps/api/src/routes/pois.ts)). On découpe la planète en cellules de 0.1° (~11×7 km à 48°N), on sert immédiatement les POIs en cache pour les cellules du disque, et on déclenche `scheduleRefreshIfNeeded` en background (TTL 7 jours) qui interroge `overpass-api.de` cellule par cellule de façon sérielle pour ne pas la saturer. Les tables `PoiSnapshot` et `PoiCell` sont créées par la migration `20260514220000_pois_cache` mais ne figurent pas dans le `schema.prisma` — toute modification du schéma POI doit être faite en SQL brut ou en ajoutant ces models à `schema.prisma` avant `prisma migrate`. Un Set in-process (`refreshing`) évite le double-fetch d'une même cellule.

**WebSocket live** ([src/routes/live.ts](apps/api/src/routes/live.ts)) — `GET /ws/barathon/:id` via `@fastify/websocket`. Chaque barathon a une `room` (Set de connexions) en mémoire. Le serveur n'accepte que les barathons `status: "active"` et les utilisateurs créateur/participants. Messages JSON `peer_position` / `peer_joined` / `peer_left`. State purement in-memory : un redémarrage perd les positions courantes mais pas les barathons.

### Frontend (apps/web)

Routing dans [src/App.tsx](apps/web/src/App.tsx) — routes publiques `/login`+`/register`, sinon `AppLayout` protégé par `useSession` (Better Auth React) qui redirige sur `/login`. `BottomNav` est rendu globalement sous toutes les pages internes.

**State** :
- Server state → TanStack Query (provider dans [src/main.tsx](apps/web/src/main.tsx), `staleTime: 60s`). Toutes les mutations invalident manuellement leur `queryKey`.
- UI/client state → Zustand (`src/stores`).
- Forms → react-hook-form + zod via `@hookform/resolvers`.

**API** : axios instance dans [src/lib/api.ts](apps/web/src/lib/api.ts) avec `withCredentials: true` (cookies Better Auth). Tous les domaines exposent un objet API typé (`placesApi`, `barathonsApi`, `groupsApi`, `friendsApi`, `usersApi`, `statsApi`, `barathonParticipantsApi`). Le dev server Vite proxy `/api → :3001` ([vite.config.ts](apps/web/vite.config.ts)).

**Auth client** ([src/lib/auth-client.ts](apps/web/src/lib/auth-client.ts)) — `createAuthClient` de `better-auth/react` typé `any` volontairement (incompatibilités de types avec Better Auth en l'état). Re-export `signIn`/`signUp`/`signOut`/`useSession`.

**Carte** ([src/components/map/MapView.tsx](apps/web/src/components/map/MapView.tsx)) — Mapbox GL JS. Deux sources GeoJSON : pins personnels (`nm-places`) et POIs nearby (`nm-pois`), chacune avec un glow + un layer principal + un layer texte. Les POIs s'affichent progressivement par batchs de 5 toutes les 80 ms côté `MapPage` pour l'effet visuel.

**Hooks notables** :
- [hooks/useGeolocation.ts](apps/web/src/hooks/useGeolocation.ts) — `navigator.geolocation` avec fallback.
- [hooks/useNearbyPois.ts](apps/web/src/hooks/useNearbyPois.ts) — appelle `/api/pois` quand la position bouge, filtre côté client par `PlaceType`.
- [hooks/useLiveBarathon.ts](apps/web/src/hooks/useLiveBarathon.ts) — gère la WebSocket d'un barathon actif, push la position toutes les 8 s, expose `peers` indexés par userId. L'URL est dérivée de `VITE_API_URL` en remplaçant `http` → `ws`.

**Thème** ([tailwind.config.ts](apps/web/tailwind.config.ts)) — direction "Néon Maximaliste" : palette `neon.purple/pink/cyan/blue` + `dark.500-900`, gradients `gradient-neon`/`gradient-card`/`gradient-bg`, ombres `shadow-neon-*`. `darkMode: "class"`, `ThemeProvider` dans [src/lib/theme.tsx](apps/web/src/lib/theme.tsx). PWA enregistrée via `/sw.js` dans `main.tsx`.

### Types partagés

`@nightmap/types` n'exporte que des types/interfaces (Place, Visit, Barathon, Group, User, dto). Les enums (`PlaceType`, etc.) sont définis ici **et** côté Prisma — garder les deux alignés lors d'une modif de schéma.

## Conventions de travail

- Réponses utilisateur en français (cohérent avec les commentaires et messages d'erreur du code existant).
- Pas de tests à écrire pour l'instant (aucune infra de test). Valider par `tsc --noEmit` sur les workspaces touchés.
- Les routes API renvoient toujours `{ error: "..." }` en cas d'échec, status code explicite.
- Sécurité : chaque endpoint vérifie la session **puis** la propriété/appartenance avant toute mutation ou lecture sensible (ex. [places.ts:59](apps/api/src/routes/places.ts#L59), [barathons.ts:47](apps/api/src/routes/barathons.ts#L47)).
- Le projet est en Phase 2 (groupes, amis, barathons partagés). Phase 3 prévue : barathons auto + mode live (déjà partiellement présent via `liveRoutes`). Phase 4 : stats avancées, heatmap, PWA complète.
