import { useEffect, useRef, useState } from "react";

export interface PeerPosition {
  user: { id: string; name: string; image: string | null };
  lat: number;
  lng: number;
  ts: number;
}

interface UseLiveBarathonOptions {
  barathonId: string | null;
  enabled: boolean;
  myPosition?: [number, number] | null; // [lng, lat]
  pushIntervalMs?: number;               // par défaut 8s
}

interface UseLiveBarathonResult {
  peers: Record<string, PeerPosition>;
  connected: boolean;
  error: string | null;
}

const API_BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:3001").replace(/^http/, "ws");

export function useLiveBarathon({
  barathonId,
  enabled,
  myPosition,
  pushIntervalMs = 8000,
}: UseLiveBarathonOptions): UseLiveBarathonResult {
  const [peers, setPeers] = useState<Record<string, PeerPosition>>({});
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const myPosRef = useRef<[number, number] | null>(null);
  myPosRef.current = myPosition ?? null;

  useEffect(() => {
    if (!enabled || !barathonId) return;

    const url = `${API_BASE}/ws/barathon/${barathonId}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;
    setError(null);

    ws.onopen = () => setConnected(true);
    ws.onclose = (e) => {
      setConnected(false);
      if (e.code >= 4000) setError(e.reason || "Connexion refusée");
    };
    ws.onerror = () => setError("Erreur de connexion temps réel");

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "peer_position") {
          setPeers((prev) => ({
            ...prev,
            [msg.user.id]: { user: msg.user, lat: msg.lat, lng: msg.lng, ts: msg.ts },
          }));
        } else if (msg.type === "peer_joined") {
          // Peer connecté sans encore de position — on le notera quand il en enverra une
        } else if (msg.type === "peer_left") {
          setPeers((prev) => {
            const next = { ...prev };
            delete next[msg.userId];
            return next;
          });
        }
      } catch { /* ignore */ }
    };

    // Push position périodique
    const id = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const pos = myPosRef.current;
      if (!pos) return;
      ws.send(JSON.stringify({ type: "position", lat: pos[1], lng: pos[0] }));
    }, pushIntervalMs);

    return () => {
      clearInterval(id);
      ws.close();
      wsRef.current = null;
      setConnected(false);
      setPeers({});
    };
  }, [enabled, barathonId, pushIntervalMs]);

  return { peers, connected, error };
}
