import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Palette Neon Maximaliste NightMap
        neon: {
          purple: "#A855F7",
          pink: "#EC4899",
          blue: "#3B82F6",
          cyan: "#06B6D4",
        },
        dark: {
          900: "#0A0A0F",
          800: "#111118",
          700: "#1A1A2E",
          600: "#16213E",
          500: "#0F3460",
        },
      },
      backgroundImage: {
        "gradient-neon": "linear-gradient(135deg, #A855F7 0%, #EC4899 50%, #3B82F6 100%)",
        "gradient-card": "linear-gradient(135deg, rgba(168,85,247,0.15) 0%, rgba(236,72,153,0.1) 100%)",
      },
      boxShadow: {
        "neon-purple": "0 0 20px rgba(168, 85, 247, 0.5), 0 0 40px rgba(168, 85, 247, 0.2)",
        "neon-pink": "0 0 20px rgba(236, 72, 153, 0.5), 0 0 40px rgba(236, 72, 153, 0.2)",
        "neon-blue": "0 0 20px rgba(59, 130, 246, 0.5), 0 0 40px rgba(59, 130, 246, 0.2)",
        "card": "0 4px 24px rgba(0, 0, 0, 0.4)",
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
          "50%": { opacity: "0.6" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
