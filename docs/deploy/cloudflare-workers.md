# Cloudflare Workers 部署（推荐）

前提：Cloudflare 账号；使用自有域名时域名需已托管在 Cloudflare（Custom Domain 才会自动生效）。先准备代码和工具（Node.js 24+、pnpm 11+，没有 pnpm 用 `corepack enable` 或 `npm i -g pnpm@11`）：

```bash
git clone https://github.com/bosichong/doodlebook.git
cd doodlebook
```

以下命令都在仓库根目录运行，`--env production` 指向生产资源，与本地数据互不影响。

1. 安装依赖并登录 Cloudflare（会打开浏览器授权）：

   ```bash
   pnpm install
   pnpm dlx wrangler@4.34.0 login
   ```

2. 创建 D1 与 R2（各执行一次），记下 `d1 create` 输出里的 `database_id`（UUID）：

   ```bash
   pnpm dlx wrangler@4.34.0 d1 create doodlebook
   pnpm dlx wrangler@4.34.0 r2 bucket create doodlebook
   ```

3. 修改仓库根目录的 `wrangler.jsonc`：顶层和 `env.production` 两处 `database_id` 的占位值 `00000000-0000-4000-8000-000000000001` 都换成第 2 步拿到的真实 ID；`env.production.routes[0].pattern` 和 `PUBLIC_APP_URL` 改成你的域名（仓库里默认是作者的 `draw.suiyan.cc`，不改会预检失败）。没有自有域名时：删掉整个 `env.production.routes`，并把 `PUBLIC_APP_URL` 改成 `https://doodlebook-production.<你的子域>.workers.dev`（首次部署后 Wrangler 输出的实际地址）。

4. 初始化生产数据库（先建表，再记录 migration 版本，各做一次）：

   ```bash
   pnpm dlx wrangler@4.34.0 d1 execute doodlebook --remote --env production --file=database/schema.sql
   pnpm dlx wrangler@4.34.0 d1 migrations apply doodlebook --remote --env production
   ```

5. 生成并写入密钥（两个值分别生成、不要混用；`EMAIL_ENCRYPTION_KEY` 开始接收投稿后不要更换）：

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   pnpm dlx wrangler@4.34.0 secret put ADMIN_PASSWORD --env production
   pnpm dlx wrangler@4.34.0 secret put EMAIL_ENCRYPTION_KEY --env production
   ```

6. 部署（自动构建页面、预检配置并发布 Worker 与静态资源）：

   ```bash
   pnpm deploy:production
   ```

7. 部署后验证：`https://你的域名/api/health` 返回 `"status":"ok"`；打开 `/admin/login`，用户名是 `wrangler.jsonc` 中的 `ADMIN_USERNAME`（默认 `admin`），密码是第 5 步设置的，登录后发布一条带邮箱的测试作品，确认图片、回放和后台「查看邮箱」正常。

8. 可选：开启 Turnstile（Cloudflare 创建 Site → Site Key 写入 `wrangler.jsonc` 的 `env.production.vars.TURNSTILE_SITE_KEY` → `pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production` → 重新部署并在后台系统设置启用）。

## 后续更新

改代码后重新执行 `pnpm deploy:production`，不会动数据库数据、图片和密钥；新版本若新增 `database/migrations/*.sql`，先备份再 `d1 migrations apply`。

更多细节（目标资源、已知坑、本地验证）见 [部署文档](../DEPLOYMENT.md)。
