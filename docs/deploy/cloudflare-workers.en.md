# Cloudflare Workers deployment (recommended)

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

7. Verify: `https://your-domain/api/health` returns `"status":"ok"`; open `/admin/login` with the `ADMIN_USERNAME` from `wrangler.jsonc` (default `admin`) and the password from step 5, then publish a test work with an email and confirm the image, replay and the admin "view email" action all work.

8. Optional: enable Turnstile (create a Site on Cloudflare → put the Site Key into `env.production.vars.TURNSTILE_SITE_KEY` in `wrangler.jsonc` → `pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production` → redeploy and enable it in Admin settings).

## Updating later

Rerun `pnpm deploy:production` — data, images and secrets stay untouched. If a release adds `database/migrations/*.sql`, back up first and run `d1 migrations apply`.

Details (target resources, known pitfalls, local verification) are in the [deployment doc](../DEPLOYMENT.md).
