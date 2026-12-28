import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const backend = { target: "http://localhost:5000", changeOrigin: true };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // /uploads: complaint photos are served by the backend when Cloudinary isn't configured.
    proxy: { "/api": backend, "/uploads": backend }
  }
});
