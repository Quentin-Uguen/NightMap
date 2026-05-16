import { useState, useCallback, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Place, PlaceType } from "@nightmap/types";
import { placesApi } from "@/lib/api";
import { useNearbyPois } from "@/hooks/useNearbyPois";
import MapView, { type MapViewHandle, type NearbyPoi } from "@/components/map/MapView";
import AddPlaceModal from "@/components/map/AddPlaceModal";
import PlaceCard from "@/components/map/PlaceCard";
import PlaceDetailSheet from "@/components/map/PlaceDetailSheet";
import SearchBar from "@/components/map/SearchBar";
import MapFilters from "@/components/map/MapFilters";
import Navbar from "@/components/layout/Navbar";

interface PendingPin { lat: number; lng: number; name?: string }

export default function MapPage() {
  const queryClient = useQueryClient();
  const mapRef = useRef<MapViewHandle>(null);

  const [pendingPin, setPendingPin] = useState<PendingPin | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [detailPlace, setDetailPlace] = useState<Place | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [filter, setFilter] = useState<PlaceType | "all">("all");

  const { data: allPlaces = [] } = useQuery({
    queryKey: ["places"],
    queryFn: placesApi.list,
  });

  const { data: nearbyPois = [], isFetching: loadingPois, dataUpdatedAt } = useNearbyPois(userLocation);
  const [visiblePois, setVisiblePois] = useState<NearbyPoi[]>([]);

  // Affichage progressif 5 par 5 toutes les 80ms — ne se relance que si les données changent vraiment (pas au changement de filtre)
  useEffect(() => {
    setVisiblePois([]);
    if (!nearbyPois.length) return;
    let i = 0;
    const id = setInterval(() => {
      i += 5;
      setVisiblePois(nearbyPois.slice(0, i));
      if (i >= nearbyPois.length) clearInterval(id);
    }, 80);
    return () => clearInterval(id);
  }, [dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Filtrage côté client — instantané, sans nouvel appel réseau
  const filteredPois = filter === "all"
    ? visiblePois
    : visiblePois.filter((poi) => poi.type === filter);

  const places = filter === "all" ? allPlaces : allPlaces.filter((p) => p.type === filter);

  const createMutation = useMutation({
    mutationFn: placesApi.create,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["places"] }); setPendingPin(null); },
  });

  const deleteMutation = useMutation({
    mutationFn: placesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["places"] });
      setDetailPlace(null);
      setSelectedPlace(null);
    },
  });

  const handleMapClick = useCallback((lat: number, lng: number) => {
    setSelectedPlace(null);
    setDetailPlace(null);
    setPendingPin({ lat, lng });
  }, []);

  const handlePlaceClick = useCallback((place: Place) => {
    setPendingPin(null);
    setDetailPlace(null);
    setSelectedPlace(place);
    mapRef.current?.flyTo(place.lng, place.lat);
  }, []);

  const handleNearbyPoiClick = useCallback((poi: NearbyPoi) => {
    setPendingPin({ lat: poi.lat, lng: poi.lng, name: poi.name });
    setSelectedPlace(null);
    setDetailPlace(null);
    mapRef.current?.flyTo(poi.lng, poi.lat);
  }, []);

  const handleUserLocation = useCallback((lng: number, lat: number) => {
    setUserLocation([lng, lat]);
  }, []);


  function handleSearchResult(lng: number, lat: number, name: string) {
    mapRef.current?.flyTo(lng, lat);
    setPendingPin({ lat, lng, name });
    setSelectedPlace(null);
    setDetailPlace(null);
  }

  return (
    <div className="h-dvh relative overflow-hidden">
      <Navbar />

      {/* Barre de recherche + filtres sous la navbar flottante */}
      <div className="absolute top-14 left-0 right-0 z-30 flex flex-col gap-2 px-3 pt-2">
        <SearchBar userLocation={userLocation} onSelectResult={handleSearchResult} />
        <MapFilters active={filter} onChange={setFilter} />
      </div>

      {loadingPois && (
        <div className="absolute bottom-36 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs"
          style={{ background: "rgba(20,12,35,.8)", border: "1px solid rgba(168,85,247,.3)", backdropFilter: "blur(12px)", color: "rgba(245,232,255,.6)" }}
        >
          <div className="w-3 h-3 rounded-full border border-neon-purple border-t-transparent animate-spin" />
          Chargement des lieux…
        </div>
      )}

      {/* Carte plein écran */}
      <div className="absolute inset-0">
        <MapView
          ref={mapRef}
          places={places}
          nearbyPois={filteredPois}
          selectedPlaceId={selectedPlace?.id}
          onMapClick={handleMapClick}
          onPlaceClick={handlePlaceClick}
          onNearbyPoiClick={handleNearbyPoiClick}
          onUserLocation={handleUserLocation}
        />

        {selectedPlace && !detailPlace && (
          <PlaceCard
            place={selectedPlace}
            userLocation={userLocation}
            onClose={() => setSelectedPlace(null)}
            onDetail={() => setDetailPlace(selectedPlace)}
          />
        )}
      </div>

      {detailPlace && (
        <PlaceDetailSheet
          place={detailPlace}
          onClose={() => setDetailPlace(null)}
          onDelete={(id) => deleteMutation.mutate(id)}
          deleting={deleteMutation.isPending}
        />
      )}

      {pendingPin && (
        <AddPlaceModal
          lat={pendingPin.lat}
          lng={pendingPin.lng}
          initialName={pendingPin.name}
          onConfirm={(data) => createMutation.mutate({ ...data, lat: pendingPin.lat, lng: pendingPin.lng })}
          onClose={() => setPendingPin(null)}
          loading={createMutation.isPending}
        />
      )}
    </div>
  );
}
