import { NavLink } from "react-router-dom";
import { T } from "@/lib/theme";

interface Tab { to: string; icon: React.ReactNode; label: string }

// SVG icons fidèles au design
const MapIcon  = ({ c }: { c: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>
  </svg>
);
const RouteIcon = ({ c }: { c: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 3a3 3 0 100 6 3 3 0 000-6zM18 15a3 3 0 100 6 3 3 0 000-6zM9 6h6a3 3 0 013 3v0a3 3 0 01-3 3H9a3 3 0 00-3 3v0a3 3 0 003 3h6"/>
  </svg>
);
// Trois silhouettes regroupées — plus lisible que l'ancien "2 personnes"
const UsersIcon = ({ c }: { c: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {/* Tête centre */}
    <circle cx="12" cy="7" r="3"/>
    {/* Têtes latérales */}
    <circle cx="5"  cy="9" r="2.2"/>
    <circle cx="19" cy="9" r="2.2"/>
    {/* Corps centre */}
    <path d="M5 20a7 7 0 0114 0"/>
    {/* Petits "épaules" latérales */}
    <path d="M2 19a3.5 3.5 0 013-2.5"/>
    <path d="M22 19a3.5 3.5 0 00-3-2.5"/>
  </svg>
);
const UserIcon  = ({ c }: { c: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>
  </svg>
);

const TABS = [
  { to: "/map",      icon: (c: string) => <MapIcon c={c}/>,   label: "Carte" },
  { to: "/barathon", icon: (c: string) => <RouteIcon c={c}/>, label: "Barathon" },
  { to: "/group",    icon: (c: string) => <UsersIcon c={c}/>, label: "Groupe" },
  { to: "/profile",  icon: (c: string) => <UserIcon c={c}/>,  label: "Profil" },
];

interface BottomNavProps { onAddPress: () => void }

export default function BottomNav({ onAddPress }: BottomNavProps) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40"
      style={{
        paddingBottom: "max(28px, env(safe-area-inset-bottom))",
        paddingTop: 8,
        background: `linear-gradient(180deg, transparent, ${T.bg} 35%)`,
      }}
    >
      {/* Pill flottante */}
      <div
        style={{
          margin: "0 16px",
          height: 64,
          borderRadius: 22,
          background: T.surface,
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          border: `1px solid ${T.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-around",
          position: "relative",
          boxShadow: `0 0 40px rgba(168,85,247,.13), 0 8px 24px rgba(0,0,0,.5)`,
        }}
      >
        {/* 2 tabs gauche */}
        {TABS.slice(0, 2).map((tab) => <NavItem key={tab.to} tab={tab} />)}

        {/* FAB central */}
        <button
          onClick={onAddPress}
          style={{
            position: "relative",
            top: -22,
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1.5px solid rgba(255,255,255,.3)",
            boxShadow: `0 0 24px ${T.magenta}, 0 0 48px ${T.violet}88, 0 6px 16px rgba(0,0,0,.5)`,
            flexShrink: 0,
            cursor: "pointer",
            transition: "transform .15s",
          }}
          onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.05)")}
          onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
            <path d="M12 5v14M5 12h14"/>
          </svg>
        </button>

        {/* 2 tabs droite */}
        {TABS.slice(2).map((tab) => <NavItem key={tab.to} tab={tab} />)}
      </div>
    </nav>
  );
}

function NavItem({ tab }: { tab: typeof TABS[0] }) {
  return (
    <NavLink
      to={tab.to}
      className="flex flex-col items-center gap-0.5 flex-1 pt-0.5"
      style={({ isActive }) => ({
        textDecoration: "none",
      })}
    >
      {({ isActive }) => {
        const color = isActive ? T.cyan : T.textMute;
        return (
          <>
            {tab.icon(color)}
            <span style={{
              fontSize: 10,
              color,
              fontWeight: isActive ? 700 : 500,
              letterSpacing: 0.2,
              textShadow: isActive ? `0 0 8px ${T.cyan}` : "none",
            }}>
              {tab.label}
            </span>
          </>
        );
      }}
    </NavLink>
  );
}
