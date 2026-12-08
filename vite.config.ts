import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" makes the built site work from any sub-path (GitHub Pages, a local
// file server, or `vite preview`) without rebuilding.
export default defineConfig({
  plugins: [react()],
  base: "./",
});
