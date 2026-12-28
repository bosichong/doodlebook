# Cloudflare Workers 部署（推薦）

前提：Cloudflare 帳號；使用自有網域時網域需已託管在 Cloudflare（Custom Domain 才會自動生效）。先準備程式碼與工具（Node.js 24+、pnpm 11+，沒有 pnpm 用 `corepack enable` 或 `npm i -g pnpm@11`）：

```bash
git clone https://github.com/bosichong/doodlebook.git
cd doodlebook
```

以下指令都在專案根目錄執行，`--env production` 指向生產資源，與本機資料互不影響。

1. 安裝相依套件並登入 Cloudflare（會開啟瀏覽器授權）：

   ```bash
   pnpm install
   pnpm dlx wrangler@4.34.0 login
   ```

2. 建立 D1 與 R2（各執行一次），記下 `d1 create` 輸出中的 `database_id`（UUID）：

   ```bash
   pnpm dlx wrangler@4.34.0 d1 create doodlebook
   pnpm dlx wrangler@4.34.0 r2 bucket create doodlebook
   ```

3. 修改專案根目錄的 `wrangler.jsonc`：頂層與 `env.production` 兩處 `database_id` 的佔位值 `00000000-0000-4000-8000-000000000001` 都換成第 2 步取得的真實 ID；`env.production.routes[0].pattern` 與 `PUBLIC_APP_URL` 改成你的網域（專案預設是作者的 `draw.suiyan.cc`，不改會預檢失敗）。沒有自有網域時：刪掉整個 `env.production.routes`，並把 `PUBLIC_APP_URL` 改成 `https://doodlebook-production.<你的子網域>.workers.dev`（首次部署後 Wrangler 輸出的實際位址）。

4. 初始化生產資料庫（先建表，再記錄 migration 版本，各做一次）：

   ```bash
   pnpm dlx wrangler@4.34.0 d1 execute doodlebook --remote --env production --file=database/schema.sql
   pnpm dlx wrangler@4.34.0 d1 migrations apply doodlebook --remote --env production
   ```

5. 產生並寫入金鑰（兩個值分別產生、不要混用；`EMAIL_ENCRYPTION_KEY` 開始收稿後不要更換）：

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   pnpm dlx wrangler@4.34.0 secret put ADMIN_PASSWORD --env production
   pnpm dlx wrangler@4.34.0 secret put EMAIL_ENCRYPTION_KEY --env production
   ```

6. 部署（自動建置頁面、預檢設定並發佈 Worker 與靜態資源）：

   ```bash
   pnpm deploy:production
   ```

7. 部署後驗證：`https://你的網域/api/health` 回傳 `"status":"ok"`；開啟 `/admin/login`，使用者名稱是 `wrangler.jsonc` 中的 `ADMIN_USERNAME`（預設 `admin`），密碼是第 5 步設定的，登入後發佈一條帶信箱的測試作品，確認圖片、回放與後台「檢視信箱」正常。

8. 可選：啟用 Turnstile（Cloudflare 建立 Site → Site Key 寫入 `wrangler.jsonc` 的 `env.production.vars.TURNSTILE_SITE_KEY` → `pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production` → 重新部署並在後台系統設定啟用）。

## 後續更新

改程式碼後重新執行 `pnpm deploy:production`，不會動資料庫資料、圖片與金鑰；新版本若新增 `database/migrations/*.sql`，先備份再 `d1 migrations apply`。

更多細節（目標資源、已知坑、本機驗證）見 [部署文件](../DEPLOYMENT.md)。
