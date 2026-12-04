import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Fixed ports, so the API's CORS_ORIGIN list and the tests always know where the app is.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
