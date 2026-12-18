import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" makes the built site work from any sub-path (GitHub Pages, a local
// file server, or `vite preview`) without rebuilding.
//
// The in-app terminal talks to ttyd at /term on the same origin. In production
// the Ingress routes /term to ttyd on the node (deploy/terminal/). For the dev
// server, point KUBEDRILL_TERM at ttyd, e.g.
//   KUBEDRILL_TERM=http://192.168.100.22:7681 npm run dev
// Websockets are proxied too; the path is kept because ttyd runs with -b /term.
const term = process.env.KUBEDRILL_TERM ?? "http://localhost:7681";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    rollupOptions: {
      // xterm.js is the one large dependency; keep it in its own cached chunk.
      output: { manualChunks: { xterm: ["@xterm/xterm", "@xterm/addon-fit"] } },
    },
  },
  server: {
    proxy: {
      "/term": { target: term, ws: true, changeOrigin: true },
    },
  },
  preview: {
    proxy: {
      "/term": { target: term, ws: true, changeOrigin: true },
    },
  },
});
