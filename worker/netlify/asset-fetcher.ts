import { existsSync, statSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetFetcher } from "../src/types.ts";

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".map", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".webp", "image/webp"],
  [".woff2", "font/woff2"],
  [".xml", "application/xml; charset=utf-8"],
]);

// Node equivalent of the Cloudflare ASSETS binding: serves the built Astro site
// from disk (Netlify function bundle, or the local Netlify-style server).
export const createAssetFetcher = (distDirectory: string): AssetFetcher => ({
  async fetch(input, init) {
    const request = input instanceof Request ? input : new Request(input, init);
    const url = new URL(request.url);
    const requestedPath = url.pathname.endsWith("/")
      ? `${url.pathname}index.html`
      : url.pathname;
    let filePath = resolve(distDirectory, `.${requestedPath}`);

    if (
      filePath !== distDirectory &&
      !filePath.startsWith(`${distDirectory}${sep}`)
    ) {
      return new Response("Not Found", { status: 404 });
    }

    try {
      let details = await stat(filePath);

      if (details.isDirectory()) {
        filePath = resolve(filePath, "index.html");
        details = await stat(filePath);
      }

      if (!details.isFile()) {
        return new Response("Not Found", { status: 404 });
      }

      const body = await readFile(filePath);
      const contentType =
        contentTypes.get(extname(filePath).toLowerCase()) ??
        "application/octet-stream";

      return new Response(body, { headers: { "content-type": contentType } });
    } catch {
      return new Response("Not Found", { status: 404 });
    }
  },
});

let cachedAssetsDirectory: string | null = null;

// Finds apps/web/dist both in the repository and inside the Netlify function
// bundle (included_files keep the repository-relative layout under /var/task).
export const resolveAssetsDirectory = (
  options: { explicit?: string } = {},
): string => {
  if (cachedAssetsDirectory) {
    return cachedAssetsDirectory;
  }

  const candidates: string[] = [];
  const add = (candidate: string | undefined) => {
    if (candidate) {
      candidates.push(resolve(candidate));
    }
  };
  add(process.env.ASSETS_DIR);
  add(options.explicit);

  const roots = [resolve(process.cwd())];
  try {
    roots.push(dirname(fileURLToPath(import.meta.url)));
  } catch {
    // import.meta.url is unavailable in some bundlers; cwd is enough there.
  }

  for (const root of roots) {
    let current = root;
    for (let depth = 0; depth < 6; depth += 1) {
      add(join(current, "apps/web/dist"));
      add(join(current, "dist"));
      add(current);
      const parent = dirname(current);
      if (parent === current) {
        break;
      }
      current = parent;
    }
  }

  for (const candidate of candidates) {
    // Marker is 404.html, not index.html: the Vercel build removes
    // index.html/gallery.html from dist so those requests reach the
    // server function (which can then 404/redirect them per settings).
    const stats = statSync(candidate, { throwIfNoEntry: false });
    if (
      stats?.isDirectory() &&
      existsSync(join(candidate, "404.html"))
    ) {
      cachedAssetsDirectory = candidate;
      return candidate;
    }
  }

  throw new Error(
    `Could not locate the built site (apps/web/dist). Set ASSETS_DIR. Tried: ${candidates.slice(0, 8).join(", ")}`,
  );
};
