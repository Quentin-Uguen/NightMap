import { useEffect, useRef, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import type { Place } from "@nightmap/types";
import { PLACE_TYPE_EMOJI } from "@/lib/utils";

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN ?? "";

interface MapViewProps {
  places: Place[];
  onMapClick: (lat: number, lng: number) => void;
  onPlaceClick: (place: Place) => void;
}

export default function MapView({ places, onMapClick, onPlaceClick }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [2.3488, 48.8534], // Paris par défaut
      zoom: 13,
      attributionControl: false,
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    map.addControl(
      new mapboxgl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true,
      }),
      "top-right"
    );

    map.on("click", (e) => {
      // Ignorer les clics sur les marqueurs
      const features = map.queryRenderedFeatures(e.point);
      if (features.length > 0 && features[0].layer) return;
      onMapClick(e.lngLat.lat, e.lngLat.lng);
    });

    map.on("load", () => {
      // Style sombre personnalisé — teintes violettes sur les routes
      if (map.getLayer("road-label")) {
        map.setPaintProperty("road-label", "text-color", "#a855f7");
      }
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [onMapClick]);

  // Synchroniser les marqueurs avec les pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const currentIds = new Set(places.map((p) => p.id));

    // Supprimer les marqueurs obsolètes
    markersRef.current.forEach((marker, id) => {
      if (!currentIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    });

    // Ajouter les nouveaux marqueurs
    places.forEach((place) => {
      if (markersRef.current.has(place.id)) return;

      const el = document.createElement("div");
      el.className = "nightmap-marker";
      el.innerHTML = `<span>${PLACE_TYPE_EMOJI[place.type] ?? "📍"}</span>`;
      el.style.cssText = `
        width: 40px; height: 40px;
        display: flex; align-items: center; justify-content: center;
        font-size: 20px;
        background: linear-gradient(135deg, rgba(168,85,247,0.8), rgba(236,72,153,0.8));
        border: 2px solid rgba(168,85,247,0.6);
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 0 16px rgba(168,85,247,0.6);
        transition: transform 0.2s;
      `;
      el.addEventListener("mouseenter", () => (el.style.transform = "scale(1.2)"));
      el.addEventListener("mouseleave", () => (el.style.transform = "scale(1)"));
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onPlaceClick(place);
      });

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([place.lng, place.lat])
        .addTo(map);

      markersRef.current.set(place.id, marker);
    });
  }, [places, onPlaceClick]);

  return <div ref={containerRef} className="w-full h-full" />;
}
