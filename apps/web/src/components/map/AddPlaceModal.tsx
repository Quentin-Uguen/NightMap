import { useState } from "react";
import { X } from "lucide-react";
import type { PlaceType } from "@nightmap/types";
import { PLACE_TYPE_LABELS, PLACE_TYPE_EMOJI } from "@/lib/utils";
import { cn } from "@/lib/utils";

const PLACE_TYPES: PlaceType[] = ["bar", "cocktail_bar", "nightclub", "rooftop", "beer_hall", "other"];

interface AddPlaceModalProps {
  lat: number;
  lng: number;
  onConfirm: (data: { name: string; type: PlaceType }) => void;
  onClose: () => void;
  loading?: boolean;
}

export default function AddPlaceModal({ lat, lng, onConfirm, onClose, loading }: AddPlaceModalProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<PlaceType>("bar");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onConfirm({ name: name.trim(), type });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md card neon-border animate-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-lg">Ajouter un lieu</h3>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-white/40 mb-5">
          📍 {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-sm text-white/60 mb-1.5 block">Nom du lieu</label>
            <input
              autoFocus
              type="text"
              className="input-field"
              placeholder="Le Babylone, L'Ours Rouge…"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="text-sm text-white/60 mb-2 block">Type</label>
            <div className="grid grid-cols-3 gap-2">
              {PLACE_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={cn(
                    "flex flex-col items-center gap-1 p-3 rounded-xl border text-xs font-medium transition-all",
                    type === t
                      ? "border-neon-purple/60 bg-neon-purple/20 text-white shadow-neon-purple"
                      : "border-white/10 bg-white/5 text-white/60 hover:border-white/20 hover:bg-white/10"
                  )}
                >
                  <span className="text-xl">{PLACE_TYPE_EMOJI[t]}</span>
                  {PLACE_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">
              Annuler
            </button>
            <button type="submit" className="btn-primary flex-1" disabled={loading || !name.trim()}>
              {loading ? "Ajout…" : "Épingler"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
