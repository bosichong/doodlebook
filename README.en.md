# Doodlebook

**Draw a little. Leave a memory.**

Languages: [简体中文](./README.md) | [English](./README.en.md) | [繁體中文](./README.zh-TW.md)

Doodlebook is a lightweight online drawing and replay guestbook. Visitors draw on a fixed canvas, undo and redo, then publish immediately with a message, nickname, email and optional personal website; others can like works and replay the whole drawing process at 2×/4×/8× speed.

The project keeps the serverless Cloudflare Workers deployment and also supports Vercel, Netlify + MongoDB Atlas, Docker or Node.js; local development and each hosted production environment use separate data.

Source code: <https://github.com/bosichong/doodlebook>

## Features

- Logical canvas defaults to 640 × 480 and is configurable in the admin panel; mouse, touch and stylus all use Pointer Events. Fingers can draw, and a stylus supports pressure (pressure changes stroke width) with basic palm rejection.
- Pen, eraser, black/white base colours plus a 56-colour palette grid, stroke width control, undo, redo, clear confirmation and keyboard shortcuts.
- Each stroke is one history command; drawing after undo trims the redo branch.
- Pen, eraser, undo, redo and clear events are recorded completely, with normalized coordinates.
- Standalone replay engine: Play, Pause, Restart, scrubbing, 2×/4×/8×.
- Replay renders directly from the recorded drawing events; legacy snapshots remain readable.
- The IndexedDB draft auto-saves the drawing, message, nickname, email and website and restores them after refresh. Publishing clears only the drawing and message; nickname, email and website are kept for the next work.
- Publishing generates only the PNG original and a 480 px WebP thumbnail.
- Responsive masonry grid, cursor pagination, standalone work detail page, autoplay replay and comment area.
- Works can be liked from the list and the detail page; each IP counts once per work.
- The gallery and detail page show a round author avatar: works with an email load a Gravatar-compatible avatar from the email hash (cravatar.cn, automatic fallback), while works without an email get a coloured initial avatar from the nickname. Email is now optional.
- Publishing has no title field — nickname and message are the work content.
- The Worker injects per-work Open Graph / Twitter Card metadata without requiring crawlers to run JavaScript.
- Cloudflare D1 metadata, R2 files, AES-GCM email encryption, server-side Turnstile verification.
- Fixed-window D1 rate limits for submissions and likes; existing admin sessions are invalidated after a password change.
- Admin panel: username/password login, hide/restore/delete works, edit messages, settings, stats, audit logs, R2 cleanup retry.
- Admin "Default language" can follow the browser or force Simplified Chinese / Traditional Chinese / English; a visitor's own choice always wins.
- Admin "Works shown in gallery" defaults to 9 and controls how many works load in the gallery and the home "Latest doodles" preview.
- Official `embed.js` one-liner embedding, an in-admin embed config page with live preview of all three modes, and `full` / `canvas` / `gallery` iframe modes.
- Work detail page "Share code": generates a pure-iframe replay embed snippet that auto-plays when pasted into a blog, a markdown document or anywhere HTML is supported; the frame sizes itself with CSS and scales with the viewport.
- The embed script validates postMessage safely and auto-resizes height; the site uses a single universal theme (works on light/dark/coloured backgrounds) with configurable accent and border colours.
- Home, gallery and footer copy can be edited in the admin panel; forms are prefilled with the currently effective built-in copy in your language.
- Instant switching between English, Simplified Chinese and Traditional Chinese, with automatic browser language detection and a locally remembered choice.

## Tech stack

- Astro 7 + TypeScript
- Native HTML Canvas 2D, Pointer Events, IndexedDB, Clipboard API
- Cloudflare Workers + Workers Static Assets
- Cloudflare D1 + R2 + Turnstile + Access
- Alternative backends: Vercel Functions, Netlify Functions + MongoDB Atlas (documents + GridFS)
- pnpm workspace
- Vitest + Playwright
- ESLint + Prettier

## Quick start

Requires Node.js 24+ and pnpm 11+; without pnpm run `corepack enable` (or `npm i -g pnpm@11`). All commands below run from the repo root (`doodlebook/`):

```bash
git clone https://github.com/bosichong/doodlebook.git
cd doodlebook
pnpm install
pnpm local:start
```

`pnpm local:start` (equivalent to `pnpm dev`) builds Astro first and then starts a complete local Worker:

- App: `http://127.0.0.1:8787`
- Local D1: `.wrangler/dev/doodlebook.sqlite`
- Local R2: `.wrangler/dev/r2/`
- Local admin: `http://127.0.0.1:8787/admin`

The local database uses Node's built-in SQLite and R2 is emulated on the filesystem, so drawing, publishing, replaying and admin operations all work without a Cloudflare account.
The default local admin account is `admin / admin`; sign in at `/admin/login` to manage works, messages and system settings.
Local data lives entirely under `.wrangler/dev/`; it never reads or writes the online production D1/R2 and is not synced to production.

To access from a container, LAN or port forward, listen on all interfaces:

```bash
LOCAL_HOST=0.0.0.0 PORT=8787 pnpm local:start
```

Local runtime options:

- `LOCAL_HOST`: listen address, default `127.0.0.1`
- `PORT`: listen port, default `8787`
- `ADMIN_USERNAME`: admin username, default `admin`
- `ADMIN_PASSWORD`: admin password, local default `admin`
- `PUBLIC_APP_URL`: optional; when empty the current browser origin is used

You can also verify local SQLite/R2, static assets and the full admin flow without opening a port:

```bash
pnpm local:smoke
```

For Astro HMR, run these in two terminals:

```bash
pnpm dev:worker
pnpm dev:web
```

The Astro dev server listens on `http://127.0.0.1:4321` and proxies `/api` and `/media` to the Worker.

## Production deployment

Five ways to run for real, each with independent data:

| Method                  | Command / entry                | Storage                  | Best for                       |
| ----------------------- | ------------------------------ | ------------------------ | ------------------------------ |
| Cloudflare Workers      | `pnpm deploy:production`       | Cloudflare D1 + R2       | Zero ops, auto scaling         |
| Vercel + MongoDB        | connect the repo to Vercel     | MongoDB Atlas + GridFS   | Zero ops, auto scaling         |
| Netlify + MongoDB       | connect the repo to Netlify    | MongoDB Atlas + GridFS   | No Cloudflare account needed   |
| Self-hosted with Docker | `docker compose up -d --build` | Volume `doodlebook-data` | VPS, dedicated servers, NAS    |
| Node.js + systemd       | `pnpm start:server`            | Local `DATA_DIR`         | Linux hosts without containers |

### Option 1: Cloudflare Workers (recommended)

Prerequisites: a Cloudflare account; with your own domain it must already be on Cloudflare (Custom Domains only work then). Prepare the code and tools first (Node.js 24+, pnpm 11+; without pnpm run `corepack enable` or `npm i -g pnpm@11`):

```bash
git clone https://github.com/bosichong/doodlebook.git
cd doodlebook
```

Run the rest from the repo root — `--env production` targets production resources and never touches local data.

1. Install dependencies and sign in to Cloudflare (opens a browser for authorization):

   ```bash
   pnpm install
   pnpm dlx wrangler@4.34.0 login
   ```

2. Create D1 and R2 (once each) and note the `database_id` (UUID) printed by `d1 create`:

   ```bash
   pnpm dlx wrangler@4.34.0 d1 create doodlebook
   pnpm dlx wrangler@4.34.0 r2 bucket create doodlebook
   ```

3. Edit `wrangler.jsonc` in the repo root: replace the placeholder `00000000-0000-4000-8000-000000000001` in both `database_id` entries (top level and `env.production`) with the real ID from step 2, and change `env.production.routes[0].pattern` and `PUBLIC_APP_URL` to your domain (the repo defaults to the author's `draw.suiyan.cc`; leaving it fails the preflight check). Without your own domain: delete `env.production.routes` entirely and set `PUBLIC_APP_URL` to `https://doodlebook-production.<your-subdomain>.workers.dev` (the address Wrangler prints on the first deploy).

4. Initialize the production database (create tables once, then record migration versions):

   ```bash
   pnpm dlx wrangler@4.34.0 d1 execute doodlebook --remote --env production --file=database/schema.sql
   pnpm dlx wrangler@4.34.0 d1 migrations apply doodlebook --remote --env production
   ```

5. Generate and store the secrets (generate them separately, never reuse; do not change `EMAIL_ENCRYPTION_KEY` once submissions start arriving):

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   pnpm dlx wrangler@4.34.0 secret put ADMIN_PASSWORD --env production
   pnpm dlx wrangler@4.34.0 secret put EMAIL_ENCRYPTION_KEY --env production
   ```

6. Deploy (builds pages, runs the config preflight and publishes the Worker plus static assets):

   ```bash
   pnpm deploy:production
   ```

7. Verify: `https://your-domain/api/health` returns `"status":"ok"`; open `/admin/login` with the `ADMIN_USERNAME` from `wrangler.jsonc` (default `admin`) and the password from step 5, then publish a test work with an email and confirm the image, replay and the admin “view email” action all work.

8. Optional: enable Turnstile (create a Site on Cloudflare → put the Site Key into `env.production.vars.TURNSTILE_SITE_KEY` in `wrangler.jsonc` → `pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production` → redeploy and enable it in Admin settings).

Updating later: rerun `pnpm deploy:production` — data, images and secrets stay untouched. If a release adds `database/migrations/*.sql`, back up first and run `d1 migrations apply`. See the
[deployment docs](./docs/DEPLOYMENT.md) for details.

### Option 2: Netlify + MongoDB Atlas

For when you have no Cloudflare account (or R2 activation fails) and do not want to run a server: static pages are hosted by Netlify, the API runs as one function (`netlify/functions/server.ts`), metadata lives in MongoDB Atlas and images in GridFS. `netlify.toml` ships in the repo, so connecting the repository is enough.

1. Sign up at [cloud.mongodb.com](https://cloud.mongodb.com), create a free M0 cluster, add a database user with readWrite on the `doodlebook` database, and allow network access from `0.0.0.0/0` (Netlify function egress IPs vary). Copy the connection string.

2. In Netlify choose Add new site → Import an existing project → GitHub → the Doodlebook repository. The build command `pnpm build`, publish directory `apps/web/dist`, functions directory and `included_files` all come from `netlify.toml`; Netlify installs pnpm automatically.

3. Under Site configuration → Environment variables set:

   | Variable               | Notes                                                                                    |
   | ---------------------- | ---------------------------------------------------------------------------------------- |
   | `MONGO_URI`            | Atlas connection string (`mongodb+srv://user:pass@cluster.mongodb.net`)                  |
   | `PUBLIC_APP_URL`       | Final https address, e.g. `https://your-site.netlify.app`                                |
   | `ADMIN_USERNAME`       | Admin username (default `admin`)                                                         |
   | `ADMIN_PASSWORD`       | Admin password (`openssl rand -base64 24`)                                               |
   | `EMAIL_ENCRYPTION_KEY` | Email encryption key (`openssl rand -base64 32`; keep it stable once submissions arrive) |

   Optional: `MONGO_DB` (default `doodlebook`), `MONGO_GRIDFS_BUCKET` (default `doodlebook`), `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`, `EMBED_ALLOWED_ORIGINS`, `PUBLIC_API_ALLOWED_ORIGINS`, `STATS_UTC_OFFSET_MINUTES`, `PUBLIC_SUBMISSION_RATE_LIMIT`, `PUBLIC_LIKE_RATE_LIMIT`.

4. Redeploy once after saving the variables, then check `https://your-domain/api/health` reports `database`, `storage` and `configuration` as `ok`, and log in at `/admin/login`.

5. Updates are just `git push`: Netlify rebuilds and redeploys, data in Atlas and GridFS stays untouched.

Limits: Netlify functions buffer requests and responses up to 6 MB, so backup export/import and very large submissions must stay under that (Cloudflare and self-hosting are roomier). To try this path locally without a Netlify account: `docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7`, then `MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local` (listens on 8788).

### Option 3: Vercel + MongoDB Atlas

Same origin as the Netlify option (shared worker core + MongoDB Atlas + GridFS), only the hosting platform changes: static pages plus a single Node.js function (`api/server.js`) serving every route, with `vercel.json` rewrites forwarding the whole site to the function. `vercel.json`, `worker/vercel/entry.ts` and the bundling script ship in the repo, so connecting the repository is enough.

1. Create an Atlas cluster at [cloud.mongodb.com](https://cloud.mongodb.com) (same as Netlify option step 1: M0 free tier, database user, Network Access open to `0.0.0.0/0`) and copy the connection string.

2. In the Vercel dashboard: Add New → Project → Import an existing project → GitHub → pick the Doodlebook repository. The build command (including function pre-bundling), publish directory and function config all come from `vercel.json`.

3. Configure environment variables (Project settings → Environment Variables). `PUBLIC_APP_URL` must be **Config** type — variables with a `PUBLIC_` framework prefix cannot be saved as Secret:

   | Variable               | Type   | Notes                                                                                    |
   | ---------------------- | ------ | ---------------------------------------------------------------------------------------- |
   | `MONGO_URI`            | Secret | Atlas connection string (`mongodb+srv://user:***@…`)                                     |
   | `PUBLIC_APP_URL`       | Config | final https address                                                                      |
   | `ADMIN_USERNAME`       | Secret | admin username (default `admin`)                                                         |
   | `ADMIN_PASSWORD`       | Secret | admin password (`openssl rand -base64 24`)                                               |
   | `EMAIL_ENCRYPTION_KEY` | Secret | email encryption key (`openssl rand -base64 32`, never swap after receiving submissions) |

4. Add a custom domain: Domains → Add Domain → enter the domain → Vercel prints DNS instructions — point the CNAME at the `xxx.vercel-dns-017.com` value Vercel gives you (one per project) in your DNS provider (Cloudflare etc.), proxy status "DNS only". Once live, check `https://your-domain/api/health` reports `"status":"ok"`, then log in at `/admin/login`.

5. Updates are just `git push`: Vercel rebuilds and redeploys, data in Atlas and GridFS stays untouched.

Pitfalls (function pre-bundling, relative URLs, named method exports) are documented in the Vercel section of [the deployment doc](./docs/DEPLOYMENT.md).

### Option 4: Docker self-hosting (your own server / NAS)

1. Clone the repo on the server and prepare environment variables (only Docker Engine + Compose v2 required, no local Node/pnpm needed):

   ```bash
   git clone https://github.com/bosichong/doodlebook.git
   cd doodlebook
   cp .env.server.example .env.production
   chmod 600 .env.production
   ```

   Edit `.env.production` and fill in at least `PUBLIC_APP_URL` (final HTTPS URL), `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `EMAIL_ENCRYPTION_KEY`; placeholder values such as `replace-with-a-strong-password` must be replaced. Generate the two keys separately:

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   ```

2. Build and start:

   ```bash
   docker compose up -d --build
   docker compose logs -f doodlebook
   ```

   The container listens on `127.0.0.1:8787` only; data lives in the named volume `doodlebook-data` (`/data/doodlebook.sqlite` and `/data/r2/`).

3. Put Caddy or Nginx in front for HTTPS, and set `PUBLIC_APP_URL` to the public URL. Nginx must forward `Host`, `X-Forwarded-Proto`, `X-Forwarded-Host` and `X-Forwarded-For`, and set `client_max_body_size 64m` (otherwise backup import returns 413). The template ships `TRUST_PROXY=true` for reverse proxies; set it to `false` if you expose port 8787 directly to the internet.

4. Verify: `curl -s http://127.0.0.1:8787/api/health`, then sign in at `https://your-domain/admin/login`.

5. Update: `git pull` then `docker compose up -d --build`; SQLite migrations run automatically on startup.

Full environment variables, reverse proxy samples, backups, password changes and systemd setup are in the
[self-hosting docs](./docs/SELF_HOSTING.md).

## Common commands

```bash
pnpm dev             # build and start the full local app
pnpm local:start     # same, explicit local deployment entry
pnpm local:reset     # delete and regenerate local SQLite and R2 mock data
pnpm local:smoke     # no-port local asset refresh and full publish/admin flow check
pnpm netlify:local   # run the Netlify-style server locally (MongoDB backend, port 8788)
pnpm dev:web         # Astro dev server
pnpm dev:worker      # Node/Workers fetch local adapter
pnpm dev:wrangler    # Wrangler/Workerd local emulation
pnpm build           # Astro static build
pnpm start:server    # start the Node.js self-hosted production server
pnpm deploy:production # build and deploy to Cloudflare production
pnpm typecheck       # TypeScript check across all sources and tests
pnpm lint            # ESLint
pnpm format          # Prettier write
pnpm format:check    # Prettier check
pnpm test            # Vitest unit and integration tests
pnpm test:e2e        # Playwright end-to-end tests
pnpm check           # format, lint, types, tests, build
```

## Pages

| Path                  | Description                                                            |
| --------------------- | ---------------------------------------------------------------------- |
| `/`                   | Drawing workbench and gallery                                          |
| `/gallery`            | Full masonry gallery                                                   |
| `/docs`               | Visitor help documentation (user docs)                                 |
| `/docs/admin`         | Install, deployment, embedding and admin docs (admin docs)             |
| `/works/:id`          | Work detail, share actions and replay                                  |
| `/embed`              | Signed-in embed config and code generator page                         |
| `/embed?mode=full`    | Workbench + guestbook embed mode                                       |
| `/embed?mode=canvas`  | Canvas-only embed mode                                                 |
| `/embed?mode=gallery` | Guestbook-only embed mode                                              |
| `/embed-test`         | In-repo iframe / postMessage integration test page                     |
| `/admin`              | Admin panel (Access-protected in production, open locally)             |
| `/admin/login`        | Admin username/password login                                          |
| `/privacy`            | Privacy notes                                                          |
| `/about`              | Board site intro (project, author and changelog live in Admin → About) |

## API

- `GET /api/config`
- `GET /api/works`
- `POST /api/works`
- `GET /api/works/:id`
- `GET /api/works/:id/recording`
- `GET|PATCH /api/admin/works`
- `PATCH|DELETE /api/admin/works/:id`
- `GET|PATCH /api/admin/settings`
- `GET /api/admin/logs`
- `POST /api/admin/cleanup/retry`
- `GET /api/admin/stats`

See [API.md](./docs/API.md) for the full protocol.

## Project structure

```text
.
├── apps/web/              # Astro pages, components and browser features
├── packages/
│   ├── data-model/        # drawing events, replay state, API types and validation
│   ├── drawing-engine/    # canvas rendering, history, drafts and export
│   ├── replay-engine/     # replay control, seeking and legacy snapshot support
│   ├── share-card/        # clipboard helpers and legacy share-card rendering
│   └── shared/            # project constants and input text validation
├── worker/                # Worker routes, services, security and local emulation
├── database/              # full D1 schema SQL
├── tests/                 # unit / integration / e2e
├── docs/                  # full project documentation
└── wrangler.jsonc         # single Worker deployment config
```

## Environment variables

- Frontend public variable template: `.env.example`
- Worker local secrets template: `.dev.vars.example`
- Non-secret Worker vars: `wrangler.jsonc`
- Production secrets: `wrangler secret put`

`.dev.vars`, `.env` and local `.wrangler/` data are not committed.

## Local vs production data isolation

- Local deployment (`pnpm local:start`) only uses `.wrangler/dev/doodlebook.sqlite` and
  `.wrangler/dev/r2/` through the local adapter; it never calls production D1/R2.
- Docker/Node runs pending SQLite migrations automatically on startup.
- Online production (`pnpm deploy:production`) explicitly uses `--env production`, connecting to
  the remote D1/R2 bound in `wrangler.jsonc` for the production environment.
- Netlify production writes to MongoDB Atlas (the `MONGO_DB` database), separate from D1/R2 and local data.
- `pnpm netlify:local` uses its own database on the local MongoDB; drop it once you are done testing.
- Local works, images and settings are never uploaded to production; production data is never downloaded locally.
- `.wrangler/`, `*.sqlite*`, `backups/` and local env files are ignored by `.gitignore`,
  so local deployment data is not pushed to GitHub.

## Tests

Current automated coverage:

- Canvas coordinates, smooth rendering, pen, eraser, undo, redo, clear, draft recovery.
- Event serialization, replay state consistency, playback controls, speeds, seeking, 50-operation snapshots.
- Share card CJK line breaking and edge truncation.
- AES-GCM email encryption, admin session cookies, Turnstile, optional Cloudflare Access JWT compatibility.
- Publishing works, D1/R2 linking, email isolation, cursor pagination, hiding, restoring, deleting.
- Partial upload failures, D1 write failures, R2 delete failures and cleanup retries.
- Dynamic work Open Graph HTML.
- Playwright covers drawing, drafts, publishing, replay, iframe modes and admin operations.
- i18n tests cover all three languages, persisted preference, API error copy and share-card parameters.

See [CODEX_TASKS.md](./docs/CODEX_TASKS.md) for details.

## Author

**J.sky** — indie developer and author of the Suiyan blog.

- Blog: <https://suiyan.cc/>
- GitHub: <https://github.com/bosichong>
- Mastodon: <https://mastodon.social/@J_sky>
- Email: <285911@gmail.com>

## Support

If this little site made you smile, feel free to buy me a coffee — or top up the food budget for the four-legged eating machine at home.
Every tip helps keep me from moonlighting as a delivery rider. Thanks a million, and may your code never throw and your breaks never get caught!

![Sponsor QR code](./apps/web/public/images/reward.jpg)

The corresponding place on the site is the admin “About” panel.

## Docs

- [Product requirements](./docs/PRD.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Data model](./docs/DATA_MODEL.md)
- [API](./docs/API.md)
- [Deployment](./docs/DEPLOYMENT.md)
- [Self-hosting and Docker](./docs/SELF_HOSTING.md)
- [Security](./docs/SECURITY.md)
- [iframe embedding](./docs/EMBEDDING.md)
- [Backup and restore](./docs/BACKUP.md)
- [Dev tasks and verification log](./docs/CODEX_TASKS.md)
