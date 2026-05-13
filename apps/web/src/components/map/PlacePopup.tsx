import { Trash2, Star } from "lucide-react";
import type { Place } from "@nightmap/types";
import { PLACE_TYPE_EMOJI, PLACE_TYPE_LABELS } from "@/lib/utils";

interface PlacePopupProps {
  place: Place;
  onDelete: (id: string) => void;
  onClose: () => void;
  deleting?: boolean;
}

export default function PlacePopup({ place, onDelete, onClose, deleting }: PlacePopupProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-sm card neon-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-neon flex items-center justify-center text-2xl shadow-neon-purple">
              {PLACE_TYPE_EMOJI[place.type] ?? "📍"}
            </div>
            <div>
              <h3 className="font-semibold text-white">{place.name}</h3>
              <p className="text-xs text-white/50">{PLACE_TYPE_LABELS[place.type]}</p>
            </div>
          </div>
        </div>

        {place.address && (
          <p className="text-xs text-white/40 mb-4">📍 {place.address}</p>
        )}

        <div className="flex gap-2 mt-4">
          <button onClick={onClose} className="btn-ghost flex-1 text-sm py-2.5">
            Fermer
          </button>
          <button
            onClick={() => onDelete(place.id)}
            disabled={deleting}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all text-sm font-medium disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            {deleting ? "Suppression…" : "Supprimer"}
          </button>
        </div>
      </div>
    </div>
  );
}
