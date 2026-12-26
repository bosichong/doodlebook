// Routes handled by the Netlify function. Keep in sync with
// `assets.run_worker_first` in wrangler.jsonc (Cloudflare Worker).
export const NETLIFY_ROUTE_PATHS = [
  "/api/*",
  "/media/*",
  "/works/*",
  "/works",
  "/embed",
  "/embed/*",
  "/embed.js",
  "/embed-test",
  "/embed-test/*",
  "/admin",
  "/admin/*",
  "/",
  "/gallery",
  "/gallery/*",
  "/docs",
  "/docs/*",
  "/privacy",
  "/privacy/*",
];
