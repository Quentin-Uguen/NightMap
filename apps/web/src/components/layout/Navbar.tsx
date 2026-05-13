import { LogOut, Map, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { signOut, useSession } from "@/lib/auth-client";

export default function Navbar() {
  const { data: session } = useSession();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 py-3 glass border-b border-white/10">
      <div className="flex items-center gap-2">
        <span className="text-2xl">🍺</span>
        <span className="font-bold text-lg bg-gradient-neon bg-clip-text text-transparent">
          NightMap
        </span>
      </div>

      <div className="flex items-center gap-2">
        {session?.user && (
          <div className="flex items-center gap-2 mr-2">
            {session.user.image ? (
              <img
                src={session.user.image}
                alt={session.user.name}
                className="w-7 h-7 rounded-full ring-2 ring-neon-purple/40"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-gradient-neon flex items-center justify-center text-xs font-bold">
                {session.user.name?.[0]?.toUpperCase()}
              </div>
            )}
            <span className="text-sm text-white/70 hidden sm:block">{session.user.name}</span>
          </div>
        )}
        <button
          onClick={handleSignOut}
          className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/60 hover:text-white"
          title="Se déconnecter"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
