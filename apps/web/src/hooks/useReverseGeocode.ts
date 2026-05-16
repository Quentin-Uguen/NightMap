import { useQuery } from "@tanstack/react-query";

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN ?? "";

/**
 * Retourne le nom le plus pertinent à afficher pour une coordonnée :
 * ville (place) en priorité, puis municipalité, district, ou village.
 * On évite "neighborhood" qui peut donner des chaînes étranges en zone rurale.
 */
export function useReverseGeocode(location: [number, number] | null) {
  return useQuery({
    queryKey: ["reverse-geocode", location ? `${location[0].toFixed(3)},${location[1].toFixed(3)}` : null],
    enabled: !!location,
    staleTime: 1000 * 60 * 30,
    queryFn: async () => {
      if (!location) return null;
      const [lng, lat] = location;
      const res = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json` +
        `?access_token=${TOKEN}&types=place,locality,district&language=fr&limit=1`
      );
      const data = await res.json();
      const features: any[] = data.features ?? [];
      // Préfère un place_type "place" (ville), sinon le premier feature
      const place = features.find((f) => f.place_type?.includes("place")) ?? features[0];
      if (!place) return null;
      // Le `text` est généralement le nom propre ; fallback sur le segment de place_name
      return (place.text as string) || (place.place_name as string)?.split(",")[0] || null;
    },
  });
}
