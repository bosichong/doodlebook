# Docker 自架部署（自有伺服器 / NAS）

1. 在伺服器上 clone 專案並準備環境變數（只需要 Docker Engine + Compose v2，本機不必裝 Node/pnpm）：

   ```bash
   git clone https://github.com/bosichong/doodlebook.git
   cd doodlebook
   cp .env.server.example .env.production
   chmod 600 .env.production
   ```

   編輯 `.env.production`，至少填寫 `PUBLIC_APP_URL`（最終 HTTPS 位址）、`ADMIN_USERNAME`、`ADMIN_PASSWORD`、`EMAIL_ENCRYPTION_KEY`；不能保留 `replace-with-a-strong-password` 之類的範例值。兩個金鑰用以下指令分別產生：

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   ```

2. 建置並啟動：

   ```bash
   docker compose up -d --build
   docker compose logs -f doodlebook
   ```

   容器只監聽 `127.0.0.1:8787`，資料保存在命名卷 `doodlebook-data`（`/data/doodlebook.sqlite` 與 `/data/r2/`）。

3. 用 Caddy / Nginx 提供 HTTPS 反向代理，並把 `PUBLIC_APP_URL` 設為實際對外網域。Nginx 需傳遞 `Host`、`X-Forwarded-Proto`、`X-Forwarded-Host`、`X-Forwarded-For` 並設定 `client_max_body_size 64m`（否則備份匯入會 413）。範本內 `TRUST_PROXY=true` 適用於反代情境，直接把 8787 埠口暴露到公網時改成 `false`。

4. 驗證：`curl -s http://127.0.0.1:8787/api/health`；再用 `https://你的網域/admin/login` 登入。

5. 更新版本：`git pull` 後 `docker compose up -d --build`，SQLite migration 會在啟動時自動執行。

完整的環境變數、反向代理設定範例、備份、改密碼與 systemd 設定見 [自架部署](../SELF_HOSTING.md)。
