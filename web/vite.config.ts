import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The browser calls /api/... on the web app's own address, and this proxy forwards it to the API.
// Same origin means the session cookie is a normal first-party cookie, exactly like production,
// where Vercel does the same forwarding (see the deploy step).
const apiProxy = {
  "/api": {
    target: process.env.API_PROXY_TARGET ?? "http://localhost:4000",
    rewrite: (path: string) => path.replace(/^\/api/, ""),
  },
};

export default defineConfig({
  plugins: [react()],
  // Fixed ports, so the API's CORS_ORIGIN list and the tests always know where the app is.
  server: { port: 5173, strictPort: true, proxy: apiProxy },
  preview: { port: 4173, strictPort: true, proxy: apiProxy },
});
