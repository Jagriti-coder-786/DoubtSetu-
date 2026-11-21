/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        canvas: {
          deep: "#080C14",
          subtle: "#0D1322"
        },
        surface: {
          1: "#0F172A",
          2: "#1E293B",
          3: "#334155"
        },
        brand: {
          indigo: "#6366F1",
          violet: "#8B5CF6",
          glow: "#A78BFA"
        },
        mastery: {
          critical: "#EF4444",
          weak: "#F97316",
          developing: "#FBBF24",
          good: "#3B82F6",
          mastered: "#10B981"
        }
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"]
      }
    },
  },
  plugins: [],
};
