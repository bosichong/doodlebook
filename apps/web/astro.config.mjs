import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";

const rootPackage = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
);

export default defineConfig({
  site: "https://draw.suiyan.cc",
  output: "static",
  vite: {
    define: {
      __APP_VERSION__: JSON.stringify(rootPackage.version),
    },
    server: {
      proxy: {
        "/api": "http://127.0.0.1:8787",
        "/media": "http://127.0.0.1:8787",
      },
    },
  },
});
