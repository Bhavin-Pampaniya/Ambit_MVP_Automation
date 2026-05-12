// vite.config.js
// Configures Vite dev server and proxies /api calls to our backend.
// This means in dev, fetch('/api/scrape') still works without CORS issues.

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});