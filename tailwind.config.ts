import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./lib/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"]
      },
      colors: {
        ink: "#07090f"
      },
      boxShadow: {
        glow: "0 24px 80px rgba(37, 99, 235, 0.24)",
        soft: "0 18px 60px rgba(0, 0, 0, 0.26)"
      },
      animation: {
        "fade-up": "fadeUp 520ms ease-out both",
        "soft-pulse": "softPulse 2.8s ease-in-out infinite"
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        },
        softPulse: {
          "0%, 100%": { opacity: "0.74", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.03)" }
        }
      }
    }
  },
  plugins: []
};

export default config;
