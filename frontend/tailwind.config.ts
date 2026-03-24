import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Chart-specific semantic colours
        "chart-up": "#26a69a",    // green candle / positive histogram
        "chart-down": "#ef5350",  // red candle / negative histogram
        "chart-grid": "#1e2130",
        "chart-bg": "#131722",
        // Severity badge colours used by InsightsPanel
        "severity-info": "#3b82f6",
        "severity-warning": "#f59e0b",
        "severity-highlight": "#a855f7",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
