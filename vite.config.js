import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Let the site be opened through a VS Code / Dev Tunnels port-forward link.
    allowedHosts: [".devtunnels.ms"],
    // In development the app calls /api on its own address and Vite passes
    // it to the Java backend. So only port 5173 needs forwarding, and phones
    // or other computers on the tunnel reach the backend too (their own
    // "localhost:8080" would be themselves).
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
        // Drop the browser's Origin header: the request is same-site for the
        // browser, and the backend would otherwise reject the tunnel's origin
        // as a cross-site (CORS) request.
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => proxyReq.removeHeader("origin"));
        },
      },
    },
  },
});
