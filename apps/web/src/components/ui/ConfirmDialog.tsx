import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { T } from "@/lib/theme";

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" : bouton rouge ; "primary" (défaut) : gradient violet→magenta ; "info" : cyan */
  tone?: "primary" | "danger" | "info";
}

type Resolver = (ok: boolean) => void;

interface ConfirmCtx {
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const Ctx = createContext<ConfirmCtx | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [resolver, setResolver] = useState<Resolver | null>(null);

  const confirm = useCallback((options: ConfirmOptions) =>
    new Promise<boolean>((resolve) => {
      setOpts(options);
      setResolver(() => resolve);
    }),
  []);

  function answer(ok: boolean) {
    resolver?.(ok);
    setOpts(null);
    setResolver(null);
  }

  const tone = opts?.tone ?? "primary";
  const gradient =
    tone === "danger" ? `linear-gradient(135deg, #f43f5e, #b91c1c)` :
    tone === "info"   ? `linear-gradient(135deg, ${T.cyan}, ${T.violet})` :
                        `linear-gradient(135deg, ${T.violet}, ${T.magenta})`;
  const glow =
    tone === "danger" ? "0 0 24px rgba(244,63,94,.6)" :
    tone === "info"   ? `0 0 24px ${T.cyan}99` :
                        `0 0 24px ${T.magenta}99`;

  return (
    <Ctx.Provider value={{ confirm }}>
      {children}
      {opts && (
        <div
          style={{
            position: "fixed", inset: 0, zIndex: 80,
            background: "rgba(0,0,0,.7)", backdropFilter: "blur(8px)",
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: 20,
          }}
          onClick={() => answer(false)}
        >
          <div
            style={{
              width: "100%", maxWidth: 360,
              background: T.bg,
              border: `1px solid ${T.border}`,
              borderRadius: 20,
              boxShadow: `0 0 40px rgba(168,85,247,.3), 0 16px 40px rgba(0,0,0,.6)`,
              overflow: "hidden",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Bandeau gradient haut */}
            <div style={{
              height: 4,
              background: gradient,
              boxShadow: glow,
            }} />

            <div style={{ padding: "22px 22px 18px" }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: T.text, letterSpacing: -0.2 }}>
                {opts.title}
              </div>
              {opts.message && (
                <div style={{ fontSize: 13, color: T.textDim, marginTop: 8, lineHeight: 1.5 }}>
                  {opts.message}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 10, padding: "0 22px 20px" }}>
              <button
                onClick={() => answer(false)}
                style={{
                  flex: 1, padding: "12px 14px", borderRadius: 12, fontSize: 13, fontWeight: 600,
                  color: T.textDim, background: T.surface,
                  border: `1px solid ${T.border}`, cursor: "pointer",
                }}
              >
                {opts.cancelLabel ?? "Annuler"}
              </button>
              <button
                onClick={() => answer(true)}
                autoFocus
                style={{
                  flex: 1, padding: "12px 14px", borderRadius: 12, fontSize: 13, fontWeight: 800,
                  color: "#fff", border: "none", cursor: "pointer",
                  background: gradient, boxShadow: glow,
                }}
              >
                {opts.confirmLabel ?? "Confirmer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ctx.confirm;
}
