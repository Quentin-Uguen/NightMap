import { useQuery } from "@tanstack/react-query";
import type { NearbyPoi } from "@/components/map/MapView";
import type { PlaceType } from "@nightmap/types";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h

const FILTER_AMENITIES: Record<PlaceType | "all", string[]> = {
  all:          ["bar", "pub", "nightclub", "cocktail_bar", "wine_bar", "biergarten", "cafe"],
  bar:          ["bar", "pub", "cafe"],
  cocktail_bar: ["cocktail_bar", "wine_bar", "bar"],
  nightclub:    ["nightclub"],
  rooftop:      ["bar", "pub", "cafe"],
  beer_hall:    ["biergarten", "pub"],
  other:        ["bar", "pub", "cafe"],
};

function cacheKey(lat: number, lng: number, filter: string) {
  // Arrondi à ~1km pour regrouper les positions proches
  return `nm_pois_${lat.toFixed(2)}_${lng.toFixed(2)}_${filter}`;
}

function readCache(key: string): NearbyPoi[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { ts, data } = JSON.parse(raw);
    if (Date.now() - ts > CACHE_TTL_MS) { localStorage.removeItem(key); return null; }
    return data as NearbyPoi[];
  } catch { return null; }
}

function writeCache(key: string, data: NearbyPoi[]) {
  try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data })); } catch { /* quota */ }
}

function osmToType(tags: any): PlaceType {
  // PMU / bookmaker → catégorie "other" pour l'icône 📍 (pas une vraie catégorie sortie nocturne)
  if (tags?.shop === "bookmaker") return "other";
  if (tags?.gambling === "pmu" || tags?.betting === "pmu") return "other";

  const amenity = tags?.amenity;
  if (amenity === "nightclub") return "nightclub";
  if (amenity === "cocktail_bar" || amenity === "wine_bar") return "cocktail_bar";
  if (amenity === "biergarten") return "beer_hall";
  return "bar";
}

async function fetchOverpass(
  lat: number,
  lng: number,
  amenities: string[],
  radius = 25000 // 25 km — couvre une vaste zone (ville + alentours, ~zone d'une sortie)
): Promise<NearbyPoi[]> {
  const filter = amenities.join("|");
  // Union de 3 requêtes : amenity standard, bookmakers (PMU/paris), et bars/cafés taggés PMU
  const query = `[out:json][timeout:30];
(
  nwr["amenity"~"^(${filter})$"](around:${radius},${lat},${lng});
  nwr["shop"="bookmaker"](around:${radius},${lat},${lng});
  nwr["gambling"~"pmu|betting"](around:${radius},${lat},${lng});
);
out center tags;`;

  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    body: "data=" + encodeURIComponent(query),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const data = await res.json();

  const pois: NearbyPoi[] = [];
  for (const el of data.elements ?? []) {
    const elLat: number = el.lat ?? el.center?.lat;
    const elLng: number = el.lon ?? el.center?.lon;
    const name: string  = el.tags?.name;
    if (!elLat || !elLng || !name) continue;

    const street  = el.tags?.["addr:street"];
    const num     = el.tags?.["addr:housenumber"];
    const city    = el.tags?.["addr:city"];
    const address = street ? [num, street, city].filter(Boolean).join(" ") : undefined;

    pois.push({
      id:      `osm-${el.type}-${el.id}`,
      name,
      lng:     elLng,
      lat:     elLat,
      address,
      type:    osmToType(el.tags),
    });
  }

  return pois.sort(
    (a, b) =>
      Math.hypot(a.lng - lng, a.lat - lat) -
      Math.hypot(b.lng - lng, b.lat - lat)
  );
}

export function useNearbyPois(userLocation: [number, number] | null) {
  return useQuery({
    queryKey: ["nearby-pois", userLocation?.[0], userLocation?.[1]],
    enabled:  !!userLocation,
    staleTime: Infinity,
    retry: 2,
    queryFn: async () => {
      if (!userLocation) return [];
      const [lng, lat] = userLocation;
      const key = cacheKey(lat, lng, "all");

      const cached = readCache(key);
      if (cached) return cached;

      const result = await fetchOverpass(lat, lng, FILTER_AMENITIES["all"]);
      writeCache(key, result);
      return result;
    },
  });
}
