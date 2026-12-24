import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// A sandboxed frame has no origin, and module scripts and fonts then need CORS headers a static host
// may not send. A classic deferred script and an inlined font load anywhere, file:// included.
const classicScript: Plugin = {
  name: "classic-script",
  enforce: "post",
  transformIndexHtml: (html) => html.replace(/<script type="module" crossorigin/g, "<script defer").replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
};

export default defineConfig({
  // Relative base: the export must work from any folder, gateway path or frame.
  base: "./",
  plugins: [react(), classicScript],
  build: {
    target: "es2022",
    modulePreload: false,
    assetsInlineLimit: 60_000,
    chunkSizeWarningLimit: 900,
    rolldownOptions: { output: { format: "iife" } },
  },
});
