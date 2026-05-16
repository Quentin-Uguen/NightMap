import { useEffect, useRef, useImperativeHandle, forwardRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import type { Place } from "@nightmap/types";
import { PLACE_TYPE_COLORS, PLACE_TYPE_EMOJI } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import { useGeolocation } from "@/hooks/useGeolocation";

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN ?? "";

export interface MapViewHandle {
  flyTo: (lng: number, lat: number) => void;
}

interface NearbyPoi {
  id: string;
  name: string;
  lng: number;
  lat: number;
  address?: string;
  type: string;
}

interface MapViewProps {
  places: Place[];
  nearbyPois: NearbyPoi[];
  selectedPlaceId?: string | null;
  onMapClick: (lat: number, lng: number) => void;
  onPlaceClick: (place: Place) => void;
  onNearbyPoiClick: (poi: NearbyPoi) => void;
  onUserLocation: (lng: number, lat: number) => void;
  onMapMove?: (lng: number, lat: number) => void;
}

// IDs des sources/layers Mapbox
const POI_SOURCE     = "nm-pois";
const POI_GLOW_LAYER = "nm-pois-glow";
const POI_LAYER      = "nm-pois-layer";
const POI_TXT_LAYER  = "nm-pois-txt";
const PLACES_SOURCE = "nm-places";
const PLACES_GLOW_LAYER = "nm-places-glow";
const PLACES_HALO_LAYER = "nm-places-halo";
const PLACES_BG_LAYER   = "nm-places-bg";
const PLACES_TXT_LAYER  = "nm-places-txt";
const USER_SOURCE  = "nm-user";
const USER_PULSE_LAYER = "nm-user-pulse";
const USER_HALO_LAYER  = "nm-user-halo";
const USER_DOT_LAYER   = "nm-user-dot";

const PARIS_FALLBACK: [number, number] = [2.3488, 48.8534];

/** Wrapper sûr : attend que le style soit chargé avant d'ajouter des sources/layers,
 *  sinon mapbox crash dans continuePlacement. Le callback `onReady` est appelé UNE FOIS
 *  les layers vraiment dans le style — il sert à incrémenter layersVersion proprement. */
function safeSetupLayers(map: mapboxgl.Map, onReady?: () => void) {
  if (!map.isStyleLoaded()) {
    map.once("idle", () => safeSetupLayers(map, onReady));
    return;
  }
  try {
    setupLayers(map);
    onReady?.();
  } catch (err) {
    console.warn("[MapView] setupLayers retry:", err);
    map.once("idle", () => {
      try { setupLayers(map); onReady?.(); } catch (e) { console.warn("[MapView] setupLayers final fail:", e); }
    });
  }
}

/** Pré-rend chaque emoji de type en image PNG via canvas et l'enregistre côté Mapbox.
 *  Nécessaire car les fonts Mapbox par défaut n'ont pas les color-emoji.
 *  Idempotent : si l'image est déjà là (après un setStyle qui les conserve), skip. */
function registerEmojiImages(map: mapboxgl.Map) {
  const SIZE = 64;
  for (const [type, emoji] of Object.entries(PLACE_TYPE_EMOJI)) {
    const id = `nm-emoji-${type}`;
    if (map.hasImage(id)) continue;
    const canvas = document.createElement("canvas");
    canvas.width = SIZE; canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.font = `${SIZE * 0.72}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, SIZE / 2, SIZE / 2 + 2);
    const data = ctx.getImageData(0, 0, SIZE, SIZE);
    map.addImage(id, { width: SIZE, height: SIZE, data: new Uint8Array(data.data) });
  }
}

function setupLayers(map: mapboxgl.Map) {
  // POIs (Overpass) — dots colorés avec mini-halo néon
  if (!map.getSource(POI_SOURCE)) {
    map.addSource(POI_SOURCE, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    // Halo flou pour effet néon (intensité douce car beaucoup de POIs)
    map.addLayer({
      id: POI_GLOW_LAYER, type: "circle", source: POI_SOURCE,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 9, 14, 16, 16, 22, 18, 30],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.35,
        "circle-blur": 0.9,
      },
    });
    // Dot principal
    map.addLayer({
      id: POI_LAYER, type: "circle", source: POI_SOURCE,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 4, 14, 7, 16, 10, 18, 14],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.95,
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 1.5,
        "circle-stroke-opacity": 0.75,
      },
    });
    // Nom du POI sous le dot — visible à partir d'un certain zoom et auto-déclutter
    map.addLayer({
      id: POI_TXT_LAYER, type: "symbol", source: POI_SOURCE,
      minzoom: 13,
      layout: {
        "text-field": ["get", "name"],
        "text-offset": [0, 1.2],
        "text-anchor": "top",
        "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 16, 11.5, 18, 13],
        "text-font": ["DIN Offc Pro Bold", "Arial Unicode MS Bold"],
        "text-allow-overlap": false,
        "text-optional": true,
        "text-padding": 4,
        "text-max-width": 8,
      },
      paint: {
        "text-color": "rgba(255,255,255,0.85)",
        "text-halo-color": "rgba(0,0,0,0.75)",
        "text-halo-width": 1.5,
      },
    });
  }

  // Places épinglées par l'utilisateur — effet néon : halo flou + glow + disque + emoji + nom
  registerEmojiImages(map);
  if (!map.getSource(PLACES_SOURCE)) {
    map.addSource(PLACES_SOURCE, { type: "geojson", data: { type: "FeatureCollection", features: [] } });

    // Halo externe très flou — l'aura large du néon
    map.addLayer({
      id: PLACES_GLOW_LAYER, type: "circle", source: PLACES_SOURCE,
      paint: {
        "circle-radius": [
          "interpolate", ["linear"], ["zoom"],
          10, ["case", ["==", ["get", "selected"], true], 28, 20],
          14, ["case", ["==", ["get", "selected"], true], 46, 36],
          16, ["case", ["==", ["get", "selected"], true], 60, 48],
          18, ["case", ["==", ["get", "selected"], true], 80, 64],
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": ["case", ["==", ["get", "selected"], true], 0.45, 0.28],
        "circle-blur": 1.2,
      },
    });

    // Halo intermédiaire — la zone lumineuse plus dense
    map.addLayer({
      id: PLACES_HALO_LAYER, type: "circle", source: PLACES_SOURCE,
      paint: {
        "circle-radius": [
          "interpolate", ["linear"], ["zoom"],
          10, ["case", ["==", ["get", "selected"], true], 18, 13],
          14, ["case", ["==", ["get", "selected"], true], 28, 22],
          16, ["case", ["==", ["get", "selected"], true], 38, 30],
          18, ["case", ["==", ["get", "selected"], true], 50, 42],
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": ["case", ["==", ["get", "selected"], true], 0.55, 0.40],
        "circle-blur": 0.7,
      },
    });

    // Disque de fond coloré — net, cœur du pin
    map.addLayer({
      id: PLACES_BG_LAYER, type: "circle", source: PLACES_SOURCE,
      paint: {
        "circle-radius": [
          "interpolate", ["linear"], ["zoom"],
          10, ["case", ["==", ["get", "selected"], true], 11, 8],
          14, ["case", ["==", ["get", "selected"], true], 18, 15],
          16, ["case", ["==", ["get", "selected"], true], 24, 20],
          18, ["case", ["==", ["get", "selected"], true], 32, 28],
        ],
        "circle-color": ["get", "color"],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": ["case", ["==", ["get", "selected"], true], 3, 2.5],
        "circle-stroke-opacity": 0.85,
      },
    });
    // Emoji du type + nom du lieu en label en dessous
    map.addLayer({
      id: PLACES_TXT_LAYER, type: "symbol", source: PLACES_SOURCE,
      layout: {
        // Icône : emoji bitmap pré-rendu
        "icon-image": ["concat", "nm-emoji-", ["get", "type"]],
        "icon-size": [
          "interpolate", ["linear"], ["zoom"],
          10, 0.20, 14, 0.36, 16, 0.50, 18, 0.70,
        ],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        // Texte : nom du lieu sous le cercle
        "text-field": ["get", "name"],
        "text-offset": [0, 1.6],
        "text-anchor": "top",
        "text-size": [
          "interpolate", ["linear"], ["zoom"],
          10, 10, 14, 12, 18, 14,
        ],
        "text-font": ["DIN Offc Pro Bold", "Arial Unicode MS Bold"],
        "text-allow-overlap": false,
        "text-optional": true,
        "text-padding": 4,
        "text-max-width": 9,
      },
      paint: {
        "text-color": "#ffffff",
        "text-halo-color": "rgba(0,0,0,0.85)",
        "text-halo-width": 2,
      },
    });
  }

  // Position user — 3 cercles : pulse animé, halo statique, dot central
  if (!map.getSource(USER_SOURCE)) {
    map.addSource(USER_SOURCE, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    // Pulse externe (animé via setPaintProperty dans MapView)
    map.addLayer({
      id: USER_PULSE_LAYER, type: "circle", source: USER_SOURCE,
      paint: {
        "circle-radius": 14,
        "circle-color": "#22d3ee",
        "circle-opacity": 0.35,
        "circle-blur": 0.3,
      },
    });
    // Halo intermédiaire stable
    map.addLayer({
      id: USER_HALO_LAYER, type: "circle", source: USER_SOURCE,
      paint: {
        "circle-radius": 22,
        "circle-color": "#22d3ee",
        "circle-opacity": 0.30,
      },
    });
    // Dot central : cyan vif bordé blanc — la classique pin "you are here"
    map.addLayer({
      id: USER_DOT_LAYER, type: "circle", source: USER_SOURCE,
      paint: {
        "circle-radius": 9,
        "circle-color": "#22d3ee",
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 3.5,
      },
    });
  }
}

const MapView = forwardRef<MapViewHandle, MapViewProps>(
  ({ places, nearbyPois, selectedPlaceId, onMapClick, onPlaceClick, onNearbyPoiClick, onUserLocation, onMapMove }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<mapboxgl.Map | null>(null);
    const [mapReady, setMapReady] = useState(false);
    const [layersVersion, setLayersVersion] = useState(0); // incrémenté après chaque (re)setup, force resync
    const [userCentered, setUserCentered] = useState(false);
    const { theme } = useTheme();
    // Mémorise le dernier theme effectivement appliqué via setStyle. Initialisé avec la valeur
    // utilisée à l'init de la carte → évite un setStyle "no-op" qui wipe les layers pour rien.
    const appliedThemeRef = useRef<string>(theme);
    const { position: globalPosition, permission } = useGeolocation();
    // Garder une réf à la dernière position pour le bouton "recentrer" qui doit toujours pointer sur la dernière valeur
    const lastPositionRef = useRef<[number, number] | null>(globalPosition);
    lastPositionRef.current = globalPosition;

    useImperativeHandle(ref, () => ({
      flyTo(lng, lat) {
        mapRef.current?.flyTo({ center: [lng, lat], zoom: 16, duration: 800 });
      },
    }));

    // Init carte — UNE fois ; pas de recreate au changement de theme/géoloc
    useEffect(() => {
      if (!containerRef.current || mapRef.current) return;

      // Si la position GPS est déjà connue (cache TanStack du hook useGeolocation),
      // on init la carte directement dessus — sinon fallback Paris
      const initCenter = globalPosition ?? PARIS_FALLBACK;
      const initZoom = globalPosition ? 14 : 12;
      console.log("[MapView] init carte sur", initCenter, "zoom", initZoom);

      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: theme === "light" ? "mapbox://styles/mapbox/light-v11" : "mapbox://styles/mapbox/dark-v11",
        center: initCenter,
        zoom: initZoom,
        attributionControl: false,
      });

      // Si on a init avec une vraie position, marquer comme déjà centré pour éviter le jumpTo
      if (globalPosition) setUserCentered(true);

      map.on("click", (e) => {
        const target = e.originalEvent.target as HTMLElement;
        if (target.closest(".nm-marker")) return;

        // Click sur une place épinglée ?
        const placeFeatures = map.queryRenderedFeatures(e.point, { layers: [PLACES_BG_LAYER, PLACES_TXT_LAYER] });
        if (placeFeatures.length > 0) {
          const id = (placeFeatures[0].properties as any).id;
          const place = (e as any)._places?.find((p: Place) => p.id === id);
          if (place) { onPlaceClick(place); return; }
        }

        // Click sur un POI ?
        const poiFeatures = map.queryRenderedFeatures(e.point, { layers: [POI_LAYER, POI_GLOW_LAYER] });
        if (poiFeatures.length > 0) {
          const f = poiFeatures[0];
          const props = f.properties as any;
          const coords = (f.geometry as any).coordinates;
          onNearbyPoiClick({
            id: props.id, name: props.name, type: props.type,
            address: props.address, lng: coords[0], lat: coords[1],
          });
          return;
        }
        // Click "à vide" : on n'ouvre plus la modal d'ajout, seuls les POIs existants sont épinglables
      });

      map.on("mouseenter", POI_LAYER, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", POI_LAYER, () => { map.getCanvas().style.cursor = ""; });
      map.on("mouseenter", PLACES_BG_LAYER, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", PLACES_BG_LAYER, () => { map.getCanvas().style.cursor = ""; });

      map.on("load", () => {
        mapRef.current = map;
        safeSetupLayers(map, () => {
          console.log("[MapView] ✓ layers prêts (load)");
          setLayersVersion((v) => v + 1);
        });
        setMapReady(true);
        const c = map.getCenter();
        onMapMove?.(c.lng, c.lat);
      });

      // Re-setup les layers après chaque changement de style (theme toggle)
      map.on("style.load", () => {
        if (!mapRef.current) return;
        safeSetupLayers(map, () => {
          console.log("[MapView] ✓ layers ré-injectés (style.load)");
          setLayersVersion((v) => v + 1);
        });
      });

      let moveTimer: ReturnType<typeof setTimeout>;
      map.on("moveend", () => {
        clearTimeout(moveTimer);
        moveTimer = setTimeout(() => {
          const c = map.getCenter();
          onMapMove?.(c.lng, c.lat);
        }, 2000);
      });

      return () => {
        map.remove();
        mapRef.current = null;
        setMapReady(false);
      };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Bascule le style mapbox quand le thème change (et pas au mount,
    // sinon setStyle wipe les layers pour rien et le point user reste fantôme)
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;
      if (appliedThemeRef.current === theme) return;
      appliedThemeRef.current = theme;
      const target = theme === "light"
        ? "mapbox://styles/mapbox/light-v11"
        : "mapbox://styles/mapbox/dark-v11";
      map.setStyle(target);
    }, [theme, mapReady]);

    // Notifier le parent dès que la position globale est connue
    useEffect(() => {
      if (globalPosition) onUserLocation(globalPosition[0], globalPosition[1]);
    }, [globalPosition, onUserLocation]);

    // Sync POIs
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;
      const src = map.getSource(POI_SOURCE) as mapboxgl.GeoJSONSource | undefined;
      if (!src) return;
      const features = (nearbyPois ?? [])
        .filter((poi) => !places.some((p) =>
          Math.abs(p.lat - poi.lat) < 0.0002 && Math.abs(p.lng - poi.lng) < 0.0002
        ))
        .map((poi) => {
          const color = PLACE_TYPE_COLORS[poi.type] ?? PLACE_TYPE_COLORS.other;
          return {
            type: "Feature" as const,
            geometry: { type: "Point" as const, coordinates: [poi.lng, poi.lat] },
            properties: {
              id: poi.id, name: poi.name, type: poi.type,
              address: poi.address ?? "", color: color.hex,
            },
          };
        });
      src.setData({ type: "FeatureCollection", features });
    }, [nearbyPois, places, mapReady, layersVersion]);

    // Sync places épinglées en GeoJSON layer (au lieu de markers HTML — beaucoup plus fluide)
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;
      const src = map.getSource(PLACES_SOURCE) as mapboxgl.GeoJSONSource | undefined;
      if (!src) return;
      const features = places.map((p) => {
        const color = PLACE_TYPE_COLORS[p.type] ?? PLACE_TYPE_COLORS.other;
        return {
          type: "Feature" as const,
          geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] },
          properties: {
            id: p.id,
            name: p.name,
            type: p.type,
            color: color.hex,
            selected: p.id === selectedPlaceId,
          },
        };
      });
      src.setData({ type: "FeatureCollection", features });
      // Stocker les places sur l'instance map pour les retrouver au click
      (map as any)._places = places;
    }, [places, selectedPlaceId, mapReady, layersVersion]);

    // Sync position user dans le layer GeoJSON
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady || layersVersion === 0) return;
      const src = map.getSource(USER_SOURCE) as mapboxgl.GeoJSONSource | undefined;
      if (!src) { console.warn("[MapView] USER_SOURCE pas encore prêt"); return; }
      if (!globalPosition) {
        console.log("[MapView] pas de position user — layer vide");
        src.setData({ type: "FeatureCollection", features: [] });
        return;
      }
      // Centrer AVANT de poser la feature, comme ça mapbox lit le source avec le bon viewport
      if (!userCentered) {
        console.log("[MapView] jumpTo position user");
        map.jumpTo({ center: globalPosition, zoom: 14 });
        setUserCentered(true);
      }

      console.log("[MapView] ✓ point user posé à", globalPosition);
      src.setData({
        type: "FeatureCollection",
        features: [{
          type: "Feature", properties: {},
          geometry: { type: "Point", coordinates: globalPosition },
        }],
      });
      // Force un repaint — sans ça, mapbox peut "oublier" de rendre les features posées juste après un jumpTo
      map.triggerRepaint();
    }, [globalPosition, mapReady, userCentered, layersVersion]);

    // Animation pulse du cercle externe (uniquement quand on a une position + layers prêts)
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady || !globalPosition || layersVersion === 0) return;
      let raf = 0;
      const start = performance.now();
      function tick(now: number) {
        if (!map) return;
        // Skip ce frame si le layer n'est pas encore là (setStyle peut le wipe temporairement)
        if (!map.getLayer(USER_PULSE_LAYER)) {
          raf = requestAnimationFrame(tick);
          return;
        }
        const t = ((now - start) % 2000) / 2000; // cycle 2s
        const radius  = 14 + t * 22;             // 14 → 36 px
        const opacity = 0.45 * (1 - t);          // 0.45 → 0
        map.setPaintProperty(USER_PULSE_LAYER, "circle-radius",  radius);
        map.setPaintProperty(USER_PULSE_LAYER, "circle-opacity", opacity);
        raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }, [mapReady, globalPosition, layersVersion]);

    function recenter() {
      const map = mapRef.current;
      const pos = lastPositionRef.current;
      if (!map || !pos) return;
      map.flyTo({ center: pos, zoom: 14, duration: 800 });
    }

    return (
      <div style={{ width: "100%", height: "100%", position: "relative" }}>
        <div ref={containerRef} className="w-full h-full" />

        {/* Bouton recentrer — en bas à droite, au-dessus de la BottomNav */}
        {permission !== "denied" && (
          <button
            onClick={recenter}
            disabled={!globalPosition}
            style={{
              position: "absolute", right: 16, zIndex: 5,
              bottom: "calc(96px + env(safe-area-inset-bottom) + 12px)",
              width: 52, height: 52, borderRadius: 16,
              background: globalPosition
                ? "linear-gradient(135deg, #a855f7, #ec4899)"
                : "rgba(20,12,35,0.78)",
              backdropFilter: "blur(16px)",
              border: globalPosition
                ? "1.5px solid rgba(255,255,255,.18)"
                : "1px solid rgba(168,85,247,0.3)",
              boxShadow: globalPosition
                ? "0 0 22px rgba(236,72,153,.55), 0 0 44px rgba(168,85,247,.3), 0 4px 12px rgba(0,0,0,.4)"
                : "0 0 12px rgba(168,85,247,.15)",
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: globalPosition ? "pointer" : "wait",
              transition: "transform .15s",
            }}
            onTouchStart={(e) => (e.currentTarget.style.transform = "scale(0.92)")}
            onTouchEnd={(e) => (e.currentTarget.style.transform = "scale(1)")}
            onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
            onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
            aria-label="Recentrer sur ma position"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={globalPosition ? "#ffffff" : "rgba(245,232,255,.4)"} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9"/>
              <line x1="12" y1="2"  x2="12" y2="5"/>
              <line x1="12" y1="19" x2="12" y2="22"/>
              <line x1="2"  y1="12" x2="5"  y2="12"/>
              <line x1="19" y1="12" x2="22" y2="12"/>
              <circle cx="12" cy="12" r="2.5" fill={globalPosition ? "#ffffff" : "transparent"} stroke="none"/>
            </svg>
          </button>
        )}
      </div>
    );
  }
);

export default MapView;
export type { NearbyPoi };
