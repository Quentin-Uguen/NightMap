/**
 * Seed de profils de test pour NightMap.
 *
 * Usage : `pnpm seed`
 *
 * Crée 6 users (Quentin = créateur principal + 5 amis), avec :
 *  - mot de passe : "password"
 *  - usernames @neon, @lou, @marco, @sasha, @jules, @kim
 *  - 4 amitiés acceptées + 1 demande pending à Quentin
 *  - 1 groupe "Crew Néon" avec Quentin admin et 3 membres
 *  - 5 places pour Quentin (bars/clubs Paris)
 *  - 1 barathon "Vendredi Néon" assigné au groupe avec 3 étapes + 2 amis participants
 *
 * Ré-exécutable : nettoie d'abord toutes les données existantes (sauf migrations).
 */
import "dotenv/config";
// Polyfill globalThis.crypto pour Node < 19 (Better Auth en a besoin)
import { webcrypto } from "node:crypto";
if (!(globalThis as any).crypto) (globalThis as any).crypto = webcrypto;
import { prisma } from "../src/lib/prisma.js";
import { auth } from "../src/lib/auth.js";

interface SeedUser {
  email: string;
  name: string;
  username: string;
  password: string;
}

const USERS: SeedUser[] = [
  { email: "quentin@nightmap.test", name: "Quentin",  username: "neon",  password: "password" },
  { email: "lou@nightmap.test",     name: "Lou Martel", username: "lou",   password: "password" },
  { email: "marco@nightmap.test",   name: "Marco Diaz", username: "marco", password: "password" },
  { email: "sasha@nightmap.test",   name: "Sasha Kim",  username: "sasha", password: "password" },
  { email: "jules@nightmap.test",   name: "Jules Vidal",username: "jules", password: "password" },
  { email: "kim@nightmap.test",     name: "Kim Tran",   username: "kim",   password: "password" },
];

const PLACES = [
  { name: "Le Babylone",    type: "cocktail_bar" as const, lat: 48.8716, lng: 2.3441, address: "34 rue de Trévise, 75009 Paris" },
  { name: "Concrete",       type: "nightclub"    as const, lat: 48.8460, lng: 2.3672, address: "69 Port de la Rapée, 75012 Paris" },
  { name: "La Perle",       type: "bar"          as const, lat: 48.8606, lng: 2.3625, address: "78 rue Vieille du Temple, 75003 Paris" },
  { name: "Le Perchoir",    type: "rooftop"      as const, lat: 48.8675, lng: 2.3777, address: "14 rue Crespin du Gast, 75011 Paris" },
  { name: "Bières Cultes",  type: "beer_hall"    as const, lat: 48.8676, lng: 2.3450, address: "11 rue Notre-Dame de Lorette, 75009 Paris" },
];

async function wipe() {
  console.log("→ Nettoyage de la base…");
  // Ordre : enfants d'abord pour éviter les FK
  await prisma.barathonParticipant.deleteMany();
  await prisma.barathonStop.deleteMany();
  await prisma.barathon.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.groupMember.deleteMany();
  await prisma.group.deleteMany();
  await prisma.place.deleteMany();
  await prisma.friendship.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
}

async function createUsers() {
  console.log("→ Création des users via Better Auth…");
  const created: { id: string; username: string; name: string; email: string }[] = [];
  for (const u of USERS) {
    const result = await auth.api.signUpEmail({
      body: { email: u.email, password: u.password, name: u.name },
    });
    if (!result.user?.id) throw new Error(`Échec création ${u.email}`);
    // Set le username (Better Auth ne le gère pas)
    await prisma.user.update({
      where: { id: result.user.id },
      data: { username: u.username, emailVerified: true },
    });
    created.push({ id: result.user.id, username: u.username, name: u.name, email: u.email });
    console.log(`   ✓ ${u.name} (@${u.username}) — ${u.email}`);
  }
  return created;
}

async function createFriendships(users: { id: string; username: string }[]) {
  console.log("→ Création des amitiés…");
  const byUsername = Object.fromEntries(users.map((u) => [u.username, u.id]));
  const q = byUsername.neon;

  // Amitiés acceptées (Quentin ↔ Lou, Marco, Sasha, Jules)
  for (const username of ["lou", "marco", "sasha", "jules"] as const) {
    await prisma.friendship.create({
      data: { requesterId: q, receiverId: byUsername[username], status: "accepted" },
    });
    console.log(`   ✓ @neon ⇄ @${username} (amis)`);
  }

  // Demande pending : Kim → Quentin (à afficher dans demandes reçues)
  await prisma.friendship.create({
    data: { requesterId: byUsername.kim, receiverId: q, status: "pending" },
  });
  console.log(`   ✓ @kim → @neon (en attente)`);

  // Amitié entre amis : Lou ⇄ Marco
  await prisma.friendship.create({
    data: { requesterId: byUsername.lou, receiverId: byUsername.marco, status: "accepted" },
  });
  console.log(`   ✓ @lou ⇄ @marco (amis)`);
}

async function createPlaces(quentinId: string) {
  console.log("→ Création des lieux…");
  const places = await Promise.all(
    PLACES.map((p) =>
      prisma.place.create({ data: { ...p, createdById: quentinId } })
    )
  );
  for (const p of places) console.log(`   ✓ ${p.name}`);
  return places;
}

async function createGroup(users: { id: string; username: string }[]) {
  console.log("→ Création du groupe 'Crew Néon'…");
  const byUsername = Object.fromEntries(users.map((u) => [u.username, u.id]));
  const group = await prisma.group.create({
    data: {
      name: "Crew Néon",
      createdById: byUsername.neon,
      inviteCode: "neon-crew-2026",
      members: {
        createMany: {
          data: [
            { userId: byUsername.neon,  role: "admin" },
            { userId: byUsername.lou,   role: "member" },
            { userId: byUsername.marco, role: "member" },
            { userId: byUsername.sasha, role: "member" },
          ],
        },
      },
    },
  });
  console.log(`   ✓ Groupe créé (invite: ${group.inviteCode}, 4 membres)`);
  return group;
}

async function createBarathon(
  quentinId: string,
  places: { id: string }[],
  groupId: string,
  friendIds: string[]
) {
  console.log("→ Création du barathon 'Vendredi Néon'…");
  const barathon = await prisma.barathon.create({
    data: {
      name: "Vendredi Néon",
      createdById: quentinId,
      groupId,
      status: "draft",
      stops: {
        create: places.slice(0, 3).map((p, i) => ({
          placeId: p.id,
          orderIndex: i,
          done: false,
        })),
      },
      participants: {
        create: friendIds.map((userId) => ({ userId })),
      },
    },
  });
  console.log(`   ✓ Barathon créé (3 étapes, ${friendIds.length} amis invités)`);
  return barathon;
}

async function createVisits(quentinId: string, places: { id: string }[]) {
  console.log("→ Création de quelques visites…");
  await prisma.visit.createMany({
    data: [
      { userId: quentinId, placeId: places[0].id, rating: 4, note: "Cocktails au top" },
      { userId: quentinId, placeId: places[1].id, rating: 5, note: "Soirée mémorable" },
      { userId: quentinId, placeId: places[2].id, rating: 3 },
    ],
  });
  console.log(`   ✓ 3 visites`);
}

async function main() {
  await wipe();
  const users = await createUsers();
  await createFriendships(users);
  const byUsername = Object.fromEntries(users.map((u) => [u.username, u.id]));
  const places = await createPlaces(byUsername.neon);
  await createVisits(byUsername.neon, places);
  const group = await createGroup(users);
  await createBarathon(byUsername.neon, places, group.id, [byUsername.lou, byUsername.marco]);

  console.log("\n✨ Seed terminé !");
  console.log("\nComptes de test (mot de passe : password) :");
  for (const u of USERS) console.log(`  - ${u.email}  (@${u.username})`);
  console.log("\nLogin recommandé : quentin@nightmap.test / password");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
