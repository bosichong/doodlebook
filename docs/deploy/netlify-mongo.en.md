# Netlify + MongoDB Atlas deployment

For when you have no Cloudflare account (or R2 activation fails) and do not want to run a server: static pages are hosted by Netlify, the API runs as one function (`netlify/functions/server.ts`), metadata lives in MongoDB Atlas and images in GridFS. `netlify.toml` ships in the repo, so connecting the repository is enough.

1. Sign up at [cloud.mongodb.com](https://cloud.mongodb.com), create a free M0 cluster, add a database user with readWrite on the `doodlebook` database, and allow network access from `0.0.0.0/0` (Netlify function egress IPs vary). Copy the connection string.

2. In Netlify choose Add new site → Import an existing project → GitHub → the Doodlebook repository. The build command, publish directory `apps/web/dist`, functions directory and `included_files` all come from `netlify.toml`; Netlify installs pnpm automatically. Pitfall notes (function pre-bundling) are in the [deployment doc](../DEPLOYMENT.md).

3. Under Site configuration → Environment variables set:

   | Variable               | Notes                                                                                    |
   | ---------------------- | ---------------------------------------------------------------------------------------- |
   | `MONGO_URI`            | Atlas connection string (`mongodb+srv://user:***@cluster.mongodb.net`)                  |
   | `PUBLIC_APP_URL`       | Final https address, e.g. `https://your-site.netlify.app`                                |
   | `ADMIN_USERNAME`       | Admin username (default `admin`)                                                         |
   | `ADMIN_PASSWORD`       | Admin password (`openssl rand -base64 24`)                                               |
   | `EMAIL_ENCRYPTION_KEY` | Email encryption key (`openssl rand -base64 32`; keep it stable once submissions arrive) |

   Optional: `MONGO_DB` (default `doodlebook`), `MONGO_GRIDFS_BUCKET` (default `doodlebook`), `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`, `EMBED_ALLOWED_ORIGINS`, `PUBLIC_API_ALLOWED_ORIGINS`, `STATS_UTC_OFFSET_MINUTES`, `PUBLIC_SUBMISSION_RATE_LIMIT`, `PUBLIC_LIKE_RATE_LIMIT`.

4. Redeploy once after saving the variables, then check `https://your-domain/api/health` reports `database`, `storage` and `configuration` as `ok`, and log in at `/admin/login`. By default "standalone site pages" are off — `/` and `/gallery` return 404; enable them in Admin settings → Standalone site pages to browse; embedding uses `/embed?mode=canvas|gallery|full`.

5. Updates are just `git push`: Netlify rebuilds and redeploys, data in Atlas and GridFS stays untouched.

## Limits

Netlify functions buffer requests and responses up to 6 MB, so backup export/import and very large submissions must stay under that (Cloudflare and self-hosting are roomier). To try this path locally without a Netlify account: `docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7`, then `MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local` (listens on 8788).
