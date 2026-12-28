# Netlify + MongoDB Atlas 部署

適合沒有 Cloudflare 帳號／R2 開不通，又不想自己維護伺服器的情境：靜態頁面託管在 Netlify，介面由單一函式（`netlify/functions/server.ts`）承擔，資料存在 MongoDB Atlas，圖片走 GridFS。專案裡已帶 `netlify.toml`，連上專案即可。

1. 在 [cloud.mongodb.com](https://cloud.mongodb.com) 註冊，建立免費的 M0 叢集；新增資料庫使用者（對 `doodlebook` 庫有讀寫權限）；Network Access 先放開 `0.0.0.0/0`（Netlify 函式出口 IP 不固定）。複製連線字串。

2. Netlify 控制台 Add new site → Import an existing project → GitHub → 選 Doodlebook 專案。建置指令、發佈目錄 `apps/web/dist`、函式目錄和 `included_files` 都由 `netlify.toml` 決定，Netlify 會自動安裝 pnpm。踩坑說明見 [部署文件](../DEPLOYMENT.md)。

3. 站點設定 → Environment variables 裡設定：

   | 變數                   | 說明                                                               |
   | ---------------------- | ------------------------------------------------------------------ |
   | `MONGO_URI`            | Atlas 連線字串（`mongodb+srv://user:***@cluster.mongodb.net`）    |
   | `PUBLIC_APP_URL`       | 最終 https 網址，例如 `https://你的站點.netlify.app`               |
   | `ADMIN_USERNAME`       | 後台使用者名稱（預設 `admin`）                                     |
   | `ADMIN_PASSWORD`       | 後台密碼（`openssl rand -base64 24` 產生）                         |
   | `EMAIL_ENCRYPTION_KEY` | 電子郵件加密密鑰（`openssl rand -base64 32` 產生，收稿後不要更換） |

   選填：`MONGO_DB`（預設 `doodlebook`）、`MONGO_GRIDFS_BUCKET`（預設 `doodlebook`）、`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`、`EMBED_ALLOWED_ORIGINS`、`PUBLIC_API_ALLOWED_ORIGINS`、`STATS_UTC_OFFSET_MINUTES`、`PUBLIC_SUBMISSION_RATE_LIMIT`、`PUBLIC_LIKE_RATE_LIMIT`。

4. 儲存後重新部署一次；開啟 `https://你的網域/api/health` 確認 `database`、`storage`、`configuration` 都是 `ok`，再到 `/admin/login` 登入。預設「獨立站點頁面」關閉——`/` 和 `/gallery` 會回傳 404，登入後台在「設定 → 獨立站點頁面」打開即可存取；嵌入用 `/embed?mode=canvas|gallery|full`。

5. 更新：`git push` 即可，Netlify 自動重建並部署，Atlas 和 GridFS 裡的資料不動。

## 限制

Netlify 函式請求/回應緩衝上限 6 MB，備份匯出/匯入和超大的投稿要控制在這個範圍內（Cloudflare 和自架更寬鬆）。想不註冊 Netlify 先在本地驗證這套：`docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7`，然後 `MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local`（監聽 8788）。
