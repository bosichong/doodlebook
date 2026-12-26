#!/usr/bin/env node
// Bundle the Netlify Functions v2 entry into a single ESM file.
//
// Netlify's own esbuild pass leaves pnpm workspace packages (e.g.
// `@doodlebook/data-model`) as bare imports, which are not shipped inside the
// function bundle and fail at runtime with `Cannot find package`. Pre-bundling
// here inlines all workspace code and dependencies; Netlify then only has to
// package the single file in `.netlify-functions/` (see netlify.toml).
import { build } from "esbuild";
import { mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, ".netlify-functions");

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

await build({
  absWorkingDir: root,
  entryPoints: ["netlify/functions/server.ts"],
  outfile: ".netlify-functions/server.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  sourcemap: false,
  logLevel: "warning",
  // CJS dependencies (mongodb and friends) call `require` at runtime, which
  // does not exist in an ESM module unless we provide it.
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

console.log("bundled .netlify-functions/server.mjs");
