import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#111827",
        line: "#d8dee8",
        surface: "#f7f8fb",
        basil: "#1f8a5b",
        tomato: "#d64545",
        saffron: "#d99a22",
        lake: "#246bfe"
      },
      boxShadow: {
        panel: "0 10px 30px rgba(17, 24, 39, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
