import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { X, MapPin, Navigation, Route, Check, Users } from "lucide-react";
import { usersApi, friendsApi } from "@/lib/api";
import { T } from "@/lib/theme";
import { useConfirm } from "@/components/ui/ConfirmDialog";

interface FriendProfileSheetProps {
  userId: string;
  onClose: () => void;
}

export default function FriendProfileSheet({ userId, onClose }: FriendProfileSheetProps) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { data: profile, isLoading } = useQuery({
    queryKey: ["public-profile", userId],
    queryFn: () => usersApi.public(userId),
  });

  const requestMutation = useMutation({
    mutationFn: () => friendsApi.request({ userId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["public-profile", userId] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["friend-requests"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async () => {
      // Trouver l'id de l'amitié pour pouvoir la supprimer
      const friends = await friendsApi.list();
      const f = friends.find((x) => x.friend.id === userId);
      if (f) await friendsApi.remove(f.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["public-profile", userId] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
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
          background: T.bg,
          border: `1px solid ${T.border}`, borderBottom: "none",
          boxShadow: `0 -8px 48px rgba(168,85,247,.2)`,
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          padding: "16px 20px 20px",
          background: `linear-gradient(160deg, rgba(168,85,247,.18) 0%, transparent 100%)`,
          borderBottom: `1px solid ${T.border}`,
        }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,.15)", margin: "0 auto 16px" }} />
          {isLoading || !profile ? (
            <div style={{ height: 80, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 24, height: 24, borderRadius: "50%", border: `2px solid ${T.violet}`, borderTopColor: "transparent", animation: "spin .8s linear infinite" }} />
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{
                width: 64, height: 64, borderRadius: "50%", flexShrink: 0, overflow: "hidden",
                background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 24, fontWeight: 800, color: "#fff",
                boxShadow: `0 0 20px ${T.violet}66`,
              }}>
                {profile.image
                  ? <img src={profile.image} alt={profile.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : profile.name[0]?.toUpperCase()
                }
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: T.text }}>{profile.name}</div>
              </div>
              <button onClick={onClose} style={{
                width: 32, height: 32, borderRadius: "50%", border: `1px solid ${T.border}`,
                background: "rgba(255,255,255,.05)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
              }}>
                <X style={{ width: 14, height: 14, color: T.textMute }} />
              </button>
            </div>
          )}
        </div>

        {/* Stats */}
        {profile && (
          <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Compteur Potes — gros style insta */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              padding: "10px 14px", borderRadius: 14,
              background: `${T.violet}12`, border: `1px solid ${T.violet}55`,
              boxShadow: `0 0 16px ${T.violet}22`,
            }}>
              <Users style={{ width: 16, height: 16, color: T.violet }} />
              <span style={{ fontSize: 22, fontWeight: 900, color: T.text, letterSpacing: -1 }}>{profile.stats.potesCount}</span>
              <span style={{ fontSize: 12, color: T.textDim, fontWeight: 700, letterSpacing: .5 }}>
                POTE{profile.stats.potesCount > 1 ? "S" : ""}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <PublicStat icon={<MapPin style={{ width: 16, height: 16 }} />} value={profile.stats.placesCount} label="Lieux"     accent={T.violet} />
              <PublicStat icon={<Navigation style={{ width: 16, height: 16 }} />} value={profile.stats.visitsCount} label="Visites"   accent={T.cyan} />
              <PublicStat icon={<Route style={{ width: 16, height: 16 }} />} value={profile.stats.barathonsCount}    label="Barathons" accent={T.magenta} />
            </div>

            {/* Actions selon relation */}
            {profile.relation === "self" && (
              <div style={{ fontSize: 12, color: T.textMute, textAlign: "center" }}>C'est toi.</div>
            )}
            {profile.relation === "none" && (
              <button
                onClick={() => requestMutation.mutate()}
                disabled={requestMutation.isPending}
                style={{
                  width: "100%", padding: 14, borderRadius: 14, fontSize: 14, fontWeight: 700,
                  color: "#fff", border: "none", cursor: "pointer",
                  background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                  boxShadow: `0 0 18px ${T.violet}66`,
                  opacity: requestMutation.isPending ? 0.6 : 1,
                }}
              >
                {requestMutation.isPending ? "Envoi…" : "+ Ajouter en ami"}
              </button>
            )}
            {profile.relation === "pending_sent" && (
              <div style={{
                width: "100%", padding: 14, borderRadius: 14, fontSize: 14, fontWeight: 600, textAlign: "center",
                background: T.surface, border: `1px solid ${T.border}`, color: T.textDim,
              }}>
                Demande envoyée — en attente
              </div>
            )}
            {profile.relation === "pending_received" && (
              <div style={{ fontSize: 12, color: T.cyan, textAlign: "center" }}>
                Cette personne t'a envoyé une demande. Accepte-la depuis ton profil.
              </div>
            )}
            {profile.relation === "friend" && (
              <button
                onClick={async () => {
                  const ok = await confirm({
                    title: `Retirer ${profile.name} de tes potes ?`,
                    message: "Vous ne serez plus liés. Tu pourras renvoyer une demande plus tard.",
                    confirmLabel: "Retirer",
                    tone: "danger",
                  });
                  if (ok) removeMutation.mutate();
                }}
                style={{
                  width: "100%", padding: 14, borderRadius: 14, fontSize: 14, fontWeight: 600,
                  color: T.textDim, border: `1px solid ${T.border}`, background: T.surface, cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                }}
              >
                <Check style={{ width: 14, height: 14, color: "#4ade80" }} />
                Amis · Retirer
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PublicStat({ icon, value, label, accent }: { icon: React.ReactNode; value: number; label: string; accent: string }) {
  return (
    <div style={{
      padding: 12, borderRadius: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
      background: T.surface, border: `1px solid ${T.border}`,
      boxShadow: `0 0 14px ${accent}22`,
    }}>
      <span style={{ color: accent }}>{icon}</span>
      <span style={{ fontSize: 20, fontWeight: 800, color: T.text }}>{value}</span>
      <span style={{ fontSize: 10, color: T.textMute }}>{label}</span>
    </div>
  );
}
