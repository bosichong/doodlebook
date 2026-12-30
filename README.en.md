# Doodlebook

**Draw a little. Leave a memory.**

Languages: [简体中文](./README.md) | [English](./README.en.md) | [繁體中文](./README.zh-TW.md)

Doodlebook is a lightweight online drawing and replay guestbook. Visitors draw on a fixed canvas, undo and redo, then publish immediately with a message, nickname, email and optional personal website; others can like works and replay the whole drawing process at 2×/4×/8× speed.

Online demo: <https://suiyan.cc/draw/>

![Doodlebook online demo](./docs/doodlebook.png)

The project keeps the serverless Cloudflare Workers deployment and also supports Vercel, Netlify + MongoDB Atlas or Node.js self-hosting; local development and each hosted production environment use separate data.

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

### User flow

![Doodlebook user flow](./docs/user-flow.png)

### Admin flow

![Doodlebook admin flow](./docs/admin-flow.png)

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

Five ways to run for real, each with independent data; full steps for each method are in its dedicated guide:

| Method                  | Command / entry                | Storage                  | Best for                       | Full guide                                                                             |
| ----------------------- | ------------------------------ | ------------------------ | ------------------------------ | -------------------------------------------------------------------------------------- |
| Cloudflare Workers      | `pnpm deploy:production`       | Cloudflare D1 + R2       | Zero ops, auto scaling         | [Deployment guide](./docs/deploy/cloudflare-workers.en.md) (recommended)              |
| Vercel + MongoDB        | connect the repo to Vercel     | MongoDB Atlas + GridFS   | Zero ops, auto scaling         | [Deployment guide](./docs/deploy/vercel-mongo.en.md)                                  |
| Netlify + MongoDB       | connect the repo to Netlify    | MongoDB Atlas + GridFS   | No Cloudflare account needed   | [Deployment guide](./docs/deploy/netlify-mongo.en.md)                                 |
| Cloud VPS (Aliyun / Tencent) | source install, see cloud guide | `DATA_DIR` directory          | Cloud host users in China    | [Cloud VPS guide (source install)](./docs/deploy/cloud-vps.md) (Chinese; most detailed) |
| Node.js + systemd       | `pnpm start:server`            | Local `DATA_DIR`         | Linux hosts              | [Self-hosting guide](./docs/SELF_HOSTING.md)                                          |

Other languages: [简体中文](./docs/deploy/cloudflare-workers.md) · [繁體中文](./docs/deploy/cloudflare-workers.zh-TW.md)

Shared docs: [deployment overview](./docs/DEPLOYMENT.md) · [self-hosting](./docs/SELF_HOSTING.md)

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
- Node/self-hosted runs pending SQLite migrations automatically on startup.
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

## Contributors

[![Contributors](https://img.shields.io/github/contributors/bosichong/doodlebook?style=social)](https://github.com/bosichong/doodlebook/graphs/contributors)

Thanks to the developers who contributed code to this project (sorted by commits):

- [![bosichong](https://avatars.githubusercontent.com/u/22513703?s=48)](https://github.com/bosichong) — 77 commits
- [![liWanr](https://avatars.githubusercontent.com/u/114280055?s=48)](https://github.com/liWanr) — 3 commits

Project author **J.sky** — indie developer and author of the Suiyan blog.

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
- [Deployment overview](./docs/DEPLOYMENT.md)
- [Cloudflare Workers deployment](./docs/deploy/cloudflare-workers.en.md)
- [Vercel + MongoDB deployment](./docs/deploy/vercel-mongo.en.md)
- [Netlify + MongoDB deployment](./docs/deploy/netlify-mongo.en.md)
- [Self-hosting on your own server](./docs/SELF_HOSTING.md)
- [Security](./docs/SECURITY.md)
- [iframe embedding](./docs/EMBEDDING.md)
- [Backup and restore](./docs/BACKUP.md)
- [Dev tasks and verification log](./docs/CODEX_TASKS.md)
