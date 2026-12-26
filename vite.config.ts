import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import paths from "vite-tsconfig-paths";
// @ts-expect-error plain JS file
import { apiMiddleware } from "./server/api.mjs";

export default defineConfig({
  plugins: [
    { name: "kcet-api", configureServer: (server) => void server.middlewares.use(apiMiddleware) },
    paths(),
    tailwind(),
    tanstackStart({ server: { entry: "server" } }),
    react(),
  ],
});
