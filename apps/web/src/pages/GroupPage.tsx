import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Crown, UserPlus, Route } from "lucide-react";
import { groupsApi, friendsApi, type GroupWithMembers, type BarathonWithStops } from "@/lib/api";
import { PLACE_TYPE_COLORS } from "@/lib/utils";
import { useSession } from "@/lib/auth-client";
import Navbar from "@/components/layout/Navbar";
import FriendProfileSheet from "@/components/profile/FriendProfileSheet";
import type { PlaceType } from "@nightmap/types";
import { T } from "@/lib/theme";

// ─── Détail d'un groupe ───────────────────────────────────────────────────────

function GroupDetail({ group: initial, onClose }: { group: GroupWithMembers; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [group] = useState<GroupWithMembers>(initial);
  const [copied, setCopied] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [openProfile, setOpenProfile] = useState<string | null>(null);

  const isAdmin = group.role === "admin";

  const { data: groupPlaces = [] } = useQuery({
    queryKey: ["group-places", group.id],
    queryFn: () => groupsApi.places(group.id),
  });

  const { data: friends = [] } = useQuery({ queryKey: ["friends"], queryFn: friendsApi.list });
  const { data: groupBarathons = [] } = useQuery({
    queryKey: ["group-barathons", group.id],
    queryFn: () => groupsApi.barathons(group.id),
  });

  const inviteMutation = useMutation({
    mutationFn: (userId: string) => groupsApi.invite(group.id, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["groups"] });
    },
  });

  const memberUserIds = new Set(group.members.map((m) => m.userId));
  const invitableFriends = friends.filter((f) => !memberUserIds.has(f.friend.id));

  function copyCode() {
    navigator.clipboard.writeText(group.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const leaveMutation = useMutation({
    mutationFn: () => groupsApi.leave(group.id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["groups"] }); onClose(); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => groupsApi.delete(group.id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["groups"] }); onClose(); },
  });

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)", display: "flex", alignItems: "flex-end" }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%", maxWidth: 480, margin: "0 auto",
          borderRadius: "24px 24px 0 0", overflow: "hidden",
          background: T.bg, maxHeight: "88dvh", display: "flex", flexDirection: "column",
          border: `1px solid ${T.border}`, borderBottom: "none",
          boxShadow: `0 -8px 48px rgba(168,85,247,.2)`,
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          padding: "16px 20px 20px",
          background: `linear-gradient(160deg, rgba(168,85,247,.18) 0%, transparent 100%)`,
          borderBottom: `1px solid ${T.border}`,
          flexShrink: 0,
        }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,.15)", margin: "0 auto 16px" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 52, height: 52, borderRadius: 14, flexShrink: 0,
              background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 22, fontWeight: 800, color: "#fff",
              boxShadow: `0 0 20px ${T.violet}66`,
            }}>
              {group.name[0]?.toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10, color: T.magenta, textTransform: "uppercase", letterSpacing: "0.1em", opacity: 0.8, marginBottom: 2 }}>Groupe</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: T.text, lineHeight: 1.1 }}>{group.name}</div>
              <div style={{ fontSize: 11, color: T.textMute, marginTop: 2 }}>
                {group.members.length} membre{group.members.length > 1 ? "s" : ""}
                {group._count.barathons > 0 && ` · ${group._count.barathons} barathon${group._count.barathons > 1 ? "s" : ""}`}
              </div>
            </div>
            <button onClick={onClose} style={{
              width: 32, height: 32, borderRadius: "50%", border: `1px solid ${T.border}`,
              background: "rgba(255,255,255,.05)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
            }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2.5" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 20 }}>
          {/* Code d'invitation */}
          <div>
            <div style={{ fontSize: 10, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Code d'invitation</div>
            <button onClick={copyCode} style={{
              width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
              background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
              borderRadius: 14, padding: "12px 16px", cursor: "pointer",
              boxShadow: copied ? `0 0 16px ${T.cyan}44` : "none",
              transition: "box-shadow .2s",
            }}>
              <span style={{ fontFamily: "monospace", fontSize: 14, color: T.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {group.inviteCode}
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: copied ? T.cyan : T.violet, flexShrink: 0, letterSpacing: 0.3 }}>
                {copied ? "✓ COPIÉ" : "COPIER"}
              </span>
            </button>
            <div style={{ fontSize: 11, color: T.textMute, marginTop: 6, paddingLeft: 4 }}>
              Partage ce code à tes amis pour rejoindre le groupe.
            </div>
          </div>

          {/* Membres */}
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{ fontSize: 10, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.08em" }}>Membres</div>
              <button
                onClick={() => setShowInvite((p) => !p)}
                style={{
                  padding: "4px 10px", borderRadius: 10, fontSize: 11, fontWeight: 700,
                  color: T.cyan, background: "transparent",
                  border: `1px solid ${T.cyan}55`, cursor: "pointer",
                  display: "flex", alignItems: "center", gap: 4,
                }}
              >
                <UserPlus style={{ width: 12, height: 12 }} /> {showInvite ? "Fermer" : "Inviter un ami"}
              </button>
            </div>

            {showInvite && (
              <div style={{
                padding: 10, borderRadius: 12, marginBottom: 8,
                background: T.surface, border: `1px solid ${T.border}`,
              }}>
                {invitableFriends.length === 0 ? (
                  <div style={{ fontSize: 12, color: T.textMute, textAlign: "center", padding: 8 }}>
                    {friends.length === 0
                      ? "Ajoute d'abord des amis depuis ton profil."
                      : "Tous tes amis sont déjà membres."}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {invitableFriends.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => inviteMutation.mutate(f.friend.id)}
                        disabled={inviteMutation.isPending}
                        style={{
                          display: "flex", alignItems: "center", gap: 10, padding: 8,
                          borderRadius: 10, border: `1px solid ${T.border}`, background: "transparent",
                          cursor: "pointer", textAlign: "left",
                        }}
                      >
                        <div style={{
                          width: 28, height: 28, borderRadius: "50%", flexShrink: 0, overflow: "hidden",
                          background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 11, fontWeight: 800, color: "#fff",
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

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {group.members.map((m) => {
                const isMe = m.userId === session?.user?.id;
                return (
                  <button
                    key={m.userId}
                    onClick={() => !isMe && setOpenProfile(m.userId)}
                    disabled={isMe}
                    style={{
                      display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 14,
                      background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
                      cursor: isMe ? "default" : "pointer", textAlign: "left", width: "100%",
                    }}
                  >
                    {m.user.image ? (
                      <img src={m.user.image} alt={m.user.name} style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
                    ) : (
                      <div style={{
                        width: 36, height: 36, borderRadius: "50%", flexShrink: 0,
                        background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 14, fontWeight: 800, color: "#fff",
                      }}>
                        {m.user.name[0]?.toUpperCase()}
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {m.user.name}{isMe && <span style={{ color: T.textMute }}> (moi)</span>}
                      </div>
                      <div style={{ fontSize: 11, color: T.textMute, marginTop: 1 }}>
                        {new Date(m.joinedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                      </div>
                    </div>
                    {m.role === "admin" && (
                      <Crown style={{ width: 16, height: 16, color: "#facc15", flexShrink: 0 }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Barathons du groupe */}
          <BarathonsBlock groupId={group.id} barathons={groupBarathons} />


          {/* Lieux explorés ensemble */}
          {groupPlaces.length > 0 && (
            <div>
              <div style={{ fontSize: 10, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Lieux explorés ensemble</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {groupPlaces.map((place) => {
                  const color = PLACE_TYPE_COLORS[place.type as PlaceType] ?? PLACE_TYPE_COLORS.other;
                  const letter = (place.name[0] ?? "?").toUpperCase();
                  return (
                    <div key={place.id} style={{
                      display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 14,
                      background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
                    }}>
                      <div style={{
                        width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                        background: `linear-gradient(135deg, ${color.hex}66, ${color.hex}33)`,
                        border: `1px solid ${color.hex}44`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 16, fontWeight: 800, color: color.hex,
                      }}>
                        {letter}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{place.name}</div>
                        <div style={{ fontSize: 11, color: T.textMute, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{place.address ?? place.type}</div>
                      </div>
                      <div style={{ display: "flex", flexShrink: 0 }}>
                        {(place.visits as any[]).slice(0, 3).map((v: any, i: number) => (
                          <div key={i} style={{
                            width: 22, height: 22, borderRadius: "50%",
                            border: `2px solid ${T.bg}`,
                            background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                            display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: 9, fontWeight: 800, color: "#fff", overflow: "hidden",
                            marginLeft: i > 0 ? -8 : 0, zIndex: 3 - i, position: "relative",
                          }}>
                            {v.user?.image ? <img src={v.user.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : v.user?.name?.[0]?.toUpperCase()}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div style={{ padding: "12px 20px", flexShrink: 0, borderTop: `1px solid ${T.border}` }}>
          {isAdmin ? (
            <button
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              style={{
                width: "100%", padding: "14px", borderRadius: 14, fontSize: 14, fontWeight: 600,
                color: "#f87171", border: "1px solid rgba(248,113,113,.25)",
                background: "rgba(248,113,113,.08)", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                opacity: deleteMutation.isPending ? 0.5 : 1,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
              </svg>
              Supprimer le groupe
            </button>
          ) : (
            <button
              onClick={() => leaveMutation.mutate()}
              disabled={leaveMutation.isPending}
              style={{
                width: "100%", padding: "14px", borderRadius: 14, fontSize: 14, fontWeight: 600,
                color: T.textDim, border: `1px solid ${T.border}`,
                background: T.surface, cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                opacity: leaveMutation.isPending ? 0.5 : 1,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
              Quitter le groupe
            </button>
          )}
        </div>
      </div>

      {openProfile && <FriendProfileSheet userId={openProfile} onClose={() => setOpenProfile(null)} />}
      {showAssign && (
        <AssignBarathonSheet
          groupId={group.id}
          onClose={() => setShowAssign(false)}
        />
      )}
    </div>
  );
}

// ─── Bloc Barathons d'un groupe ──────────────────────────────────────────────

function BarathonsBlock({ groupId, barathons }: { groupId: string; barathons: BarathonWithStops[] }) {
  const [assign, setAssign] = useState(false);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <div style={{ fontSize: 10, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.08em", display: "flex", alignItems: "center", gap: 6 }}>
          <Route style={{ width: 11, height: 11 }} /> Barathons du groupe · {barathons.length}
        </div>
        <button
          onClick={() => setAssign(true)}
          style={{
            padding: "4px 10px", borderRadius: 10, fontSize: 11, fontWeight: 700,
            color: T.violet, background: "transparent",
            border: `1px solid ${T.violet}55`, cursor: "pointer",
          }}
        >+ Assigner</button>
      </div>

      {barathons.length === 0 ? (
        <div style={{
          padding: 12, borderRadius: 12, textAlign: "center",
          background: T.surface, border: `1px solid ${T.border}`,
          fontSize: 12, color: T.textMute,
        }}>
          Aucun barathon pour ce groupe.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {barathons.map((b) => (
            <div key={b.id} style={{
              padding: 12, borderRadius: 14,
              background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.name}</div>
                  <div style={{ fontSize: 11, color: T.textMute, marginTop: 2 }}>
                    {b.stops.length} étape{b.stops.length > 1 ? "s" : ""} ·{" "}
                    <span style={{ color: b.status === "active" ? T.cyan : b.status === "completed" ? "#4ade80" : T.textMute }}>
                      {b.status === "active" ? "en cours" : b.status === "completed" ? "terminé" : "brouillon"}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  {b.stops.slice(0, 4).map((s) => {
                    const c = PLACE_TYPE_COLORS[s.place.type as PlaceType]?.hex ?? T.violet;
                    return (
                      <div key={s.id} style={{
                        width: 22, height: 22, borderRadius: "50%",
                        background: `linear-gradient(135deg, ${c}, ${c}aa)`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 9, fontWeight: 800, color: "#fff",
                        opacity: s.done ? 0.4 : 1,
                      }}>
                        {s.place.name[0]?.toUpperCase()}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {assign && <AssignBarathonSheet groupId={groupId} onClose={() => setAssign(false)} />}
    </div>
  );
}

// ─── Sheet d'assignation de barathon à un groupe ─────────────────────────────

function AssignBarathonSheet({ groupId, onClose }: { groupId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: available = [], isLoading } = useQuery({
    queryKey: ["available-barathons", groupId],
    queryFn: () => groupsApi.availableBarathons(groupId),
  });

  const assignMutation = useMutation({
    mutationFn: async (barathonId: string) => {
      const { barathonsApi } = await import("@/lib/api");
      return barathonsApi.update(barathonId, { groupId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["group-barathons", groupId] });
      queryClient.invalidateQueries({ queryKey: ["available-barathons", groupId] });
      queryClient.invalidateQueries({ queryKey: ["barathons"] });
      onClose();
    },
  });

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)", display: "flex", alignItems: "flex-end" }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%", maxWidth: 480, margin: "0 auto",
          borderRadius: "24px 24px 0 0", overflow: "hidden",
          background: T.bg, maxHeight: "80dvh",
          border: `1px solid ${T.border}`, borderBottom: "none",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${T.border}` }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,.15)", margin: "0 auto 14px" }} />
          <div style={{ fontSize: 18, fontWeight: 800, color: T.text }}>Assigner un barathon</div>
          <div style={{ fontSize: 12, color: T.textMute, marginTop: 2 }}>Choisis un de tes barathons à rattacher à ce groupe.</div>
        </div>

        <div style={{ padding: 16, maxHeight: "60dvh", overflowY: "auto" }}>
          {isLoading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 24 }}>
              <div style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${T.violet}`, borderTopColor: "transparent", animation: "spin .8s linear infinite" }} />
            </div>
          ) : available.length === 0 ? (
            <div style={{ fontSize: 13, color: T.textMute, textAlign: "center", padding: 16 }}>
              Aucun barathon disponible. Crée-en un depuis l'onglet Barathon.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {available.map((b) => (
                <button
                  key={b.id}
                  onClick={() => assignMutation.mutate(b.id)}
                  disabled={assignMutation.isPending}
                  style={{
                    display: "flex", alignItems: "center", gap: 12, padding: 14, borderRadius: 14,
                    background: T.surface, border: `1px solid ${T.border}`,
                    cursor: "pointer", textAlign: "left", width: "100%",
                  }}
                >
                  <div style={{
                    width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                    background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "#fff", fontSize: 16, fontWeight: 800,
                  }}>
                    {b.name[0]?.toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: T.text }}>{b.name}</div>
                    <div style={{ fontSize: 11, color: T.textMute, marginTop: 2 }}>{b.stops.length} étape{b.stops.length > 1 ? "s" : ""}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Sheet créer / rejoindre ──────────────────────────────────────────────────

function CreateJoinSheet({ onClose }: { onClose: (created?: GroupWithMembers) => void }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const createMutation = useMutation({
    mutationFn: () => groupsApi.create(name.trim()),
    onSuccess: (group) => { queryClient.invalidateQueries({ queryKey: ["groups"] }); onClose(group); },
    onError: () => setError("Erreur lors de la création"),
  });

  const joinMutation = useMutation({
    mutationFn: () => groupsApi.join(code.trim()),
    onSuccess: (group) => { queryClient.invalidateQueries({ queryKey: ["groups"] }); onClose(group); },
    onError: (err: any) => setError(err?.response?.data?.error ?? "Code invalide"),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (tab === "create") { if (!name.trim()) return; createMutation.mutate(); }
    else { if (!code.trim()) return; joinMutation.mutate(); }
  }

  const isPending = createMutation.isPending || joinMutation.isPending;

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)", display: "flex", alignItems: "flex-end" }}
      onClick={() => onClose()}
    >
      <div
        style={{
          width: "100%", maxWidth: 480, margin: "0 auto",
          borderRadius: "24px 24px 0 0", overflow: "hidden",
          background: T.bg,
          border: `1px solid ${T.border}`, borderBottom: "none",
          boxShadow: `0 -8px 48px rgba(168,85,247,.2)`,
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${T.border}` }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,.15)", margin: "0 auto 16px" }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 10, color: T.magenta, textTransform: "uppercase", letterSpacing: "0.1em", opacity: 0.8, marginBottom: 2 }}>Groupe</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: T.text }}>
                {tab === "create" ? "Créer un groupe" : "Rejoindre un groupe"}
              </div>
            </div>
            <button onClick={() => onClose()} style={{
              width: 32, height: 32, borderRadius: "50%", border: `1px solid ${T.border}`,
              background: "rgba(255,255,255,.05)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
            }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2.5" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12"/>
              </svg>
            </button>
          </div>

          {/* Tabs */}
          <div style={{
            display: "flex", gap: 4, marginTop: 16, padding: 4,
            background: T.surface, borderRadius: 14, border: `1px solid ${T.border}`,
          }}>
            {(["create", "join"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => { setTab(t); setError(""); }}
                style={{
                  flex: 1, padding: "8px 0", borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: "pointer",
                  border: "none",
                  background: tab === t ? `linear-gradient(135deg, ${T.violet}, ${T.magenta})` : "transparent",
                  color: tab === t ? "#fff" : T.textMute,
                  boxShadow: tab === t ? `0 0 12px ${T.violet}66` : "none",
                  transition: "all .2s",
                }}
              >
                {t === "create" ? "Créer" : "Rejoindre"}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "20px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <div style={{ fontSize: 11, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
              {tab === "create" ? "Nom du groupe" : "Code d'invitation"}
            </div>
            <input
              autoFocus
              type="text"
              placeholder={tab === "create" ? "Les Noctambules, Crew Vendredi…" : "Colle le code ici…"}
              value={tab === "create" ? name : code}
              onChange={e => tab === "create" ? setName(e.target.value) : setCode(e.target.value)}
              required
              style={{
                width: "100%", padding: "14px 16px", borderRadius: 14, fontSize: 15,
                background: T.surface, border: `1px solid ${T.border}`,
                color: T.text, outline: "none", boxSizing: "border-box",
                fontFamily: tab === "join" ? "monospace" : "inherit",
              }}
            />
          </div>

          {error && <div style={{ fontSize: 12, color: "#f87171", paddingLeft: 4 }}>{error}</div>}

          <button
            type="submit"
            disabled={isPending || (tab === "create" ? !name.trim() : !code.trim())}
            style={{
              width: "100%", padding: "14px", borderRadius: 14, fontSize: 15, fontWeight: 700,
              color: "#fff", border: "none", cursor: "pointer",
              background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
              boxShadow: `0 0 24px ${T.violet}66`,
              opacity: (isPending || (tab === "create" ? !name.trim() : !code.trim())) ? 0.4 : 1,
              transition: "opacity .2s",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}
          >
            {tab === "create" ? (isPending ? "Création…" : "Créer le groupe") : (isPending ? "Vérification…" : "Rejoindre")}
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function GroupPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<GroupWithMembers | null>(null);
  const { data: session } = useSession();

  const { data: groups = [], isLoading } = useQuery({
    queryKey: ["groups"],
    queryFn: groupsApi.list,
    enabled: !!session,
  });

  return (
    <div style={{ height: "100dvh", display: "flex", flexDirection: "column", paddingBottom: 80, background: T.bg }}>
      <Navbar />

      <div style={{ flex: 1, overflowY: "auto", paddingTop: 70, padding: "70px 16px 16px" }}>
        {/* Titre */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: T.text }}>Groupes</div>
            <div style={{ fontSize: 13, color: T.textMute, marginTop: 2 }}>Tes soirées en crew</div>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            style={{
              width: 40, height: 40, borderRadius: 12, border: "none", cursor: "pointer",
              background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
              boxShadow: `0 0 16px ${T.violet}66`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
              <path d="M12 5v14M5 12h14"/>
            </svg>
          </button>
        </div>

        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 64 }}>
            <div style={{
              width: 24, height: 24, borderRadius: "50%",
              border: `2px solid ${T.magenta}`, borderTopColor: "transparent",
              animation: "spin 0.8s linear infinite",
            }} />
          </div>
        ) : groups.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 64, gap: 16, textAlign: "center" }}>
            <div style={{
              width: 64, height: 64, borderRadius: 18,
              background: `${T.magenta}18`, border: `1px solid ${T.magenta}33`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={T.magenta} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
                <circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/>
                <circle cx="17" cy="9" r="2.5"/><path d="M15 20c0-2 2-3 4-3"/>
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 700, color: T.text, fontSize: 15 }}>Pas encore de groupe</div>
              <div style={{ fontSize: 13, color: T.textMute, marginTop: 4 }}>Crée un groupe ou rejoins celui d'un ami.</div>
            </div>
            <button
              onClick={() => setShowCreate(true)}
              style={{
                padding: "10px 20px", borderRadius: 12, border: "none", cursor: "pointer",
                background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                color: "#fff", fontSize: 13, fontWeight: 700,
                boxShadow: `0 0 16px ${T.violet}44`,
              }}
            >
              Créer ou rejoindre
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {groups.map((g) => (
              <button
                key={g.id}
                onClick={() => setSelectedGroup(g)}
                style={{
                  width: "100%", textAlign: "left", padding: 16, borderRadius: 18, cursor: "pointer",
                  background: T.surface, backdropFilter: "blur(20px)",
                  border: `1px solid ${T.border}`,
                  boxShadow: `0 4px 20px rgba(0,0,0,.3)`,
                  display: "flex", flexDirection: "column", gap: 12,
                  transition: "border-color .2s",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                    background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 18, fontWeight: 800, color: "#fff",
                    boxShadow: `0 0 14px ${T.violet}66`,
                  }}>
                    {g.name[0]?.toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name}</span>
                      {g.role === "admin" && <Crown style={{ width: 14, height: 14, color: "#facc15", flexShrink: 0 }} />}
                    </div>
                    <div style={{ fontSize: 11, color: T.textMute, marginTop: 2 }}>
                      {g.members.length} membre{g.members.length > 1 ? "s" : ""}
                      {g._count.barathons > 0 && ` · ${g._count.barathons} barathon${g._count.barathons > 1 ? "s" : ""}`}
                    </div>
                  </div>
                </div>

                {/* Avatars membres */}
                <div style={{ display: "flex", alignItems: "center" }}>
                  {g.members.slice(0, 5).map((m, i) => (
                    <div key={m.userId} style={{
                      width: 26, height: 26, borderRadius: "50%",
                      border: `2px solid ${T.bg}`,
                      background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 10, fontWeight: 800, color: "#fff", overflow: "hidden", flexShrink: 0,
                      marginLeft: i > 0 ? -8 : 0, zIndex: 5 - i, position: "relative",
                    }}>
                      {m.user.image ? <img src={m.user.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : m.user.name[0]?.toUpperCase()}
                    </div>
                  ))}
                  {g.members.length > 5 && (
                    <span style={{ fontSize: 11, color: T.textMute, marginLeft: 10 }}>+{g.members.length - 5}</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {showCreate && (
        <CreateJoinSheet onClose={(created) => { setShowCreate(false); if (created) setSelectedGroup(created); }} />
      )}

      {selectedGroup && (
        <GroupDetail group={selectedGroup} onClose={() => setSelectedGroup(null)} />
      )}
    </div>
  );
}
