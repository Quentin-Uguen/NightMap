import { useState } from "react";
import { X, Star, Trash2, Plus, Clock, Users } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Place } from "@nightmap/types";
import { PLACE_TYPE_LABELS, PLACE_TYPE_EMOJI, PLACE_TYPE_COLORS } from "@/lib/utils";
import { visitsApi, groupsApi } from "@/lib/api";
import { T } from "@/lib/theme";

interface PlaceDetailSheetProps {
  place: Place;
  onClose: () => void;
  onDelete: (id: string) => void;
  deleting?: boolean;
}

function StarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          onMouseEnter={() => setHover(i)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(i)}
          className="transition-transform hover:scale-110 active:scale-95"
        >
          <Star
            className="w-7 h-7 transition-colors"
            fill={(hover || value) >= i ? "#EC4899" : "none"}
            stroke={(hover || value) >= i ? "#EC4899" : "rgba(255,255,255,0.2)"}
          />
        </button>
      ))}
    </div>
  );
}

function formatDate(d: Date | string) {
  return new Date(d).toLocaleDateString("fr-FR", {
    day: "numeric", month: "short", year: "numeric",
  });
}

export default function PlaceDetailSheet({ place, onClose, onDelete, deleting }: PlaceDetailSheetProps) {
  const queryClient = useQueryClient();
  const color = PLACE_TYPE_COLORS[place.type] ?? PLACE_TYPE_COLORS.other;
  const letter = place.name[0]?.toUpperCase() ?? "?";

  const [showVisitForm, setShowVisitForm] = useState(false);
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const { data: groups = [] } = useQuery({ queryKey: ["groups"], queryFn: groupsApi.list });

  const { data: visits = [] } = useQuery({
    queryKey: ["visits", place.id],
    queryFn: () => visitsApi.byPlace(place.id),
  });

  const visitMutation = useMutation({
    mutationFn: visitsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visits", place.id] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      setShowVisitForm(false);
      setRating(0);
      setNote("");
      setSelectedGroupId(null);
    },
  });

  const avgRating = visits.length
    ? visits.reduce((s, v) => s + (v.rating ?? 0), 0) / visits.filter((v) => v.rating).length
    : 0;

  function handleSubmitVisit(e: React.FormEvent) {
    e.preventDefault();
    visitMutation.mutate({
      placeId: place.id,
      rating: rating || undefined,
      note: note || undefined,
      groupId: selectedGroupId ?? undefined,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-t-3xl overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header gradient */}
        <div
          className="relative px-5 pt-4 pb-5 shrink-0"
          style={{ background: `linear-gradient(160deg, ${color.hex}50 0%, ${T.bg} 100%)` }}
        >
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4" />
          <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/10">
            <X className="w-4 h-4 text-white/70" />
          </button>

          <div className="flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl font-bold text-white shrink-0"
              style={{ background: color.hex, boxShadow: `0 0 24px ${color.hex}80` }}
            >
              {letter}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold text-white truncate">{place.name}</h2>
              <p className="text-sm text-white/50 truncate">
                {PLACE_TYPE_LABELS[place.type]}
                {place.address ? ` · ${place.address}` : ""}
              </p>
              {visits.length > 0 && (
                <div className="flex items-center gap-1.5 mt-1">
                  <div className="flex">
                    {[1,2,3,4,5].map((i) => (
                      <Star key={i} className="w-3.5 h-3.5"
                        fill={avgRating >= i ? "#EC4899" : "none"}
                        stroke={avgRating >= i ? "#EC4899" : "rgba(255,255,255,0.2)"}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-white/50">{avgRating.toFixed(1)} · {visits.length} visite{visits.length > 1 ? "s" : ""}</span>
                </div>
              )}
            </div>
          </div>

          {/* Tag type */}
          <div className="mt-3 flex gap-2 flex-wrap">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
              style={{ background: `${color.hex}25`, border: `1px solid ${color.hex}50`, color: color.hex }}>
              {PLACE_TYPE_EMOJI[place.type]} {PLACE_TYPE_LABELS[place.type]}
            </span>
          </div>
        </div>

        {/* Corps scrollable */}
        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5" style={{ background: T.bg }}>

          {/* Formulaire visite */}
          {showVisitForm ? (
            <form onSubmit={handleSubmitVisit} className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm uppercase tracking-wider" style={{ color: T.textDim }}>Nouvelle visite</h3>
                <button type="button" onClick={() => setShowVisitForm(false)} style={{ color: T.textMute }}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <p className="text-xs mb-2" style={{ color: T.textMute }}>Note</p>
                <StarRating value={rating} onChange={setRating} />
              </div>

              {groups.length > 0 && (
                <div>
                  <p className="text-xs mb-2 flex items-center gap-1.5" style={{ color: T.textMute }}>
                    <Users className="w-3 h-3" /> Avec un groupe (optionnel)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {groups.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setSelectedGroupId(selectedGroupId === g.id ? null : g.id)}
                        className="px-3 py-1.5 rounded-xl text-xs font-medium border transition-all"
                        style={selectedGroupId === g.id
                          ? { background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`, color: "white", borderColor: "transparent" }
                          : { background: T.surface, color: T.textDim, borderColor: T.border }
                        }
                      >
                        {g.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs mb-2" style={{ color: T.textMute }}>Commentaire</p>
                <textarea
                  className="input-field resize-none text-sm"
                  rows={3}
                  placeholder="C'était comment ?"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <button type="submit" disabled={visitMutation.isPending}
                className="w-full py-3.5 rounded-2xl font-semibold text-sm transition-all active:scale-95"
                style={{ color: "#fff", background: `linear-gradient(135deg, ${color.hex}, ${T.magenta})`, boxShadow: `0 0 20px ${color.hex}40` }}>
                {visitMutation.isPending ? "Enregistrement…" : "Épingler la visite"}
              </button>
            </form>
          ) : (
            <button
              onClick={() => setShowVisitForm(true)}
              className="w-full py-3.5 rounded-2xl font-semibold text-sm transition-all active:scale-95 flex items-center justify-center gap-2"
              style={{ color: "#fff", background: `linear-gradient(135deg, ${color.hex}, ${T.magenta})`, boxShadow: `0 0 20px ${color.hex}40` }}>
              <Plus className="w-4 h-4" />
              J'y suis allé·e
            </button>
          )}

          {/* Historique des visites */}
          {visits.length > 0 && (
            <div>
              <h3 className="text-xs uppercase tracking-wider mb-3" style={{ color: T.textMute }}>
                {visits.length} visite{visits.length > 1 ? "s" : ""}
              </h3>
              <div className="space-y-3">
                {visits.map((v) => (
                  <div key={v.id} className="glass rounded-xl p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex gap-0.5">
                        {[1,2,3,4,5].map((i) => (
                          <Star key={i} className="w-3.5 h-3.5"
                            fill={(v.rating ?? 0) >= i ? T.magenta : "none"}
                            stroke={(v.rating ?? 0) >= i ? T.magenta : T.textMute}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-1 text-xs" style={{ color: T.textMute }}>
                        <Clock className="w-3 h-3" />
                        {formatDate(v.visitedAt)}
                      </div>
                    </div>
                    {v.note && <p className="text-sm italic" style={{ color: T.textDim }}>« {v.note} »</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Supprimer le pin */}
          <div className="pt-1 pb-2">
            <button
              onClick={() => onDelete(place.id)}
              disabled={deleting}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all text-sm disabled:opacity-50">
              <Trash2 className="w-4 h-4" />
              {deleting ? "Suppression…" : "Supprimer ce lieu"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
