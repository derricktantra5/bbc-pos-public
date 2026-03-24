import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bbc: {
          primary: "#142751",
          secondary: "#eff0de",
          accent: "#FFD700",
        },
      },
      fontFamily: {
        sans: ["var(--font-open-sauce)", "sans-serif"],
        "open-sauce": ["var(--font-open-sauce)", "sans-serif"],
      },
      backgroundImage: {
        "texture-light": "url('/assets/images/textured_bg_white.png')",
        "texture-dark": "url('/assets/images/textured_bg_dark.png')",
      },
      animation: {
        "scan-line": "scanLine 2s ease-in-out infinite",
      },
      keyframes: {
        scanLine: {
          "0%": { transform: "translateY(0px)", opacity: "1" },
          "50%": { transform: "translateY(176px)", opacity: "0.8" },
          "100%": { transform: "translateY(0px)", opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
