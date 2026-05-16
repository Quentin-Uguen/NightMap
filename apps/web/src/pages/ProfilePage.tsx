import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { signOut, useSession } from "@/lib/auth-client";
import { statsApi, friendsApi, usersApi, type SearchedUser } from "@/lib/api";
import { PLACE_TYPE_COLORS } from "@/lib/utils";
import Navbar from "@/components/layout/Navbar";
import FriendProfileSheet from "@/components/profile/FriendProfileSheet";
import type { PlaceType } from "@nightmap/types";
import { T } from "@/lib/theme";

interface StatCardProps { icon: React.ReactNode; value: number; label: string; accent: string }

function StatCard({ icon, value, label, accent }: StatCardProps) {
  return (
    <div style={{
      padding: 16, borderRadius: 16, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center",
      background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
      boxShadow: `0 0 20px ${accent}22`,
    }}>
      <div style={{ color: accent }}>{icon}</div>
      <div style={{ fontSize: 28, fontWeight: 800, color: T.text }}>{value}</div>
      <div style={{ fontSize: 11, color: T.textMute, lineHeight: 1.3 }}>{label}</div>
    </div>
  );
}

export default function ProfilePage() {
  const { data: session } = useSession();
  const navigate = useNavigate();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["stats"],
    queryFn: statsApi.get,
    enabled: !!session,
  });

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  const name = session?.user?.name ?? "";
  const initials = name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div style={{ height: "100dvh", overflowY: "auto", background: T.bg, paddingBottom: 80 }}>
      <Navbar />

      <div style={{ paddingTop: 70, padding: "70px 16px 24px", display: "flex", flexDirection: "column", gap: 24 }}>
        {/* Avatar uploadable + identité */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, paddingTop: 8 }}>
          <ProfileAvatar name={name} initials={initials} />
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: T.text }}>{name}</div>
            <div style={{ fontSize: 13, color: T.textMute, marginTop: 2 }}>{session?.user?.email}</div>
          </div>
        </div>

        {/* Compteurs Potes / + (chercher) / Demandes — style Insta */}
        <PotesRow />


        {/* Stats */}
        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "16px 0" }}>
            <div style={{
              width: 24, height: 24, borderRadius: "50%",
              border: `2px solid ${T.violet}`, borderTopColor: "transparent",
              animation: "spin 0.8s linear infinite",
            }} />
          </div>
        ) : stats && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <StatCard
              icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>}
              value={stats.placesCount}
              label="Lieux épinglés"
              accent={T.violet}
            />
            <StatCard
              icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>}
              value={stats.visitsCount}
              label="Visites"
              accent={T.cyan}
            />
            <StatCard
              icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/></svg>}
              value={stats.barathonsCompleted}
              label="Barathons terminés"
              accent={T.magenta}
            />
            <StatCard
              icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M15 20c0-2 2-3 4-3"/></svg>}
              value={stats.groupsCount}
              label="Groupes"
              accent={T.violet}
            />
          </div>
        )}

        {/* Dernières visites */}
        {stats && stats.recentVisits.length > 0 && (
          <div>
            <div style={{ fontSize: 10, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
              Dernières visites
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {stats.recentVisits.map((v) => {
                const color = PLACE_TYPE_COLORS[v.place.type as PlaceType] ?? PLACE_TYPE_COLORS.other;
                const letter = (v.place.name[0] ?? "?").toUpperCase();
                return (
                  <div key={v.id} style={{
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
                      <div style={{ fontSize: 14, fontWeight: 600, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.place.name}</div>
                      <div style={{ fontSize: 11, color: T.textMute, marginTop: 1 }}>
                        {new Date(v.visitedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
                      </div>
                    </div>
                    {v.rating && (
                      <div style={{ display: "flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill={T.magenta} stroke={T.magenta} strokeWidth="1">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                        </svg>
                        <span style={{ fontSize: 11, color: T.textDim }}>{v.rating}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Déconnexion */}
        <button
          onClick={handleSignOut}
          style={{
            width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            padding: "14px", borderRadius: 14, fontSize: 14, fontWeight: 600, cursor: "pointer",
            color: T.textDim, border: `1px solid ${T.border}`,
            background: T.surface, backdropFilter: "blur(16px)",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          Se déconnecter
        </button>
      </div>
    </div>
  );
}

function FriendAvatar({ user }: { user: { name: string; image: string | null } }) {
  return (
    <div style={{
      width: 34, height: 34, borderRadius: "50%", flexShrink: 0, overflow: "hidden",
      background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 13, fontWeight: 800, color: "#fff",
    }}>
      {user.image
        ? <img src={user.image} alt={user.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : user.name[0]?.toUpperCase()
      }
    </div>
  );
}

// ─── Avatar uploadable du user connecté ──────────────────────────────────────

function ProfileAvatar({ name, initials }: { name: string; initials: string }) {
  const queryClient = useQueryClient();
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: usersApi.me });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (dataUrl: string | null) => usersApi.setAvatar(dataUrl),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["public-profile"] });
      setUploading(false);
      setErr(null);
    },
    onError: (e: any) => { setErr(e?.response?.data?.error ?? "Erreur"); setUploading(false); },
  });

  async function onFile(file: File) {
    setErr(null);
    if (!file.type.startsWith("image/")) { setErr("Format invalide"); return; }
    setUploading(true);
    try {
      const resized = await resizeImage(file, 256);
      mutation.mutate(resized);
    } catch {
      setErr("Lecture impossible");
      setUploading(false);
    }
  }

  const image = me?.image;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        style={{
          position: "relative", width: 96, height: 96, borderRadius: "50%", overflow: "hidden",
          background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 30, fontWeight: 800, color: "#fff",
          boxShadow: `0 0 32px ${T.violet}66, 0 0 64px ${T.magenta}33`,
          border: `2px solid rgba(255,255,255,.18)`,
          cursor: uploading ? "wait" : "pointer", padding: 0,
        }}
        aria-label="Changer la photo de profil"
      >
        {image ? (
          <img src={image} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          initials || "?"
        )}
        {/* Overlay caméra */}
        <div style={{
          position: "absolute", inset: 0, background: "rgba(0,0,0,.45)", opacity: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "opacity .15s", color: "#fff",
        }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = "0")}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
        </div>
        {uploading && (
          <div style={{
            position: "absolute", inset: 0, background: "rgba(0,0,0,.55)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <div style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${T.cyan}`, borderTopColor: "transparent", animation: "spin .8s linear infinite" }} />
          </div>
        )}
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }}
      />
      {image ? (
        <button onClick={() => mutation.mutate(null)} style={{ fontSize: 10, color: T.textMute, background: "none", border: "none", cursor: "pointer" }}>
          Retirer la photo
        </button>
      ) : (
        <span style={{ fontSize: 10, color: T.textMute }}>Appuie pour ajouter une photo</span>
      )}
      {err && <div style={{ fontSize: 10, color: "#f87171" }}>{err}</div>}
    </div>
  );
}

// Redimensionne une image en JPEG/PNG dataURL, max dim ≤ size, qualité 0.85
async function resizeImage(file: File, size: number): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("img load"));
    i.src = dataUrl;
  });
  const ratio = Math.min(1, size / Math.max(img.width, img.height));
  const w = Math.round(img.width * ratio);
  const h = Math.round(img.height * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.85);
}

// ─── Compteurs Potes / Demandes (style Insta) ───────────────────────────────

function PotesRow() {
  const [openPotes, setOpenPotes] = useState(false);
  const [openRequests, setOpenRequests] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);
  const [openProfile, setOpenProfile] = useState<string | null>(null);

  const { data: friends = [] } = useQuery({ queryKey: ["friends"], queryFn: friendsApi.list });
  const { data: requests = [] } = useQuery({ queryKey: ["friend-requests"], queryFn: friendsApi.requests });
  const { data: sent = [] } = useQuery({ queryKey: ["friend-sent"], queryFn: friendsApi.sent });

  const hasRequests = requests.length > 0 || sent.length > 0;

  return (
    <>
      <div style={{
        display: "grid",
        gridTemplateColumns: hasRequests ? "1fr auto 1fr" : "1fr auto",
        gap: 10, alignItems: "stretch",
      }}>
        {/* Potes */}
        <button
          onClick={() => setOpenPotes(true)}
          style={{
            padding: "14px 8px", borderRadius: 14, cursor: "pointer",
            background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
            display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
          }}
        >
          <span style={{ fontSize: 24, fontWeight: 900, color: T.text, letterSpacing: -1 }}>
            {friends.length}
          </span>
          <span style={{ fontSize: 11, color: T.textDim, fontWeight: 700, letterSpacing: .5 }}>POTES</span>
        </button>

        {/* + (chercher / ajouter) */}
        <button
          onClick={() => setOpenSearch(true)}
          aria-label="Chercher des potes"
          style={{
            alignSelf: "stretch", width: 54,
            display: "flex", alignItems: "center", justifyContent: "center",
            border: "none", cursor: "pointer", padding: 0,
            background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
            borderRadius: 14,
            boxShadow: `0 0 18px ${T.violet}55, 0 0 32px ${T.magenta}33`,
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
            <path d="M12 5v14M5 12h14"/>
          </svg>
        </button>

        {/* Demandes — caché si aucune demande en cours */}
        {hasRequests && (
          <button
            onClick={() => setOpenRequests(true)}
            style={{
              padding: "14px 8px", borderRadius: 14, cursor: "pointer",
              background: T.surface, backdropFilter: "blur(16px)",
              border: `1px solid ${requests.length > 0 ? T.cyan + "66" : T.border}`,
              display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
              position: "relative",
              boxShadow: requests.length > 0 ? `0 0 16px ${T.cyan}22` : "none",
            }}
          >
            <span style={{ fontSize: 24, fontWeight: 900, color: requests.length > 0 ? T.cyan : T.text, letterSpacing: -1 }}>
              {requests.length + sent.length}
            </span>
            <span style={{ fontSize: 11, color: T.textDim, fontWeight: 700, letterSpacing: .5 }}>DEMANDES</span>
            {requests.length > 0 && (
              <span style={{
                position: "absolute", top: 6, right: 8,
                fontSize: 9, fontWeight: 800, color: "#fff",
                padding: "2px 6px", borderRadius: 99,
                background: T.magenta, boxShadow: `0 0 8px ${T.magenta}`,
              }}>{requests.length}</span>
            )}
          </button>
        )}
      </div>

      {openPotes && (
        <PotesListSheet
          friends={friends}
          onClose={() => setOpenPotes(false)}
          onOpen={(id) => { setOpenPotes(false); setOpenProfile(id); }}
        />
      )}
      {openRequests && (
        <RequestsSheet
          requests={requests}
          sent={sent}
          onClose={() => setOpenRequests(false)}
          onOpen={(id) => { setOpenRequests(false); setOpenProfile(id); }}
        />
      )}
      {openSearch && (
        <SearchPeopleSheet
          onClose={() => setOpenSearch(false)}
          onOpen={(id) => { setOpenSearch(false); setOpenProfile(id); }}
        />
      )}
      {openProfile && <FriendProfileSheet userId={openProfile} onClose={() => setOpenProfile(null)} />}
    </>
  );
}

function SearchPeopleSheet({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchedUser[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 2) { setResults([]); setSearching(false); return; }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try { setResults(await usersApi.search(q)); }
      finally { setSearching(false); }
    }, 250);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  return (
    <SheetWrap title="Chercher des potes" subtitle="Tape un prénom ou un email" onClose={onClose}>
      <div style={{
        display: "flex", alignItems: "center", gap: 8, padding: "10px 14px",
        borderRadius: 14, marginBottom: 12,
        background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
      }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>
        </svg>
        <input
          autoFocus
          type="text"
          placeholder="Prénom ou email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontSize: 14, color: T.text }}
        />
        {searching && <div style={{ width: 12, height: 12, borderRadius: "50%", border: `1.5px solid ${T.violet}`, borderTopColor: "transparent", animation: "spin .8s linear infinite" }} />}
      </div>

      {query.length < 2 ? (
        <div style={{ fontSize: 12, color: T.textMute, textAlign: "center", padding: 24 }}>
          Tape au moins 2 caractères pour chercher.
        </div>
      ) : results.length === 0 && !searching ? (
        <div style={{ fontSize: 12, color: T.textMute, textAlign: "center", padding: 24 }}>
          Aucun résultat.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {results.map((u) => (
            <button
              key={u.id}
              onClick={() => onOpen(u.id)}
              style={{
                display: "flex", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, cursor: "pointer",
                background: T.surface, backdropFilter: "blur(16px)", border: `1px solid ${T.border}`,
                textAlign: "left", width: "100%",
              }}
            >
              <FriendAvatar user={u} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: T.text }}>{u.name}</div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2"><path d="M9 6l6 6-6 6"/></svg>
            </button>
          ))}
        </div>
      )}
    </SheetWrap>
  );
}

function SheetWrap({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)", display: "flex", alignItems: "flex-end" }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%", maxWidth: 480, margin: "0 auto",
          borderRadius: "24px 24px 0 0", overflow: "hidden",
          background: T.bg, maxHeight: "85dvh",
          border: `1px solid ${T.border}`, borderBottom: "none",
          paddingBottom: "env(safe-area-inset-bottom)",
          display: "flex", flexDirection: "column",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: "14px 20px 16px", borderBottom: `1px solid ${T.border}` }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,.15)", margin: "0 auto 12px" }} />
          <div style={{ fontSize: 18, fontWeight: 800, color: T.text }}>{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: T.textMute, marginTop: 2 }}>{subtitle}</div>}
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>{children}</div>
      </div>
    </div>
  );
}

function PotesListSheet({ friends, onClose, onOpen }: {
  friends: { id: string; friend: { id: string; name: string; image: string | null; email: string } }[];
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  return (
    <SheetWrap title="Mes potes" subtitle={`${friends.length} pote${friends.length > 1 ? "s" : ""}`} onClose={onClose}>
      {friends.length === 0 ? (
        <div style={{ fontSize: 12, color: T.textMute, textAlign: "center", padding: 24 }}>
          Aucun pote pour l'instant. Cherche un profil pour en ajouter.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {friends.map((f) => (
            <button
              key={f.id}
              onClick={() => onOpen(f.friend.id)}
              style={{
                display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, cursor: "pointer",
                background: T.surface, border: `1px solid ${T.border}`,
                textAlign: "left", width: "100%",
              }}
            >
              <FriendAvatar user={f.friend} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.friend.name}</div>
                <div style={{ fontSize: 11, color: T.textMute, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.friend.email}</div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2"><path d="M9 6l6 6-6 6"/></svg>
            </button>
          ))}
        </div>
      )}
    </SheetWrap>
  );
}

function RequestsSheet({ requests, sent, onClose, onOpen }: {
  requests: { id: string; from: { id: string; name: string; email: string; image: string | null } }[];
  sent: { id: string; to: { id: string; name: string; email: string; image: string | null } }[];
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const queryClient = useQueryClient();

  const acceptMutation = useMutation({
    mutationFn: (id: string) => friendsApi.accept(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["friend-requests"] });
    },
  });
  const removeMutation = useMutation({
    mutationFn: (id: string) => friendsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["friend-requests"] });
      queryClient.invalidateQueries({ queryKey: ["friend-sent"] });
    },
  });

  return (
    <SheetWrap title="Demandes" onClose={onClose}>
      {requests.length === 0 && sent.length === 0 ? (
        <div style={{ fontSize: 12, color: T.textMute, textAlign: "center", padding: 24 }}>
          Aucune demande en attente.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {requests.length > 0 && (
            <div>
              <div style={{ fontSize: 10, color: T.cyan, fontWeight: 700, marginBottom: 8, letterSpacing: .5 }}>
                REÇUES · {requests.length}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {requests.map((r) => (
                  <div key={r.id} style={{
                    display: "flex", alignItems: "center", gap: 10, padding: 10, borderRadius: 12,
                    background: `${T.cyan}10`, border: `1px solid ${T.cyan}33`,
                  }}>
                    <button onClick={() => onOpen(r.from.id)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, textAlign: "left" }}>
                      <FriendAvatar user={r.from} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{r.from.name}</div>
                        <div style={{ fontSize: 11, color: T.textMute }}>{r.from.email}</div>
                      </div>
                    </button>
                    <button
                      onClick={() => acceptMutation.mutate(r.id)}
                      style={{
                        padding: "6px 10px", borderRadius: 10, fontSize: 11, fontWeight: 700,
                        color: "#fff", border: "none", cursor: "pointer",
                        background: `linear-gradient(135deg, ${T.violet}, ${T.cyan})`,
                      }}
                    >Accepter</button>
                    <button
                      onClick={() => removeMutation.mutate(r.id)}
                      style={{ padding: "4px 8px", borderRadius: 8, fontSize: 11, color: T.textDim, background: "none", border: "none", cursor: "pointer" }}
                    >Refuser</button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {sent.length > 0 && (
            <div>
              <div style={{ fontSize: 10, color: T.textMute, fontWeight: 700, marginBottom: 8, letterSpacing: .5 }}>
                ENVOYÉES · {sent.length}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {sent.map((s) => (
                  <div key={s.id} style={{
                    display: "flex", alignItems: "center", gap: 10, padding: 10, borderRadius: 12,
                    background: T.surface, border: `1px solid ${T.border}`,
                  }}>
                    <button onClick={() => onOpen(s.to.id)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, textAlign: "left" }}>
                      <FriendAvatar user={s.to} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{s.to.name}</div>
                        <div style={{ fontSize: 11, color: T.textMute }}>{s.to.email}</div>
                      </div>
                    </button>
                    <span style={{ fontSize: 10, color: T.textMute, fontStyle: "italic" }}>en attente</span>
                    <button
                      onClick={() => removeMutation.mutate(s.id)}
                      style={{ padding: "4px 8px", borderRadius: 8, fontSize: 11, color: T.textDim, background: "none", border: "none", cursor: "pointer" }}
                    >Annuler</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </SheetWrap>
  );
}
