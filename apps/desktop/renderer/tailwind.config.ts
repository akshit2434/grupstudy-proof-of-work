import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "../../web/components/**/*.{js,ts,jsx,tsx,mdx}",
    "../../web/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#221b24",
        shell: "#f7e6bd",
        peach: "#f0a06d",
        honey: "#ffd166",
        moss: "#3f7f5f",
        teal: "#146c68",
        plum: "#513252",
        night: "#191724",
        paper: "#fff8dc",
      },
      boxShadow: {
        pixel: "0 4px 0 #221b24",
        "pixel-sm": "0 2px 0 #221b24",
        insetPixel: "inset 0 0 0 2px #221b24, inset 0 -4px 0 rgba(34, 27, 36, 0.16)",
      },
      fontFamily: {
        pixel: ["var(--font-pixel)", "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["var(--font-ui)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
