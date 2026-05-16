/**
 * Helper Overpass + grille de cellules pour le cache POIs partagé.
 *
 * Idée : on découpe la planète en cellules de 0.1° × 0.1° (~11km × ~7km à 48°N).
 * Chaque POI est rattaché à une cellule. On track le dernier refresh par cellule
 * pour pouvoir distinguer "vide parce que jamais fetché" de "vide parce que sans POI".
 */
import { PrismaClient, type PlaceType } from "@prisma/client";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

export const CELL_SIZE = 0.1;
export const CELL_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours

/** Liste des amenities + leisure + shop qu'on traite comme "vie nocturne / boisson". */
const AMENITIES = ["bar", "pub", "nightclub", "cocktail_bar", "wine_bar", "biergarten", "cafe"] as const;

export function cellIdFromCoord(lat: number, lng: number): string {
  // floor à la cellule pour avoir un id stable
  const cellLat = Math.floor(lat / CELL_SIZE) * CELL_SIZE;
  const cellLng = Math.floor(lng / CELL_SIZE) * CELL_SIZE;
  return `${cellLat.toFixed(2)}_${cellLng.toFixed(2)}`;
}

/** Cellules qui intersectent un disque (lat, lng, radius en mètres). */
export function cellsInRadius(lat: number, lng: number, radiusMeters: number): string[] {
  const dLat = radiusMeters / 111_000;
  const dLng = radiusMeters / (111_000 * Math.max(0.1, Math.cos(lat * Math.PI / 180)));
  const minLat = Math.floor((lat - dLat) / CELL_SIZE) * CELL_SIZE;
  const maxLat = Math.ceil((lat + dLat) / CELL_SIZE) * CELL_SIZE;
  const minLng = Math.floor((lng - dLng) / CELL_SIZE) * CELL_SIZE;
  const maxLng = Math.ceil((lng + dLng) / CELL_SIZE) * CELL_SIZE;

  const cells: string[] = [];
  for (let cLat = minLat; cLat < maxLat; cLat += CELL_SIZE) {
    for (let cLng = minLng; cLng < maxLng; cLng += CELL_SIZE) {
      cells.push(`${cLat.toFixed(2)}_${cLng.toFixed(2)}`);
    }
  }
  return cells;
}

function osmToType(tags: any): PlaceType {
  if (tags?.amenity === "nightclub") return "nightclub";
  if (tags?.leisure === "nightclub" || tags?.leisure === "dance") return "nightclub";
  if (tags?.shop === "bookmaker") return "other";
  if (tags?.gambling || tags?.betting) return "other";
  const amenity = tags?.amenity;
  if (amenity === "cocktail_bar" || amenity === "wine_bar") return "cocktail_bar";
  if (amenity === "biergarten") return "beer_hall";
  return "bar";
}

interface OverpassPoi {
  osmId: string;
  name: string;
  type: PlaceType;
  lat: number;
  lng: number;
  address: string | null;
}

/** Fetch Overpass autour d'un point (radius m). Retourne les POIs parsés (sans dédoublonnage). */
async function fetchOverpassAround(lat: number, lng: number, radiusMeters: number): Promise<OverpassPoi[]> {
  const amenityFilter = AMENITIES.join("|");
  const query = `[out:json][timeout:60];
(
  nwr["amenity"~"^(${amenityFilter})$"](around:${radiusMeters},${lat},${lng});
  nwr["leisure"~"^(nightclub|dance)$"](around:${radiusMeters},${lat},${lng});
  nwr["shop"="bookmaker"](around:${radiusMeters},${lat},${lng});
);
out center tags;`;

  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    body: "data=" + encodeURIComponent(query),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
  const data = (await res.json()) as any;

  const pois: OverpassPoi[] = [];
  for (const el of data.elements ?? []) {
    const lat: number = el.lat ?? el.center?.lat;
    const lng: number = el.lon ?? el.center?.lon;
    const name: string = el.tags?.name;
    if (!lat || !lng || !name) continue;

    const street = el.tags?.["addr:street"];
    const num    = el.tags?.["addr:housenumber"];
    const city   = el.tags?.["addr:city"];
    const address = street ? [num, street, city].filter(Boolean).join(" ") : null;

    pois.push({
      osmId: `osm-${el.type}-${el.id}`,
      name,
      type: osmToType(el.tags),
      lat,
      lng,
      address,
    });
  }
  return pois;
}

/** Set des cellules en cours de refresh (anti-double-fetch in-process). */
const refreshing = new Set<string>();

/**
 * Refresh d'une cellule : appelle Overpass autour du centre de la cellule
 * avec un rayon qui couvre la cellule + une marge. Upsert les POIs en DB.
 * Idempotent : peut être appelé plusieurs fois sans souci.
 */
export async function refreshCell(prisma: PrismaClient, cellId: string): Promise<void> {
  if (refreshing.has(cellId)) return;
  refreshing.add(cellId);

  try {
    const [cellLatStr, cellLngStr] = cellId.split("_");
    const cellLat = parseFloat(cellLatStr);
    const cellLng = parseFloat(cellLngStr);
    const centerLat = cellLat + CELL_SIZE / 2;
    const centerLng = cellLng + CELL_SIZE / 2;
    // Rayon couvrant la diagonale de la cellule + 10% de marge
    const radiusMeters = Math.ceil(CELL_SIZE * 111_000 * Math.SQRT2 * 0.6);

    console.log(`[POIs] Refresh cellule ${cellId} (rayon ${radiusMeters}m)…`);
    const pois = await fetchOverpassAround(centerLat, centerLng, radiusMeters);
    console.log(`[POIs] ↳ ${pois.length} POIs reçus`);

    // Garder seulement ceux qui tombent dans NOTRE cellule (Overpass renvoie un disque)
    const inCell = pois.filter((p) => cellIdFromCoord(p.lat, p.lng) === cellId);
    console.log(`[POIs] ↳ ${inCell.length} dans la cellule ${cellId}`);

    // Upsert en transaction
    await prisma.$transaction([
      ...inCell.map((p) =>
        prisma.poiSnapshot.upsert({
          where: { osmId: p.osmId },
          create: {
            osmId: p.osmId,
            name: p.name,
            type: p.type,
            lat: p.lat,
            lng: p.lng,
            address: p.address,
            cellId,
          },
          update: {
            name: p.name,
            type: p.type,
            lat: p.lat,
            lng: p.lng,
            address: p.address,
            cellId,
            refreshedAt: new Date(),
          },
        })
      ),
      prisma.poiCell.upsert({
        where: { id: cellId },
        create: { id: cellId, refreshedAt: new Date(), poiCount: inCell.length },
        update: { refreshedAt: new Date(), poiCount: inCell.length },
      }),
    ]);
  } catch (err) {
    console.warn(`[POIs] Refresh cellule ${cellId} échoué :`, err);
  } finally {
    refreshing.delete(cellId);
  }
}

/** Lance le refresh des cellules stales ou inconnues, en background (non-bloquant). */
export function scheduleRefreshIfNeeded(prisma: PrismaClient, cellIds: string[]): void {
  setImmediate(async () => {
    try {
      const known = await prisma.poiCell.findMany({
        where: { id: { in: cellIds } },
        select: { id: true, refreshedAt: true },
      });
      const knownMap = new Map(known.map((c) => [c.id, c.refreshedAt]));
      const now = Date.now();
      for (const cellId of cellIds) {
        const ts = knownMap.get(cellId);
        const stale = !ts || (now - ts.getTime() > CELL_TTL_MS);
        if (stale) {
          // Refresh sériel pour ne pas martyriser Overpass
          await refreshCell(prisma, cellId);
        }
      }
    } catch (err) {
      console.warn("[POIs] scheduleRefresh erreur :", err);
    }
  });
}
