# Vercel + MongoDB Atlas deployment

Same origin as the Netlify option (shared worker core + MongoDB Atlas + GridFS), only the hosting platform changes: static pages plus a single Node.js function (`api/server.js`) serving every route, with `vercel.json` rewrites forwarding the whole site to the function. `vercel.json`, `worker/vercel/entry.ts` and the bundling script ship in the repo, so connecting the repository is enough.

1. Create an Atlas cluster at [cloud.mongodb.com](https://cloud.mongodb.com) (same as the Netlify option step 1: M0 free tier, database user, Network Access open to `0.0.0.0/0`) and copy the connection string.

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

Pitfalls (function pre-bundling, relative URLs, named method exports) are documented in the Vercel section of [the deployment doc](../DEPLOYMENT.md).
