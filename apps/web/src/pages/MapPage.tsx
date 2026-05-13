import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Place, PlaceType } from "@nightmap/types";
import { placesApi } from "@/lib/api";
import MapView from "@/components/map/MapView";
import AddPlaceModal from "@/components/map/AddPlaceModal";
import PlacePopup from "@/components/map/PlacePopup";
import Navbar from "@/components/layout/Navbar";
import { MapPin } from "lucide-react";

interface PendingPin {
  lat: number;
  lng: number;
}

export default function MapPage() {
  const queryClient = useQueryClient();
  const [pendingPin, setPendingPin] = useState<PendingPin | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);

  const { data: places = [] } = useQuery({
    queryKey: ["places"],
    queryFn: placesApi.list,
  });

  const createMutation = useMutation({
    mutationFn: placesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["places"] });
      setPendingPin(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: placesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["places"] });
      setSelectedPlace(null);
    },
  });

  const handleMapClick = useCallback((lat: number, lng: number) => {
    setPendingPin({ lat, lng });
    setSelectedPlace(null);
  }, []);

  const handlePlaceClick = useCallback((place: Place) => {
    setSelectedPlace(place);
    setPendingPin(null);
  }, []);

  function handleAddPlace(data: { name: string; type: PlaceType }) {
    if (!pendingPin) return;
    createMutation.mutate({
      ...data,
      lat: pendingPin.lat,
      lng: pendingPin.lng,
    });
  }

  return (
    <div className="h-screen flex flex-col">
      <Navbar />

      {/* Carte plein écran */}
      <div className="flex-1 pt-14 relative">
        <MapView
          places={places}
          onMapClick={handleMapClick}
          onPlaceClick={handlePlaceClick}
        />

        {/* Compteur de pins */}
        <div className="absolute bottom-6 left-4 glass rounded-2xl px-4 py-2.5 flex items-center gap-2 neon-border">
          <MapPin className="w-4 h-4 text-neon-purple" />
          <span className="text-sm font-medium">
            {places.length} lieu{places.length !== 1 ? "x" : ""}
          </span>
        </div>

        {/* Indication de clic */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="glass rounded-full px-4 py-2 text-xs text-white/40">
            Clique sur la carte pour épingler un lieu
          </div>
        </div>
      </div>

      {/* Modales */}
      {pendingPin && (
        <AddPlaceModal
          lat={pendingPin.lat}
          lng={pendingPin.lng}
          onConfirm={handleAddPlace}
          onClose={() => setPendingPin(null)}
          loading={createMutation.isPending}
        />
      )}

      {selectedPlace && (
        <PlacePopup
          place={selectedPlace}
          onDelete={(id) => deleteMutation.mutate(id)}
          onClose={() => setSelectedPlace(null)}
          deleting={deleteMutation.isPending}
        />
      )}
    </div>
  );
}
