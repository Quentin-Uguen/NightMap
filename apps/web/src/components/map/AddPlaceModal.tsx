import { useState } from "react";
import { X } from "lucide-react";
import type { PlaceType } from "@nightmap/types";
import { PLACE_TYPE_LABELS, PLACE_TYPE_EMOJI } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { T } from "@/lib/theme";

const PLACE_TYPES: PlaceType[] = ["bar", "cocktail_bar", "nightclub", "rooftop", "beer_hall", "other"];

interface AddPlaceModalProps {
  lat: number;
  lng: number;
  initialName?: string;
  onConfirm: (data: { name: string; type: PlaceType }) => void;
  onClose: () => void;
  loading?: boolean;
}

export default function AddPlaceModal({ lat, lng, initialName, onConfirm, onClose, loading }: AddPlaceModalProps) {
  const [name, setName] = useState(initialName ?? "");
  const [type, setType] = useState<PlaceType>("bar");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onConfirm({ name: name.trim(), type });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" style={{ background: "rgba(0,0,0,.55)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-md card neon-border animate-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-lg" style={{ color: T.text }}>Ajouter un lieu</h3>
          <button onClick={onClose} className="p-2 rounded-xl transition-colors" style={{ color: T.textDim }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs mb-5" style={{ color: T.textMute }}>
          📍 {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-sm mb-1.5 block" style={{ color: T.textDim }}>Nom du lieu</label>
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
            <label className="text-sm mb-2 block" style={{ color: T.textDim }}>Type</label>
            <div className="grid grid-cols-3 gap-2">
              {PLACE_TYPES.map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setType(tp)}
                  className={cn("flex flex-col items-center gap-1 p-3 rounded-xl border text-xs font-medium transition-all")}
                  style={type === tp
                    ? {
                        borderColor: `${T.violet}99`,
                        background: `${T.violet}33`,
                        color: T.text,
                        boxShadow: `0 0 18px ${T.violet}55`,
                      }
                    : {
                        borderColor: T.border,
                        background: T.surface,
                        color: T.textDim,
                      }
                  }
                >
                  <span className="text-xl">{PLACE_TYPE_EMOJI[tp]}</span>
                  {PLACE_TYPE_LABELS[tp]}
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
