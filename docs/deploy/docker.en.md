# Docker self-hosting (your own server / NAS)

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

Full environment variables, reverse proxy samples, backups, password changes and systemd setup are in the [self-hosting docs](../SELF_HOSTING.md).

> Cloud host users in China (Aliyun ECS / Tencent Cloud CVM) should read the
> [cloud VPS deployment guide](./cloud-vps.md) instead (Chinese): security groups,
> Docker mirrors, a line-by-line config walkthrough and troubleshooting.
