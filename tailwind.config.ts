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
        "open-sauce": ["var(--font-open-sauce)", "sans-serif"],
        lekton: ["var(--font-lekton)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
