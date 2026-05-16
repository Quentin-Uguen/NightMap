import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Route, CheckCircle2, Circle, MapPin, X, Pencil, ChevronUp, ChevronDown, Users, UserPlus, Radio } from "lucide-react";
import mapboxgl from "mapbox-gl";
import { barathonsApi, placesApi, groupsApi, friendsApi, barathonParticipantsApi, type BarathonWithStops, type BarathonParticipant as BarathonParticipantApi } from "@/lib/api";
import { PLACE_TYPE_COLORS, PLACE_TYPE_EMOJI, PLACE_TYPE_LABELS } from "@/lib/utils";
import { useNearbyPois } from "@/hooks/useNearbyPois";
import { useLiveBarathon } from "@/hooks/useLiveBarathon";
import Navbar from "@/components/layout/Navbar";
import FriendProfileSheet from "@/components/profile/FriendProfileSheet";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import type { Place, PlaceType } from "@nightmap/types";
import type { NearbyPoi } from "@/components/map/MapView";
import { T, useTheme } from "@/lib/theme";

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN ?? "";

type SelectableItem =
  | { kind: "pinned"; id: string; name: string; type: PlaceType; address?: string | null }
  | { kind: "nearby"; id: string; name: string; type: string; address?: string; poi: NearbyPoi };

// ─── Bouton glass générique ───────────────────────────────────────────────────
function GlassBtn({ onClick, children, style = {} }: { onClick?: () => void; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 40, height: 40, borderRadius: 12, flexShrink: 0,
        background: T.surface, backdropFilter: "blur(16px)",
        border: `1px solid ${T.border}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: `0 0 14px rgba(168,85,247,.2)`,
        cursor: "pointer",
        ...style,
      }}
    >{children}</button>
  );
}

// ─── Détail d'un barathon — plein écran Direction A ──────────────────────────
type EditStop = { localId: string; place: Place; existingStopId?: string };

function BarathonDetail({ barathon: initial, onClose }: { barathon: BarathonWithStops; onClose: () => void }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [barathon, setBarathon] = useState<BarathonWithStops>(initial);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(initial.name);
  const [editStops, setEditStops] = useState<EditStop[]>(
    initial.stops.map((s) => ({ localId: s.id, place: s.place, existingStopId: s.id }))
  );
  const [editGroupId, setEditGroupId] = useState<string | null>(initial.groupId ?? null);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [showGroupPicker, setShowGroupPicker] = useState(false);

  const { data: myGroups = [] } = useQuery({ queryKey: ["groups"], queryFn: groupsApi.list });
  const currentGroup = myGroups.find((g) => g.id === (editing ? editGroupId : barathon.groupId));

  const checkMutation = useMutation({
    mutationFn: ({ stopId, done }: { stopId: string; done: boolean }) =>
      barathonsApi.checkStop(barathon.id, stopId, done),
    onSuccess: (result) => {
      const updatedStop = result.data;
      setBarathon((prev) => ({
        ...prev,
        stops: prev.stops.map((s) => (s.id === updatedStop.id ? updatedStop : s)),
      }));
      queryClient.invalidateQueries({ queryKey: ["barathons"] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: "draft" | "active" | "completed") => barathonsApi.updateStatus(barathon.id, status),
    onSuccess: (updated) => { setBarathon(updated); queryClient.invalidateQueries({ queryKey: ["barathons"] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => barathonsApi.delete(barathon.id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["barathons"] }); onClose(); },
  });

  const saveMutation = useMutation({
    mutationFn: () => barathonsApi.update(barathon.id, {
      name: editName.trim(),
      stops: editStops.map((s) => ({ placeId: s.place.id })),
      groupId: editGroupId,
    }),
    onSuccess: (updated) => {
      setBarathon(updated);
      setEditStops(updated.stops.map((s) => ({ localId: s.id, place: s.place, existingStopId: s.id })));
      setEditGroupId(updated.groupId ?? null);
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["barathons"] });
      queryClient.invalidateQueries({ queryKey: ["group-barathons"] });
    },
  });

  function startEdit() {
    setEditName(barathon.name);
    setEditStops(barathon.stops.map((s) => ({ localId: s.id, place: s.place, existingStopId: s.id })));
    setEditGroupId(barathon.groupId ?? null);
    setEditing(true);
  }
  function cancelEdit() { setEditing(false); }
  function moveStop(idx: number, dir: -1 | 1) {
    setEditStops((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }
  function removeEditStop(idx: number) {
    setEditStops((prev) => prev.filter((_, i) => i !== idx));
  }
  function addEditStop(place: Place) {
    if (editStops.some((s) => s.place.id === place.id)) {
      setShowAddPicker(false);
      return;
    }
    setEditStops((prev) => [...prev, { localId: `new-${Date.now()}-${place.id}`, place }]);
    setShowAddPicker(false);
  }

  const displayStops = editing ? editStops.map((s) => ({ id: s.localId, place: s.place, done: false })) : barathon.stops;
  const done = barathon.stops.filter((s) => s.done).length;
  const total = displayStops.length;
  const canSave = editing && editName.trim().length > 0 && editStops.length > 0;
  const stopsDirty = editing && (
    editName.trim() !== barathon.name ||
    editStops.length !== barathon.stops.length ||
    editStops.some((s, i) => barathon.stops[i]?.placeId !== s.place.id) ||
    (editGroupId ?? null) !== (barathon.groupId ?? null)
  );

  // Extraire "Vendredi" et "Néon" si le nom suit ce pattern — sinon afficher tout en gradient
  const titleParts = barathon.name.split(" ");
  const titleMain = titleParts.slice(0, -1).join(" ");
  const titleAccent = titleParts[titleParts.length - 1];

  return (
    <div className="fixed inset-0 z-50" style={{ background: T.bgGrad }}>
      {/* Header */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
        padding: "calc(env(safe-area-inset-top) + 14px) 20px 0",
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
      }}>
        <GlassBtn onClick={editing ? cancelEdit : onClose}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.text} strokeWidth="2.5" strokeLinecap="round">
            {editing
              ? <path d="M18 6 6 18M6 6l12 12" />
              : <path d="M19 12H5M12 19l-7-7 7-7" />
            }
          </svg>
        </GlassBtn>

        {editing ? (
          <button
            onClick={() => saveMutation.mutate()}
            disabled={!canSave || saveMutation.isPending || !stopsDirty}
            style={{
              fontSize: 14, fontWeight: 700, color: T.cyan, background: "none", border: "none",
              textShadow: `0 0 8px ${T.cyan}88`, cursor: "pointer",
              opacity: (!canSave || !stopsDirty) ? 0.4 : 1,
            }}
          >
            {saveMutation.isPending ? "Sauvegarde…" : "Enregistrer"}
          </button>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {barathon.status === "active" && (
              <span style={{ fontSize: 13, color: T.cyan, fontWeight: 700, textShadow: `0 0 8px ${T.cyan}88` }}>
                {done}/{total} faites
              </span>
            )}
            {barathon.status === "completed" && (
              <span style={{ fontSize: 13, color: "#4ade80", fontWeight: 700 }}>Terminé ✓</span>
            )}
            {barathon.status !== "completed" && (
              <button
                onClick={startEdit}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "8px 14px", borderRadius: 12, fontSize: 13, fontWeight: 700,
                  color: T.text, cursor: "pointer",
                  background: T.surface, backdropFilter: "blur(16px)",
                  border: `1px solid ${T.violet}55`,
                  boxShadow: `0 0 14px ${T.violet}33`,
                }}
              >
                <Pencil style={{ width: 14, height: 14, color: T.violet }} />
                Modifier
              </button>
            )}
            {barathon.status === "draft" && (
              <button
                onClick={async () => {
                  const ok = await confirm({
                    title: "Supprimer ce barathon ?",
                    message: "Cette action est définitive : étapes et invitations seront perdues.",
                    confirmLabel: "Supprimer",
                    tone: "danger",
                  });
                  if (ok) deleteMutation.mutate();
                }}
                style={{ fontSize: 12, fontWeight: 600, color: "rgba(239,68,68,.7)", background: "none", border: "none", cursor: "pointer" }}
              >
                Suppr.
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable content */}
      <div style={{
        position: "absolute", inset: 0,
        overflowY: "auto",
        padding: `calc(env(safe-area-inset-top) + 72px) 20px calc(env(safe-area-inset-bottom) + 96px)`,
      }}>
        {/* Titre */}
        <div style={{ marginBottom: 16 }}>
          {editing ? (
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 8,
              padding: "4px 10px", borderRadius: 99,
              background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
              fontSize: 10, fontWeight: 800, color: "#fff", letterSpacing: 1,
              boxShadow: `0 0 14px ${T.violet}66`,
            }}>
              <Pencil style={{ width: 11, height: 11 }} />
              MODE ÉDITION
            </div>
          ) : (
            <div style={{ fontSize: 11, color: T.textMute, letterSpacing: 1.2, fontWeight: 700, marginBottom: 6 }}>
              {barathon.status === "draft" ? "BARATHON · BROUILLON"
                : barathon.status === "active" ? "SOIRÉE EN COURS"
                  : "BARATHON · TERMINÉ"}
            </div>
          )}
          {editing ? (
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              autoFocus
              placeholder="Nom du barathon"
              style={{
                width: "100%", background: "transparent", border: "none", outline: "none",
                fontSize: 32, fontWeight: 900, color: T.text, letterSpacing: -1, lineHeight: 1.1,
                padding: 0,
              }}
            />
          ) : (
            <div style={{ fontSize: 32, fontWeight: 900, color: T.text, letterSpacing: -1, lineHeight: 1.1 }}>
              {titleMain && <span>{titleMain} </span>}
              <span style={{
                background: `linear-gradient(135deg, ${T.cyan}, ${T.magenta})`,
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              }}>{titleAccent}</span>
            </div>
          )}
          <div style={{ display: "flex", gap: 16, marginTop: 8, fontSize: 12, color: T.textDim, flexWrap: "wrap" }}>
            <span>📅 {new Date(barathon.createdAt).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</span>
            <span>🗺 {total} étape{total > 1 ? "s" : ""}</span>
            {/* Badge groupe (lecture) */}
            {!editing && currentGroup && (
              <span style={{
                display: "inline-flex", alignItems: "center", gap: 4,
                padding: "1px 8px", borderRadius: 99,
                background: `${T.cyan}18`, border: `1px solid ${T.cyan}55`,
                color: T.cyan, fontSize: 11, fontWeight: 700,
              }}>
                <Users style={{ width: 10, height: 10 }} /> {currentGroup.name}
              </span>
            )}
          </div>

          {/* Sélecteur de groupe en édition */}
          {editing && (
            <button
              onClick={() => setShowGroupPicker(true)}
              style={{
                display: "flex", alignItems: "center", gap: 8, marginTop: 12,
                padding: "8px 12px", borderRadius: 12,
                background: T.surface, backdropFilter: "blur(16px)",
                border: `1px solid ${currentGroup ? T.cyan + "66" : T.border}`,
                cursor: "pointer", width: "100%",
                boxShadow: currentGroup ? `0 0 12px ${T.cyan}22` : "none",
              }}
            >
              <Users style={{ width: 14, height: 14, color: currentGroup ? T.cyan : T.textMute }} />
              <span style={{ flex: 1, textAlign: "left", fontSize: 13, color: currentGroup ? T.text : T.textMute, fontWeight: 600 }}>
                {currentGroup ? currentGroup.name : "Aucun groupe — appuie pour assigner"}
              </span>
              <span style={{ fontSize: 11, color: T.textDim }}>Modifier</span>
            </button>
          )}
        </div>

        {/* Participants & live map */}
        <ParticipantsBlock barathonId={barathon.id} status={barathon.status} createdById={barathon.createdById} />

        {/* Timeline stops */}
        <div style={{ marginTop: 8 }}>
          {displayStops.map((stop, i) => {
            const color = PLACE_TYPE_COLORS[stop.place.type]?.hex ?? T.violet;
            const nextColor = i < displayStops.length - 1
              ? (PLACE_TYPE_COLORS[displayStops[i + 1].place.type]?.hex ?? T.magenta)
              : color;
            const letter = stop.place.name[0]?.toUpperCase() ?? "?";

            return (
              <div key={stop.id} style={{ position: "relative", paddingLeft: 44, marginBottom: 4 }}>
                {/* Ligne de connexion */}
                {i < displayStops.length - 1 && (
                  <div style={{
                    position: "absolute", left: 15, top: 42, height: 28, width: 2,
                    background: `linear-gradient(180deg, ${color}, ${nextColor})`,
                    boxShadow: `0 0 8px ${color}88`,
                  }} />
                )}

                {/* Cercle numéroté */}
                <div style={{
                  position: "absolute", left: 0, top: 10,
                  width: 32, height: 32, borderRadius: "50%",
                  background: stop.done ? "rgba(255,255,255,.12)" : `linear-gradient(135deg, ${color}, ${color}aa)`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 13, fontWeight: 900, color: "#fff",
                  boxShadow: stop.done ? "none" : `0 0 12px ${color}cc`,
                  border: "2px solid rgba(255,255,255,.2)",
                  transition: "all .2s",
                }}>
                  {stop.done ? <CheckCircle2 style={{ width: 16, height: 16, opacity: .5 }} /> : i + 1}
                </div>

                {/* Carte étape */}
                <div style={{
                  marginTop: 8, marginBottom: 8, padding: 14, borderRadius: 16,
                  background: T.surface, backdropFilter: "blur(16px)",
                  border: `1px solid ${stop.done ? "rgba(255,255,255,.06)" : T.border}`,
                  display: "flex", alignItems: "center", gap: 12,
                  opacity: stop.done && !editing ? 0.55 : 1,
                  transition: "opacity .2s",
                }}>
                  {/* Avatar lettre */}
                  <div style={{
                    width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                    background: `linear-gradient(135deg, ${color}, ${color}aa)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 18, fontWeight: 900, color: "#fff",
                    boxShadow: `0 0 12px ${color}66`,
                  }}>
                    {letter}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontSize: 15, fontWeight: 800, color: T.text,
                      textDecoration: stop.done && !editing ? "line-through" : "none",
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                    }}>
                      {stop.place.name}
                    </div>
                    <div style={{ fontSize: 11, color: T.textDim, marginTop: 2 }}>
                      {PLACE_TYPE_LABELS[stop.place.type] ?? stop.place.type}
                      {stop.place.address ? ` · ${stop.place.address}` : ""}
                    </div>
                  </div>

                  {/* Contrôles : édition vs lecture */}
                  {editing ? (
                    <div style={{
                      display: "flex", alignItems: "center", gap: 4, flexShrink: 0,
                      padding: 4, borderRadius: 10,
                      background: "rgba(255,255,255,.04)", border: `1px solid ${T.border}`,
                    }}>
                      <button
                        onClick={() => moveStop(i, -1)}
                        disabled={i === 0}
                        style={{
                          width: 28, height: 28, borderRadius: 7,
                          background: "transparent", border: "none", cursor: i === 0 ? "default" : "pointer",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          opacity: i === 0 ? 0.25 : 1,
                        }}
                        title="Monter"
                      >
                        <ChevronUp style={{ width: 18, height: 18, color: T.textDim }} />
                      </button>
                      <button
                        onClick={() => moveStop(i, 1)}
                        disabled={i === displayStops.length - 1}
                        style={{
                          width: 28, height: 28, borderRadius: 7,
                          background: "transparent", border: "none", cursor: i === displayStops.length - 1 ? "default" : "pointer",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          opacity: i === displayStops.length - 1 ? 0.25 : 1,
                        }}
                        title="Descendre"
                      >
                        <ChevronDown style={{ width: 18, height: 18, color: T.textDim }} />
                      </button>
                      <div style={{ width: 1, height: 18, background: T.border }} />
                      <button
                        onClick={() => removeEditStop(i)}
                        disabled={editStops.length === 1}
                        style={{
                          width: 28, height: 28, borderRadius: 7,
                          background: "transparent", border: "none", cursor: editStops.length === 1 ? "default" : "pointer",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          opacity: editStops.length === 1 ? 0.3 : 1,
                        }}
                        title={editStops.length === 1 ? "Au moins une étape requise" : "Retirer"}
                      >
                        <X style={{ width: 16, height: 16, color: "#f87171" }} />
                      </button>
                    </div>
                  ) : (
                    barathon.status !== "draft" && (
                      <button
                        onClick={() => checkMutation.mutate({ stopId: stop.id, done: !stop.done })}
                        style={{ background: "none", border: "none", cursor: "pointer", flexShrink: 0, padding: 4 }}
                      >
                        {stop.done
                          ? <CheckCircle2 style={{ width: 22, height: 22, color: T.violet }} />
                          : <Circle style={{ width: 22, height: 22, color: "rgba(255,255,255,.2)" }} />
                        }
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}

          {/* Bouton ajouter une étape (édition uniquement) */}
          {editing && (
            <button
              onClick={() => setShowAddPicker(true)}
              style={{
                width: "100%", marginTop: 12, height: 52, borderRadius: 16,
                background: "transparent", border: `1.5px dashed ${T.violet}88`,
                color: T.violet, fontSize: 14, fontWeight: 700,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                textShadow: `0 0 8px ${T.violet}88`, cursor: "pointer",
              }}
            >
              <Plus style={{ width: 18, height: 18 }} />
              Ajouter une étape
            </button>
          )}
        </div>
      </div>

      {/* Picker d'étape (mode édition uniquement) */}
      {showAddPicker && (
        <StopPicker
          excludeIds={editStops.map((s) => s.place.id)}
          onSelect={addEditStop}
          onClose={() => setShowAddPicker(false)}
        />
      )}

      {/* Picker de groupe (mode édition uniquement) */}
      {showGroupPicker && (
        <GroupPickerSheet
          currentGroupId={editGroupId}
          groups={myGroups.map((g) => ({ id: g.id, name: g.name, membersCount: g.members.length }))}
          onSelect={(id) => { setEditGroupId(id); setShowGroupPicker(false); }}
          onClose={() => setShowGroupPicker(false)}
        />
      )}

      {/* CTA fixe en bas — caché en mode édition */}
      {!editing && (
        <div style={{
          position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 20,
          padding: `12px 20px calc(max(20px, env(safe-area-inset-bottom)) + 8px)`,
          background: `linear-gradient(180deg, transparent, ${T.bg} 40%)`,
        }}>
          {barathon.status === "draft" && (
            <button
              onClick={() => statusMutation.mutate("active")}
              disabled={statusMutation.isPending || total === 0}
              style={{
                width: "100%", height: 54, borderRadius: 16, border: "none",
                color: "#fff", fontSize: 16, fontWeight: 800, letterSpacing: -.2,
                background: `linear-gradient(135deg, ${T.violet}, ${T.magenta} 50%, ${T.cyan})`,
                boxShadow: `0 0 24px ${T.magenta}88`,
                cursor: "pointer", opacity: total === 0 ? .4 : 1,
              }}
            >
              {statusMutation.isPending ? "Lancement…" : "Lancer la soirée"}
            </button>
          )}
          {barathon.status === "active" && done === total && (
            <button
              onClick={() => statusMutation.mutate("completed")}
              style={{
                width: "100%", height: 54, borderRadius: 16, border: "none",
                color: "#fff", fontSize: 16, fontWeight: 800,
                background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                boxShadow: `0 0 24px ${T.magenta}88`, cursor: "pointer",
              }}
            >
              Terminer la soirée ✓
            </button>
          )}
          {barathon.status === "active" && done < total && (
            <div style={{
              height: 54, borderRadius: 16,
              background: T.surface, backdropFilter: "blur(16px)",
              border: `1px solid ${T.border}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: 10,
            }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: T.magenta, boxShadow: `0 0 8px ${T.magenta}` }} />
              <span style={{ fontSize: 14, fontWeight: 700, color: T.text }}>Soirée en cours · {done}/{total}</span>
            </div>
          )}
          {barathon.status === "completed" && (
            <button
              onClick={async () => {
                const ok = await confirm({
                  title: "Relancer ce barathon ?",
                  message: "Les étapes seront réinitialisées et passent en non-cochées. Tu pourras le relancer en soirée.",
                  confirmLabel: "Relancer",
                  tone: "info",
                });
                if (!ok) return;
                // Décocher toutes les étapes puis repasser en brouillon
                Promise.all(
                  barathon.stops.filter((s) => s.done).map((s) => barathonsApi.checkStop(barathon.id, s.id, false))
                ).then(() => statusMutation.mutate("draft"));
              }}
              disabled={statusMutation.isPending}
              style={{
                width: "100%", height: 54, borderRadius: 16, border: "none",
                color: "#fff", fontSize: 16, fontWeight: 800, letterSpacing: -.2,
                background: `linear-gradient(135deg, ${T.cyan}, ${T.violet}, ${T.magenta})`,
                boxShadow: `0 0 24px ${T.violet}88`,
                cursor: "pointer", opacity: statusMutation.isPending ? .7 : 1,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              <Radio style={{ width: 18, height: 18 }} />
              {statusMutation.isPending ? "Relance…" : "Relancer ce barathon"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Picker d'étape (sheet plein écran pour ajouter une étape en mode édition) ─
function StopPicker({ excludeIds, onSelect, onClose }: {
  excludeIds: string[];
  onSelect: (place: Place) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (p) => setUserLocation([p.coords.longitude, p.coords.latitude]),
      () => { }
    );
  }, []);

  const { data: pinnedPlaces = [] } = useQuery({ queryKey: ["places"], queryFn: placesApi.list });
  const { data: nearbyPois = [], isLoading: loadingNearby } = useNearbyPois(userLocation);

  const createMutation = useMutation({
    mutationFn: (poi: NearbyPoi) => placesApi.create({
      name: poi.name,
      type: (poi.type as PlaceType) ?? "bar",
      lat: poi.lat,
      lng: poi.lng,
      address: poi.address,
    }),
    onSuccess: (place) => {
      queryClient.invalidateQueries({ queryKey: ["places"] });
      onSelect(place);
    },
  });

  const items: SelectableItem[] = [
    ...pinnedPlaces
      .filter((p) => !excludeIds.includes(p.id))
      .map((p): SelectableItem => ({ kind: "pinned", id: p.id, name: p.name, type: p.type, address: p.address })),
    ...nearbyPois
      .filter((poi) => !pinnedPlaces.some((p) => Math.abs(p.lat - poi.lat) < 0.0003 && Math.abs(p.lng - poi.lng) < 0.0003))
      .map((poi): SelectableItem => ({ kind: "nearby", id: poi.id, name: poi.name, type: poi.type, address: poi.address, poi })),
  ];

  const q = search.toLowerCase().trim();
  const filtered = q ? items.filter((it) => it.name.toLowerCase().includes(q)) : items;
  const pinnedSection = filtered.filter((it) => it.kind === "pinned");
  const nearbySection = filtered.filter((it) => it.kind === "nearby");

  function handleSelect(item: SelectableItem) {
    if (item.kind === "pinned") {
      const place = pinnedPlaces.find((p) => p.id === item.id);
      if (place) onSelect(place);
    } else {
      createMutation.mutate(item.poi);
    }
  }

  return (
    <div className="fixed inset-0 z-[60]" style={{ background: T.bgGrad }}>
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
        padding: "calc(env(safe-area-inset-top) + 14px) 20px 0",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <GlassBtn onClick={onClose}>
          <X style={{ width: 18, height: 18, color: T.text }} />
        </GlassBtn>
        <div style={{ fontSize: 13, fontWeight: 700, color: T.textDim, letterSpacing: 1 }}>AJOUTER UNE ÉTAPE</div>
        <div style={{ width: 40 }} />
      </div>

      <div style={{
        position: "absolute", inset: 0, overflowY: "auto",
        padding: "calc(env(safe-area-inset-top) + 68px) 20px calc(env(safe-area-inset-bottom) + 24px)",
      }}>
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          padding: "10px 14px", borderRadius: 14, marginBottom: 16,
          background: T.surface, backdropFilter: "blur(16px)",
          border: `1px solid ${T.border}`,
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" />
          </svg>
          <input
            autoFocus
            type="text" placeholder="Chercher un lieu…"
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontSize: 13, color: T.text }}
          />
        </div>

        {pinnedSection.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 10, color: T.textMute, letterSpacing: .8, fontWeight: 600, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <MapPin style={{ width: 10, height: 10 }} /> MES LIEUX
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {pinnedSection.map((item) => (
                <PickerItem key={item.id} item={item} onSelect={() => handleSelect(item)} loading={createMutation.isPending} />
              ))}
            </div>
          </div>
        )}

        {userLocation && (
          <div>
            <div style={{ fontSize: 10, color: T.textMute, letterSpacing: .8, fontWeight: 600, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              ✨ À PROXIMITÉ
              {loadingNearby && <span style={{ width: 10, height: 10, borderRadius: "50%", border: `1.5px solid ${T.violet}`, borderTopColor: "transparent", display: "inline-block", animation: "spin .8s linear infinite" }} />}
            </div>
            {nearbySection.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {nearbySection.slice(0, 20).map((item) => (
                  <PickerItem key={item.id} item={item} onSelect={() => handleSelect(item)} loading={createMutation.isPending} />
                ))}
              </div>
            ) : !loadingNearby ? (
              <p style={{ fontSize: 12, color: T.textMute, textAlign: "center", padding: "12px 0" }}>Aucun bar trouvé à proximité</p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function PickerItem({ item, onSelect, loading }: { item: SelectableItem; onSelect: () => void; loading?: boolean }) {
  const color = PLACE_TYPE_COLORS[item.type as PlaceType]?.hex ?? T.violet;
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={loading}
      style={{
        width: "100%", display: "flex", alignItems: "center", gap: 12,
        padding: "12px 14px", borderRadius: 16, textAlign: "left", cursor: "pointer",
        background: T.surface, backdropFilter: "blur(16px)",
        border: `1px solid ${T.border}`,
        opacity: loading ? 0.5 : 1,
        transition: "all .15s",
      }}
    >
      <div style={{
        width: 40, height: 40, borderRadius: 12, flexShrink: 0,
        background: `${color}28`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 18, fontWeight: 900, color,
        border: `1px solid ${color}44`,
      }}>
        {PLACE_TYPE_EMOJI[item.type] ?? "🍸"}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.name}</div>
        <div style={{ fontSize: 11, color: T.textDim, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {item.address ?? PLACE_TYPE_LABELS[item.type as PlaceType] ?? item.type}
        </div>
      </div>
      <Plus style={{ width: 20, height: 20, color: T.violet, flexShrink: 0 }} />
    </button>
  );
}

// ─── Création — plein écran Direction A ──────────────────────────────────────
function CreateBarathonSheet({ onClose }: { onClose: (created?: BarathonWithStops) => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (p) => setUserLocation([p.coords.longitude, p.coords.latitude]),
      () => { }
    );
  }, []);

  const { data: pinnedPlaces = [] } = useQuery({ queryKey: ["places"], queryFn: placesApi.list });
  const { data: nearbyPois = [], isLoading: loadingNearby } = useNearbyPois(userLocation);
  const { data: groups = [] } = useQuery({ queryKey: ["groups"], queryFn: groupsApi.list });

  const items: SelectableItem[] = [
    ...pinnedPlaces.map((p): SelectableItem => ({ kind: "pinned", id: p.id, name: p.name, type: p.type, address: p.address })),
    ...nearbyPois
      .filter((poi) => !pinnedPlaces.some((p) => Math.abs(p.lat - poi.lat) < 0.0003 && Math.abs(p.lng - poi.lng) < 0.0003))
      .map((poi): SelectableItem => ({ kind: "nearby", id: poi.id, name: poi.name, type: poi.type, address: poi.address, poi })),
  ];

  const createMutation = useMutation({
    mutationFn: async ({ name, stops }: { name: string; stops: SelectableItem[] }) => {
      const placeIds: string[] = [];
      for (const item of stops) {
        if (item.kind === "pinned") {
          placeIds.push(item.id);
        } else {
          const place = await placesApi.create({ name: item.name, type: (item.type as PlaceType) ?? "bar", lat: item.poi.lat, lng: item.poi.lng, address: item.address });
          placeIds.push(place.id);
        }
      }
      return barathonsApi.create({ name, stops: placeIds.map((id) => ({ placeId: id })), groupId: selectedGroupId ?? undefined });
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["barathons"] });
      queryClient.invalidateQueries({ queryKey: ["places"] });
      onClose(created);
    },
  });

  function toggle(id: string) {
    setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  }

  function handleSubmit() {
    if (!name.trim() || selectedIds.length === 0) return;
    const stops = selectedIds.map((id) => items.find((it) => it.id === id)!).filter(Boolean);
    createMutation.mutate({ name, stops });
  }

  const q = search.toLowerCase().trim();
  const filtered = q ? items.filter((it) => it.name.toLowerCase().includes(q)) : items;
  const pinnedSection = filtered.filter((it) => it.kind === "pinned");
  const nearbySection = filtered.filter((it) => it.kind === "nearby");

  return (
    <div className="fixed inset-0 z-50" style={{ background: T.bgGrad }}>
      {/* Header */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
        padding: "calc(env(safe-area-inset-top) + 14px) 20px 0",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <GlassBtn onClick={() => onClose()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.text} strokeWidth="2.5" strokeLinecap="round">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </GlassBtn>
        <button
          onClick={handleSubmit}
          disabled={!name.trim() || selectedIds.length === 0 || createMutation.isPending}
          style={{
            fontSize: 14, fontWeight: 700, color: T.cyan, background: "none", border: "none",
            textShadow: `0 0 8px ${T.cyan}88`, cursor: "pointer",
            opacity: (!name.trim() || selectedIds.length === 0) ? .4 : 1,
          }}
        >
          {createMutation.isPending ? "Création…" : "Enregistrer"}
        </button>
      </div>

      {/* Scrollable content */}
      <div style={{
        position: "absolute", inset: 0, overflowY: "auto",
        padding: "calc(env(safe-area-inset-top) + 72px) 20px calc(env(safe-area-inset-bottom) + 28px)",
      }}>
        {/* Titre */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 11, color: T.textMute, letterSpacing: 1.2, fontWeight: 700, marginBottom: 6 }}>NOUVEAU BARATHON</div>
          <input
            autoFocus
            type="text"
            placeholder="Vendredi Néon…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              background: "transparent", border: "none", outline: "none",
              fontSize: 32, fontWeight: 900, color: T.text, letterSpacing: -1,
              width: "100%", padding: 0,
            }}
            onFocus={(e) => (e.currentTarget.style.color = T.text)}
          />
          {!name && <div style={{ fontSize: 12, color: T.textMute, marginTop: 4 }}>Tape un nom pour ta soirée</div>}
        </div>

        {/* Sélection groupe */}
        {groups.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 11, color: T.textMute, letterSpacing: 1.2, fontWeight: 700, marginBottom: 10 }}>GROUPE (OPTIONNEL)</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {groups.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setSelectedGroupId(selectedGroupId === g.id ? null : g.id)}
                  style={{
                    padding: "6px 14px", borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: "pointer",
                    background: selectedGroupId === g.id ? `linear-gradient(135deg, ${T.violet}, ${T.magenta})` : "transparent",
                    border: `1px solid ${selectedGroupId === g.id ? T.violet : T.border}`,
                    color: selectedGroupId === g.id ? "#fff" : T.textDim,
                    boxShadow: selectedGroupId === g.id ? `0 0 12px ${T.violet}` : "none",
                  }}
                >
                  {g.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Étapes sélectionnées (mini timeline) */}
        {selectedIds.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 11, color: T.textMute, letterSpacing: 1.2, fontWeight: 700, marginBottom: 10 }}>
              ÉTAPES ({selectedIds.length})
            </div>
            {selectedIds.map((id, i) => {
              const item = items.find((it) => it.id === id);
              if (!item) return null;
              const color = PLACE_TYPE_COLORS[item.type as PlaceType]?.hex ?? T.violet;
              const nextColor = i < selectedIds.length - 1
                ? (PLACE_TYPE_COLORS[items.find((it) => it.id === selectedIds[i + 1])?.type as PlaceType]?.hex ?? T.magenta)
                : color;

              return (
                <div key={id} style={{ position: "relative", paddingLeft: 44 }}>
                  {i < selectedIds.length - 1 && (
                    <div style={{
                      position: "absolute", left: 15, top: 42, height: 24, width: 2,
                      background: `linear-gradient(180deg, ${color}, ${nextColor})`,
                      boxShadow: `0 0 6px ${color}88`,
                    }} />
                  )}
                  <div style={{
                    position: "absolute", left: 0, top: 10,
                    width: 32, height: 32, borderRadius: "50%",
                    background: `linear-gradient(135deg, ${color}, ${color}aa)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 13, fontWeight: 900, color: "#fff",
                    boxShadow: `0 0 10px ${color}cc`,
                    border: "2px solid rgba(255,255,255,.2)",
                  }}>
                    {i + 1}
                  </div>
                  <div style={{
                    marginTop: 8, marginBottom: 4, padding: "12px 14px", borderRadius: 16,
                    background: T.surface, backdropFilter: "blur(16px)",
                    border: `1px solid ${T.border}`,
                    display: "flex", alignItems: "center", gap: 12,
                  }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                      background: `linear-gradient(135deg, ${color}, ${color}aa)`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 16, fontWeight: 900, color: "#fff",
                    }}>
                      {item.name[0]?.toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: T.text }}>{item.name}</div>
                      <div style={{ fontSize: 11, color: T.textDim }}>{item.address ?? PLACE_TYPE_LABELS[item.type as PlaceType] ?? item.type}</div>
                    </div>
                    <button onClick={() => toggle(id)} style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}>
                      <X style={{ width: 16, height: 16, color: T.textMute }} />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Bouton ajouter une étape */}
            <button
              style={{
                width: "100%", marginTop: 14, height: 52, borderRadius: 16,
                background: "transparent", border: `1.5px dashed ${T.violet}88`,
                color: T.violet, fontSize: 14, fontWeight: 700,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                textShadow: `0 0 8px ${T.violet}88`, cursor: "pointer",
              }}
              onClick={() => { }}
            >
              + Ajouter une étape
            </button>
          </div>
        )}

        {/* Recherche + liste lieux */}
        <div>
          <div style={{ fontSize: 11, color: T.textMute, letterSpacing: 1.2, fontWeight: 700, marginBottom: 10 }}>
            {selectedIds.length === 0 ? "CHOISIR DES ÉTAPES" : "AJOUTER D'AUTRES ÉTAPES"}
          </div>

          {/* Search */}
          <div style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "10px 14px", borderRadius: 14, marginBottom: 14,
            background: T.surface, backdropFilter: "blur(16px)",
            border: `1px solid ${T.border}`,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" />
            </svg>
            <input
              type="text" placeholder="Chercher un bar, une boîte…"
              value={search} onChange={(e) => setSearch(e.target.value)}
              style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontSize: 13, color: T.text }}
            />
          </div>

          {pinnedSection.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 10, color: T.textMute, letterSpacing: .8, fontWeight: 600, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                <MapPin style={{ width: 10, height: 10 }} /> MES LIEUX
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {pinnedSection.map((item) => <PlaceItem key={item.id} item={item} selectedIds={selectedIds} onToggle={toggle} />)}
              </div>
            </div>
          )}

          {userLocation && (
            <div>
              <div style={{ fontSize: 10, color: T.textMute, letterSpacing: .8, fontWeight: 600, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                ✨ À PROXIMITÉ
                {loadingNearby && <span style={{ width: 10, height: 10, borderRadius: "50%", border: `1.5px solid ${T.violet}`, borderTopColor: "transparent", display: "inline-block", animation: "spin .8s linear infinite" }} />}
              </div>
              {nearbySection.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {nearbySection.slice(0, 20).map((item) => <PlaceItem key={item.id} item={item} selectedIds={selectedIds} onToggle={toggle} />)}
                </div>
              ) : !loadingNearby ? (
                <p style={{ fontSize: 12, color: T.textMute, textAlign: "center", padding: "12px 0" }}>Aucun bar trouvé à proximité</p>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* CTA bas */}
      {selectedIds.length > 0 && name.trim() && (
        <div style={{
          position: "fixed", bottom: 0, left: 0, right: 0,
          padding: `12px 20px calc(max(20px, env(safe-area-inset-bottom)) + 8px)`,
          background: `linear-gradient(180deg, transparent, ${T.bg} 40%)`,
          zIndex: 20,
        }}>
          <button
            onClick={handleSubmit}
            disabled={createMutation.isPending}
            style={{
              width: "100%", height: 54, borderRadius: 16, border: "none",
              color: "#fff", fontSize: 16, fontWeight: 800, letterSpacing: -.2,
              background: `linear-gradient(135deg, ${T.violet}, ${T.magenta} 50%, ${T.cyan})`,
              boxShadow: `0 0 24px ${T.magenta}88`,
              cursor: "pointer", opacity: createMutation.isPending ? .7 : 1,
            }}
          >
            {createMutation.isPending ? "Création…" : `Créer le barathon · ${selectedIds.length} étapes`}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Item lieu sélectionnable ─────────────────────────────────────────────────
function PlaceItem({ item, selectedIds, onToggle }: { item: SelectableItem; selectedIds: string[]; onToggle: (id: string) => void }) {
  const color = PLACE_TYPE_COLORS[item.type as PlaceType]?.hex ?? T.violet;
  const isSelected = selectedIds.includes(item.id);
  const order = selectedIds.indexOf(item.id);

  return (
    <button
      type="button"
      onClick={() => onToggle(item.id)}
      style={{
        width: "100%", display: "flex", alignItems: "center", gap: 12,
        padding: "12px 14px", borderRadius: 16, textAlign: "left", cursor: "pointer",
        background: isSelected ? `${color}18` : T.surface,
        backdropFilter: "blur(16px)",
        border: `1px solid ${isSelected ? color + "66" : T.border}`,
        boxShadow: isSelected ? `0 0 16px ${color}22` : "none",
        transition: "all .15s",
      }}
    >
      <div style={{
        width: 40, height: 40, borderRadius: 12, flexShrink: 0,
        background: isSelected ? `linear-gradient(135deg, ${color}, ${color}aa)` : `${color}28`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: isSelected ? 15 : 18, fontWeight: 900, color: isSelected ? "#fff" : color,
        boxShadow: isSelected ? `0 0 12px ${color}66` : "none",
        border: isSelected ? "none" : `1px solid ${color}44`,
      }}>
        {isSelected ? order + 1 : (PLACE_TYPE_EMOJI[item.type] ?? "🍸")}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.name}</div>
        <div style={{ fontSize: 11, color: T.textDim, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {item.address ?? PLACE_TYPE_LABELS[item.type as PlaceType] ?? item.type}
        </div>
      </div>
      {isSelected
        ? <CheckCircle2 style={{ width: 20, height: 20, color: color, flexShrink: 0 }} />
        : <Circle style={{ width: 20, height: 20, color: "rgba(255,255,255,.2)", flexShrink: 0 }} />
      }
    </button>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────
const STATUS_STYLE = {
  draft: { label: "Draft", color: T.textMute },
  active: { label: "En cours", color: T.magenta },
  completed: { label: "Terminé", color: "#4ade80" },
};

export default function BarathonPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedBarathon, setSelectedBarathon] = useState<BarathonWithStops | null>(null);

  const { data: barathons = [], isLoading } = useQuery({ queryKey: ["barathons"], queryFn: barathonsApi.list });

  return (
    <div className="h-dvh flex flex-col" style={{ paddingBottom: "max(96px, env(safe-area-inset-bottom))" }}>
      <Navbar />

      <div className="flex-1 overflow-y-auto" style={{ paddingTop: 72, paddingLeft: 20, paddingRight: 20 }}>
        {/* En-tête */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 900, color: T.text, letterSpacing: -1, margin: 0 }}>Barathons</h1>
            <p style={{ fontSize: 13, color: T.textDim, marginTop: 2 }}>Tes circuits de soirée</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            style={{
              width: 44, height: 44, borderRadius: 14, flexShrink: 0,
              background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: `0 0 16px ${T.magenta}66`, cursor: "pointer", border: "none",
            }}
          >
            <Plus style={{ width: 20, height: 20, color: "#fff" }} />
          </button>
        </div>

        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "64px 0" }}>
            <div style={{ width: 24, height: 24, borderRadius: "50%", border: `2px solid ${T.violet}`, borderTopColor: "transparent", animation: "spin .8s linear infinite" }} />
          </div>
        ) : barathons.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "64px 0", gap: 16, textAlign: "center" }}>
            <div style={{ width: 64, height: 64, borderRadius: 18, background: `${T.violet}18`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Route style={{ width: 32, height: 32, color: `${T.violet}99` }} />
            </div>
            <p style={{ color: T.textDim, fontSize: 14, margin: 0 }}>Aucun barathon pour l'instant.</p>
            <button onClick={() => setShowCreate(true)} className="btn-primary" style={{ fontSize: 14, padding: "10px 20px" }}>
              Créer mon premier barathon
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {barathons.map((b) => {
              const done = b.stops.filter((s) => s.done).length;
              const total = b.stops.length;
              const st = STATUS_STYLE[b.status];

              return (
                <button
                  key={b.id}
                  onClick={() => setSelectedBarathon(b)}
                  style={{
                    width: "100%", textAlign: "left", cursor: "pointer",
                    padding: 16, borderRadius: 18,
                    background: T.surface, backdropFilter: "blur(20px)",
                    border: `1px solid ${T.border}`,
                    transition: "all .15s",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 11, color: st.color, fontWeight: 700, marginBottom: 4, textTransform: "uppercase", letterSpacing: .5 }}>
                        {st.label}
                      </div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {b.name}
                      </div>
                      <div style={{ fontSize: 12, color: T.textDim, marginTop: 2 }}>
                        {new Date(b.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · {total} étape{total > 1 ? "s" : ""}
                      </div>
                    </div>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2" strokeLinecap="round">
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </div>

                  {/* Mini stops */}
                  <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
                    {b.stops.map((s) => {
                      const color = PLACE_TYPE_COLORS[s.place.type]?.hex ?? T.violet;
                      return (
                        <div key={s.id} style={{
                          width: 28, height: 28, borderRadius: "50%",
                          background: `linear-gradient(135deg, ${color}, ${color}aa)`,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 11, fontWeight: 900, color: "#fff",
                          opacity: s.done ? .35 : 1,
                          boxShadow: s.done ? "none" : `0 0 8px ${color}66`,
                        }}>
                          {s.place.name[0]?.toUpperCase()}
                        </div>
                      );
                    })}
                  </div>

                  {b.status !== "draft" && (
                    <div style={{ marginTop: 12, height: 3, borderRadius: 99, background: "rgba(255,255,255,.08)", overflow: "hidden" }}>
                      <div style={{
                        height: "100%", borderRadius: 99,
                        width: `${total > 0 ? (done / total) * 100 : 0}%`,
                        background: `linear-gradient(90deg, ${T.violet}, ${T.magenta})`,
                        transition: "width .5s",
                      }} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {showCreate && (
        <CreateBarathonSheet onClose={(created) => { setShowCreate(false); if (created) setSelectedBarathon(created); }} />
      )}
      {selectedBarathon && (
        <BarathonDetail barathon={selectedBarathon} onClose={() => setSelectedBarathon(null)} />
      )}
    </div>
  );
}

// ─── Bloc participants + bouton inviter (+ carte live si actif) ──────────────

function ParticipantsBlock({ barathonId, status, createdById }: { barathonId: string; status: "draft" | "active" | "completed"; createdById: string }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [showInvite, setShowInvite] = useState(false);
  const [openProfile, setOpenProfile] = useState<string | null>(null);

  const { data: participants = [] } = useQuery({
    queryKey: ["barathon-participants", barathonId],
    queryFn: () => barathonParticipantsApi.list(barathonId),
  });
  const { data: friends = [] } = useQuery({ queryKey: ["friends"], queryFn: friendsApi.list });

  const addMutation = useMutation({
    mutationFn: (userId: string) => barathonParticipantsApi.add(barathonId, userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["barathon-participants", barathonId] }),
  });
  const removeMutation = useMutation({
    mutationFn: (userId: string) => barathonParticipantsApi.remove(barathonId, userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["barathon-participants", barathonId] }),
  });

  const invitable = friends.filter((f) => !participants.some((p) => p.id === f.friend.id));

  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: T.textMute, letterSpacing: .8, fontWeight: 700 }}>
          <Users style={{ width: 11, height: 11 }} /> PARTICIPANTS · {participants.length}
        </div>
        {status !== "completed" && (
          <button
            onClick={() => setShowInvite((p) => !p)}
            style={{
              padding: "4px 10px", borderRadius: 10, fontSize: 11, fontWeight: 700,
              color: T.cyan, background: "transparent",
              border: `1px solid ${T.cyan}55`, cursor: "pointer",
              textShadow: `0 0 6px ${T.cyan}55`,
              display: "flex", alignItems: "center", gap: 4,
            }}
          >
            <UserPlus style={{ width: 12, height: 12 }} /> {showInvite ? "Fermer" : "Inviter"}
          </button>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        {participants.map((p) => (
          <ParticipantChip
            key={p.id}
            p={p}
            isMe={false}
            canRemove={status !== "completed" && !p.isCreator}
            onRemove={async () => {
              const ok = await confirm({
                title: `Retirer ${p.name} ?`,
                message: "Cette personne ne sera plus invitée à ce barathon.",
                confirmLabel: "Retirer",
                tone: "danger",
              });
              if (ok) removeMutation.mutate(p.id);
            }}
            onOpen={() => setOpenProfile(p.id)}
          />
        ))}
      </div>

      {openProfile && <FriendProfileSheet userId={openProfile} onClose={() => setOpenProfile(null)} />}

      {showInvite && (
        <div style={{
          marginTop: 12, padding: 12, borderRadius: 14,
          background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
        }}>
          {invitable.length === 0 ? (
            <div style={{ fontSize: 12, color: T.textMute, textAlign: "center" }}>
              {friends.length === 0
                ? "Ajoute des amis depuis ton profil pour les inviter."
                : "Tous tes amis sont déjà dans ce barathon."}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {invitable.map((f) => (
                <button
                  key={f.id}
                  onClick={() => addMutation.mutate(f.friend.id)}
                  disabled={addMutation.isPending}
                  style={{
                    display: "flex", alignItems: "center", gap: 10, padding: "8px 10px",
                    borderRadius: 12, border: `1px solid ${T.border}`, background: "transparent",
                    cursor: "pointer", textAlign: "left",
                  }}
                >
                  <div style={{
                    width: 30, height: 30, borderRadius: "50%", flexShrink: 0, overflow: "hidden",
                    background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 12, fontWeight: 800, color: "#fff",
                  }}>
                    {f.friend.image
                      ? <img src={f.friend.image} alt={f.friend.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : f.friend.name[0]?.toUpperCase()
                    }
                  </div>
                  <span style={{ flex: 1, fontSize: 13, color: T.text }}>{f.friend.name}</span>
                  <UserPlus style={{ width: 14, height: 14, color: T.cyan }} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {status === "active" && (
        <LiveMap barathonId={barathonId} createdById={createdById} participants={participants} />
      )}
    </div>
  );
}

function ParticipantChip({ p, canRemove, onRemove, onOpen }: { p: BarathonParticipantApi; isMe: boolean; canRemove: boolean; onRemove: () => void; onOpen: () => void }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 8, padding: "4px 10px 4px 4px",
      borderRadius: 99, background: T.surface, border: `1px solid ${T.border}`,
    }}>
      <button
        onClick={onOpen}
        style={{
          display: "flex", alignItems: "center", gap: 8,
          background: "none", border: "none", cursor: "pointer", padding: 0,
        }}
      >
        <div style={{
          width: 26, height: 26, borderRadius: "50%", flexShrink: 0, overflow: "hidden",
          background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 11, fontWeight: 800, color: "#fff",
        }}>
          {p.image
            ? <img src={p.image} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            : p.name[0]?.toUpperCase()
          }
        </div>
        <span style={{ fontSize: 12, color: T.text, fontWeight: 600 }}>{p.name}</span>
        {p.isCreator && <span style={{ fontSize: 9, color: T.cyan, fontWeight: 800, letterSpacing: .5 }}>HOST</span>}
      </button>
      {canRemove && (
        <button
          onClick={onRemove}
          style={{ padding: 2, background: "none", border: "none", cursor: "pointer", color: T.textMute }}
          aria-label="Retirer"
        >
          <X style={{ width: 12, height: 12 }} />
        </button>
      )}
    </div>
  );
}

// ─── Carte live des positions amies (barathon actif) ─────────────────────────

function LiveMap({ barathonId, createdById, participants }: { barathonId: string; createdById: string; participants: BarathonParticipantApi[] }) {
  const { theme } = useTheme();
  const [myPos, setMyPos] = useState<[number, number] | null>(null);
  const [permission, setPermission] = useState<"unknown" | "ok" | "denied">("unknown");
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!sharing) return;
    const id = navigator.geolocation.watchPosition(
      (p) => { setMyPos([p.coords.longitude, p.coords.latitude]); setPermission("ok"); },
      (err) => { if (err.code === err.PERMISSION_DENIED) setPermission("denied"); },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [sharing]);

  const { peers, connected, error } = useLiveBarathon({
    barathonId,
    enabled: sharing,
    myPosition: myPos,
  });

  const containerRef = useMemoRef<HTMLDivElement>();
  const mapRef = useMemoRef<mapboxgl.Map>();
  const markersRef = useMemoRef<Map<string, mapboxgl.Marker>>(new Map() as any);

  // Init map
  useEffect(() => {
    if (!sharing) return;
    if (!containerRef.current || mapRef.current) return;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: theme === "light" ? "mapbox://styles/mapbox/light-v11" : "mapbox://styles/mapbox/dark-v11",
      center: myPos ?? [2.3488, 48.8534],
      zoom: 8,
      attributionControl: false,
      interactive: true,
    });
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; markersRef.current?.clear(); };
  }, [sharing, theme]);

  // Sync markers (moi + peers)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = markersRef.current!;

    const allPositions: { id: string; lng: number; lat: number; name: string; image: string | null; isMe: boolean }[] = [];
    if (myPos) {
      const meParticipant = participants.find((p) => p.id === createdById) ?? { id: "me", name: "Moi", image: null };
      allPositions.push({ id: "me", lng: myPos[0], lat: myPos[1], name: meParticipant.name, image: meParticipant.image, isMe: true });
    }
    for (const [uid, p] of Object.entries(peers)) {
      allPositions.push({ id: uid, lng: p.lng, lat: p.lat, name: p.user.name, image: p.user.image, isMe: false });
    }

    const currentIds = new Set(allPositions.map((p) => p.id));
    markers.forEach((m, id) => { if (!currentIds.has(id)) { m.remove(); markers.delete(id); } });

    for (const pos of allPositions) {
      const existing = markers.get(pos.id);
      if (existing) {
        existing.setLngLat([pos.lng, pos.lat]);
        continue;
      }
      const el = document.createElement("div");
      el.style.cssText = `
        width:36px;height:36px;border-radius:50%;
        background:linear-gradient(135deg, ${pos.isMe ? T.cyan : T.violet}, ${pos.isMe ? T.magenta : T.magenta});
        border:2.5px solid #fff;
        box-shadow:0 0 14px ${pos.isMe ? T.cyan : T.violet}cc;
        display:flex;align-items:center;justify-content:center;
        color:#fff;font-weight:800;font-size:13px;overflow:hidden;
      `;
      if (pos.image) {
        const img = document.createElement("img");
        img.src = pos.image;
        img.style.cssText = "width:100%;height:100%;object-fit:cover;";
        el.appendChild(img);
      } else {
        el.textContent = pos.name[0]?.toUpperCase() ?? "?";
      }
      const marker = new mapboxgl.Marker({ element: el, anchor: "center" })
        .setLngLat([pos.lng, pos.lat])
        .addTo(map);
      markers.set(pos.id, marker);
    }

    // Recenter on me if first position
    if (myPos && allPositions.length === 1) {
      map.flyTo({ center: [myPos[0], myPos[1]], duration: 0 });
    }
  }, [myPos, peers, participants, createdById]);

  return (
    <div style={{
      marginTop: 12, padding: 14, borderRadius: 16,
      background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Radio style={{ width: 14, height: 14, color: connected ? T.cyan : T.textMute }} />
          <span style={{ fontSize: 12, fontWeight: 700, color: T.text }}>
            Position live
            {sharing && <span style={{ marginLeft: 8, fontSize: 10, color: connected ? T.cyan : T.textMute, textShadow: connected ? `0 0 6px ${T.cyan}` : "none" }}>
              {connected ? "● CONNECTÉ" : "○ connexion…"}
            </span>}
          </span>
        </div>
        <button
          onClick={() => setSharing((p) => !p)}
          style={{
            padding: "5px 12px", borderRadius: 99, fontSize: 11, fontWeight: 700, cursor: "pointer",
            border: "none",
            background: sharing
              ? `linear-gradient(135deg, ${T.magenta}, ${T.violet})`
              : `linear-gradient(135deg, ${T.cyan}, ${T.violet})`,
            color: "#fff",
            boxShadow: `0 0 12px ${sharing ? T.magenta : T.cyan}66`,
          }}
        >
          {sharing ? "Stop" : "Partager"}
        </button>
      </div>

      {permission === "denied" && (
        <div style={{ fontSize: 11, color: "#f87171", marginBottom: 8 }}>Géolocalisation refusée. Active-la dans les réglages du navigateur.</div>
      )}
      {error && (
        <div style={{ fontSize: 11, color: "#f87171", marginBottom: 8 }}>{error}</div>
      )}

      {sharing ? (
        <>
          <div ref={containerRef} style={{ width: "100%", height: 220, borderRadius: 12, overflow: "hidden", border: `1px solid ${T.border}` }} />
          <div style={{ marginTop: 8, fontSize: 11, color: T.textDim, display: "flex", justifyContent: "space-between" }}>
            <span>{Object.keys(peers).length} ami{Object.keys(peers).length > 1 ? "s" : ""} visible{Object.keys(peers).length > 1 ? "s" : ""}</span>
            <span>Position envoyée toutes les 8 s</span>
          </div>
        </>
      ) : (
        <div style={{ fontSize: 11, color: T.textMute }}>
          Active le partage pour voir où sont tes amis et leur montrer où tu es.
        </div>
      )}
    </div>
  );
}

// Petit helper pour stabiliser un useRef typé sans changer son objet entre re-renders
function useMemoRef<T>(initial?: T) {
  return useMemo(() => ({ current: initial ?? null as T | null }), []);
}

// ─── Sheet pour choisir/changer le groupe assigné à un barathon ──────────────
function GroupPickerSheet({
  currentGroupId,
  groups,
  onSelect,
  onClose,
}: {
  currentGroupId: string | null;
  groups: { id: string; name: string; membersCount: number }[];
  onSelect: (id: string | null) => void;
  onClose: () => void;
}) {
  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)", display: "flex", alignItems: "flex-end" }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%", maxWidth: 480, margin: "0 auto",
          borderRadius: "24px 24px 0 0", overflow: "hidden",
          background: T.bg, maxHeight: "75dvh",
          border: `1px solid ${T.border}`, borderBottom: "none",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${T.border}` }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,.15)", margin: "0 auto 14px" }} />
          <div style={{ fontSize: 18, fontWeight: 800, color: T.text }}>Assigner à un groupe</div>
          <div style={{ fontSize: 12, color: T.textMute, marginTop: 2 }}>
            Les membres pourront voir ce barathon depuis la page du groupe.
          </div>
        </div>

        <div style={{ padding: 16, maxHeight: "55dvh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {/* Option "Aucun" */}
          <button
            onClick={() => onSelect(null)}
            style={{
              display: "flex", alignItems: "center", gap: 12, padding: 14, borderRadius: 14,
              background: currentGroupId === null ? `${T.violet}18` : T.surface,
              border: `1px solid ${currentGroupId === null ? T.violet + "66" : T.border}`,
              cursor: "pointer", textAlign: "left",
              boxShadow: currentGroupId === null ? `0 0 14px ${T.violet}22` : "none",
            }}
          >
            <div style={{
              width: 38, height: 38, borderRadius: 12, flexShrink: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
              background: "rgba(255,255,255,.05)", border: `1px solid ${T.border}`,
              color: T.textMute, fontSize: 18,
            }}>—</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: T.text }}>Aucun groupe</div>
              <div style={{ fontSize: 11, color: T.textMute, marginTop: 2 }}>Barathon privé, visible seulement par toi.</div>
            </div>
            {currentGroupId === null && <CheckCircle2 style={{ width: 18, height: 18, color: T.violet, flexShrink: 0 }} />}
          </button>

          {groups.length === 0 ? (
            <div style={{ fontSize: 12, color: T.textMute, textAlign: "center", padding: 12 }}>
              Tu n'as encore aucun groupe. Crée-en un depuis l'onglet Groupe.
            </div>
          ) : (
            groups.map((g) => {
              const selected = g.id === currentGroupId;
              return (
                <button
                  key={g.id}
                  onClick={() => onSelect(g.id)}
                  style={{
                    display: "flex", alignItems: "center", gap: 12, padding: 14, borderRadius: 14,
                    background: selected ? `${T.cyan}15` : T.surface,
                    border: `1px solid ${selected ? T.cyan + "66" : T.border}`,
                    cursor: "pointer", textAlign: "left",
                    boxShadow: selected ? `0 0 14px ${T.cyan}33` : "none",
                  }}
                >
                  <div style={{
                    width: 38, height: 38, borderRadius: 12, flexShrink: 0,
                    background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "#fff", fontSize: 15, fontWeight: 800,
                  }}>
                    {g.name[0]?.toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name}</div>
                    <div style={{ fontSize: 11, color: T.textMute, marginTop: 2 }}>
                      {g.membersCount} membre{g.membersCount > 1 ? "s" : ""}
                    </div>
                  </div>
                  {selected && <CheckCircle2 style={{ width: 18, height: 18, color: T.cyan, flexShrink: 0 }} />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
