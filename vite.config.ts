import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Built for GitHub Pages, served at https://campos20.github.io/fmc-trainer/
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/fmc-trainer/" : "/",
  plugins: [react()],
  worker: { format: "es" },
  server: {
    open: true,
  },
  build: {
    rolldownOptions: {
      output: {
        // cubing.js starts its scramble worker from one of its own chunks. Keep cubing.js and
        // Vite's preload helper out of the app's entry chunk: otherwise the worker imports the
        // entry, which starts the whole app inside the worker ("document is not defined").
        codeSplitting: {
          groups: [
            { name: "preload-helper", test: /vite\/preload-helper/ },
            { name: "cubing", test: /node_modules[\\/]cubing[\\/]/ },
          ],
        },
      },
    },
  },
}));
