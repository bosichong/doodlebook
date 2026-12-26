#!/usr/bin/env node
// Bundle the Netlify Functions v2 entry into a single ESM module.
//
// Netlify's own esbuild pass leaves pnpm workspace packages (e.g.
// `@doodlebook/data-model`) as bare imports, which are not shipped inside the
// function bundle and fail at runtime with `Cannot find package`. Pre-bundling
// here inlines all workspace code and dependencies.
//
// Netlify reads the function's `export const config` from the source file to
// learn its routes, and that parser only understands literal values — so the
// entry stays a tiny wrapper with the literal path array, importing the
// generated bundle from `_bundle/handler.mjs`.
import { build } from "esbuild";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, ".netlify-functions");
const bundleDir = join(outDir, "_bundle");

await rm(outDir, { recursive: true, force: true });
await mkdir(bundleDir, { recursive: true });

await build({
  absWorkingDir: root,
  entryPoints: ["netlify/functions/server.ts"],
  outfile: ".netlify-functions/_bundle/handler.mjs",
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

const { NETLIFY_ROUTE_PATHS } = await import(
  new URL("../worker/netlify/routes.ts", import.meta.url).href
);
const pathLiteral = NETLIFY_ROUTE_PATHS.map((path) =>
  JSON.stringify(path),
).join(", ");

await writeFile(
  join(outDir, "server.mjs"),
  `import handler from "./_bundle/handler.mjs";

// Route list must mirror \`run_worker_first\` in wrangler.jsonc. Keep it as a
// literal: Netlify parses this export from the source text.
export const config = { path: [${pathLiteral}] };

export default handler;
`,
);

console.log("bundled .netlify-functions/server.mjs");
