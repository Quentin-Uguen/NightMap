import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Direction A · Néon Maximaliste
        neon: {
          purple: "#a855f7",   // violet
          pink:   "#ec4899",   // magenta
          cyan:   "#22d3ee",   // cyan (design token)
          blue:   "#3B82F6",   // kept for compat
        },
        dark: {
          900: "#0a0612",   // bg principal
          800: "#150a26",   // surfaceSolid
          700: "#1a0d2e",   // surface/card
          600: "#2a0a3d",   // gradient blob
          500: "#0F3460",
        },
      },
      backgroundImage: {
        "gradient-neon":  "linear-gradient(135deg, #a855f7, #ec4899)",
        "gradient-card":  "linear-gradient(135deg, rgba(168,85,247,0.15), rgba(236,72,153,0.1))",
        "gradient-bg":    "radial-gradient(ellipse at 30% 20%, #2a0a3d 0%, #0a0612 60%)",
      },
      boxShadow: {
        "neon-purple": "0 0 20px rgba(168,85,247,.5), 0 0 40px rgba(168,85,247,.2)",
        "neon-pink":   "0 0 20px rgba(236,72,153,.5), 0 0 40px rgba(236,72,153,.2)",
        "neon-cyan":   "0 0 20px rgba(34,211,238,.5),  0 0 40px rgba(34,211,238,.2)",
        "neon-blue":   "0 0 20px rgba(59,130,246,.5),  0 0 40px rgba(59,130,246,.2)",
        "card":        "0 4px 24px rgba(0,0,0,.5)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      animation: {
        "glow-pulse": "glow-pulse 2s ease-in-out infinite",
      },
      keyframes: {
        "glow-pulse": {
          "0%, 100%": { opacity: "1" },
          "50%":       { opacity: "0.4" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
