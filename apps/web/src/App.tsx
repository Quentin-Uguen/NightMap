import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { useSession } from "@/lib/auth-client";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import MapPage from "@/pages/MapPage";
import BarathonPage from "@/pages/BarathonPage";
import GroupPage from "@/pages/GroupPage";
import ProfilePage from "@/pages/ProfilePage";
import BottomNav from "@/components/layout/BottomNav";

function AppLayout() {
  const { data: session, isPending } = useSession();
  const navigate = useNavigate();

  if (isPending) {
    return (
      <div className="h-dvh bg-dark-900 flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-neon-purple border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace />;

  return (
    <>
      <Routes>
        <Route path="/map"      element={<MapPage />} />
        <Route path="/barathon" element={<BarathonPage />} />
        <Route path="/group"    element={<GroupPage />} />
        <Route path="/profile"  element={<ProfilePage />} />
        <Route path="*"         element={<Navigate to="/map" replace />} />
      </Routes>
      <BottomNav onAddPress={() => navigate("/map")} />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/login"    element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/*"        element={<AppLayout />} />
      </Routes>
    </BrowserRouter>
  );
}
