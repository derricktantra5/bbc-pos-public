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
    },
  },
  plugins: [],
};

export default config;
