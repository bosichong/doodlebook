# Vercel + MongoDB Atlas 部署

與 Netlify 方案同源（共用 worker 核心 + MongoDB Atlas + GridFS），只換託管平台：靜態頁面 + 單一 Node.js 函式（`api/server.js`）承擔全部路由，`vercel.json` 的 rewrites 將全站轉發到函式。專案裡已帶 `vercel.json`、`worker/vercel/entry.ts` 和打包腳本，連上專案即可。

1. 在 [cloud.mongodb.com](https://cloud.mongodb.com) 建立 Atlas 叢集（與 Netlify 方案第 1 步相同：M0 免費、資料庫使用者、Network Access 放開 `0.0.0.0/0`），複製連線字串。

2. 在 Vercel 控制台 Add New → Project → Import an existing project → GitHub → 選 Doodlebook 專案。建置指令（含函式預打包）、發佈目錄、函式配置都由 `vercel.json` 決定，不用在介面改。

3. 專案設定 → Environment Variables 裡配置（`PUBLIC_APP_URL` 必須選 **Config** 類型——帶 `PUBLIC_` 框架前綴的變數不能用 Secret）：

   | 變數                   | 說明                                                             |
   | ---------------------- | ---------------------------------------------------------------- |
   | `MONGO_URI`            | Atlas 連線字串（`mongodb+srv://user:***@cluster.mongodb.net`）   |
   | `PUBLIC_APP_URL`       | 最終 https 位址（Config 類型）                                   |
   | `ADMIN_USERNAME`       | 管理後台使用者名（預設 `admin`）                                 |
   | `ADMIN_PASSWORD`       | 後台密碼（`openssl rand -base64 24` 生成）                       |
   | `EMAIL_ENCRYPTION_KEY` | 電子郵件加密金鑰（`openssl rand -base64 32` 生成，收稿後不要換） |

4. 新增自訂網域：Domains → Add Domain → 輸入網域 → Vercel 給出 DNS 記錄指引——在網域 DNS 商（Cloudflare 等）把 CNAME 指向 Vercel 給的 `xxx.vercel-dns-017.com`，代理狀態保持「僅 DNS」。生效後存取 `https://你的網域/api/health` 確認 `database`、`storage`、`configuration` 都是 `ok`，再到 `/admin/login` 登入。

5. 更新：`git push` 即可，Vercel 自動重建並部署，Atlas 和 GridFS 裡的資料不動。

踩坑說明（函式預打包、相對 URL、命名方法匯出等）見 [部署文件](../DEPLOYMENT.md) 的 Vercel 一節。
