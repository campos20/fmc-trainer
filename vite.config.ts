import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Built for GitHub Pages, served at https://campos20.github.io/fmc-trainer/
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/fmc-trainer/" : "/",
  plugins: [react()],
  worker: { format: "es" },
}));
