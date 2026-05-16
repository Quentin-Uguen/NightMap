import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const KEY = ["geolocation"] as const;

export type GeoPermission = "granted" | "denied" | "prompt" | "unknown";

interface GeoState {
  position: [number, number] | null;
  accuracy: number | null;
  permission: GeoPermission;
  error: string | null;
  /** timestamp ms du dernier fix */
  lastFixAt: number | null;
}

const INITIAL: GeoState = { position: null, accuracy: null, permission: "unknown", error: null, lastFixAt: null };

let activeWatchId: number | null = null;
let watcherCount = 0;
let queryClientRef: ReturnType<typeof useQueryClient> | null = null;

function setState(next: Partial<GeoState>) {
  if (!queryClientRef) return;
  const prev = queryClientRef.getQueryData<GeoState>(KEY) ?? INITIAL;
  queryClientRef.setQueryData<GeoState>(KEY, { ...prev, ...next });
}

function onPos(p: GeolocationPosition, source: string) {
  console.log(`[geoloc] ✓ fix reçu (${source})`, {
    lat: p.coords.latitude,
    lng: p.coords.longitude,
    accuracy: `${Math.round(p.coords.accuracy)}m`,
  });
  setState({
    position: [p.coords.longitude, p.coords.latitude],
    accuracy: p.coords.accuracy,
    permission: "granted",
    error: null,
    lastFixAt: Date.now(),
  });
}

function onErr(err: GeolocationPositionError, source: string) {
  const codeName =
    err.code === 1 ? "PERMISSION_DENIED" :
    err.code === 2 ? "POSITION_UNAVAILABLE" :
    err.code === 3 ? "TIMEOUT" : "UNKNOWN";
  console.warn(`[geoloc] ✗ ${codeName} (${source}, code=${err.code}):`, err.message);
  // Ne pas écraser un fix déjà obtenu si seulement le watcher timeoute
  if (err.code === err.PERMISSION_DENIED) {
    setState({ permission: "denied", error: err.message });
  } else if (!queryClientRef?.getQueryData<GeoState>(KEY)?.position) {
    setState({ error: err.message });
  }
}

function startWatch() {
  if (!("geolocation" in navigator)) {
    console.warn("[geoloc] navigator.geolocation indisponible");
    return;
  }

  // 1. Fix immédiat via getCurrentPosition (accepte un fix de cache, même vieux)
  //    Beaucoup plus fiable que watchPosition seul sur desktop sans GPS.
  console.log("[geoloc] getCurrentPosition (rapide, cache OK)…");
  navigator.geolocation.getCurrentPosition(
    (p) => onPos(p, "getCurrentPosition"),
    (err) => onErr(err, "getCurrentPosition"),
    { enableHighAccuracy: false, maximumAge: 60 * 60 * 1000, timeout: 10_000 }
  );

  // 2. Fix précis via getCurrentPosition haute précision (peut prendre quelques secondes)
  console.log("[geoloc] getCurrentPosition (haute précision)…");
  navigator.geolocation.getCurrentPosition(
    (p) => onPos(p, "getCurrentPosition-HA"),
    (err) => onErr(err, "getCurrentPosition-HA"),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 }
  );

  // 3. Watch pour les updates continus
  if (activeWatchId !== null) {
    console.log("[geoloc] watcher déjà actif, skip");
    return;
  }
  console.log("[geoloc] démarrage watchPosition…");
  activeWatchId = navigator.geolocation.watchPosition(
    (p) => onPos(p, "watchPosition"),
    (err) => onErr(err, "watchPosition"),
    { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 }
  );
  console.log("[geoloc] watchPosition lancé, id =", activeWatchId);
}

function stopWatch() {
  if (activeWatchId !== null) {
    navigator.geolocation.clearWatch(activeWatchId);
    activeWatchId = null;
  }
}

/**
 * Position GPS partagée — un seul watcher pour toute l'app, reféré par compteur d'usage.
 * Met à jour les consommateurs dès qu'un nouveau fix arrive (watchPosition continu).
 */
export function useGeolocation() {
  const queryClient = useQueryClient();
  queryClientRef = queryClient;
  const mounted = useRef(false);

  const query = useQuery<GeoState>({
    queryKey: KEY,
    queryFn: () => Promise.resolve(queryClient.getQueryData<GeoState>(KEY) ?? INITIAL),
    initialData: INITIAL,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (mounted.current) return;
    mounted.current = true;

    watcherCount++;
    startWatch();

    // Synchroniser la permission via Permissions API (utile pour détecter le passage denied → granted)
    if ((navigator as any).permissions?.query) {
      (navigator as any).permissions.query({ name: "geolocation" }).then((status: any) => {
        console.log("[geoloc] permission initiale =", status.state);
        setState({ permission: status.state as GeoPermission });
        status.onchange = () => {
          console.log("[geoloc] permission changée →", status.state);
          setState({ permission: status.state as GeoPermission });
          if (status.state === "granted") startWatch();
        };
      }).catch((e: any) => { console.warn("[geoloc] Permissions API échec:", e); });
    } else {
      console.log("[geoloc] Permissions API non supportée");
    }

    return () => {
      watcherCount = Math.max(0, watcherCount - 1);
      if (watcherCount === 0) stopWatch();
    };
  }, []);

  /** Force une nouvelle demande (utile après refus utilisateur initial) */
  function retry() {
    setState({ error: null });
    stopWatch();
    startWatch();
  }

  return {
    position: query.data?.position ?? null,
    accuracy: query.data?.accuracy ?? null,
    permission: query.data?.permission ?? "unknown",
    error: query.data?.error ?? null,
    lastFixAt: query.data?.lastFixAt ?? null,
    retry,
  };
}
