import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://draw.suiyan.cc",
  output: "static",
  vite: {
    server: {
      proxy: {
        "/api": "http://127.0.0.1:8787",
        "/media": "http://127.0.0.1:8787",
      },
    },
  },
});
