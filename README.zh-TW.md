# Doodlebook

**Draw a little. Leave a memory.**

語言：[简体中文](./README.md) | [English](./README.en.md) | [繁體中文](./README.zh-TW.md)

Doodlebook 是一個輕量的線上繪畫與回放留言簿。訪客可以在固定畫布上繪畫、復原和重做，填寫留言、暱稱、電子郵件與選填的個人網址後立即公開；其他人可以按讚，並以 2×/4×/8× 速度回放創作過程。

專案保留 Cloudflare Workers 的無伺服器部署方式，也支援 Vercel、Netlify + MongoDB Atlas、Docker 或
Node.js 部署；本地開發、各自託管平台的生產環境使用相互獨立的資料。

專案原始碼：<https://github.com/bosichong/doodlebook>

## 功能

- 邏輯畫布預設 640 × 480，可在後台修改；滑鼠、觸控與觸控筆統一使用 Pointer Events。手指可作畫，觸控筆支援壓感（壓力改變線寬）與基本的防手掌誤觸。
- 畫筆、橡皮擦、黑／白基本色與 56 色網格色板、粗細控制、復原、重做、清除確認與快速鍵。
- 一筆作為一條歷史指令；復原後繼續繪畫會裁掉重做分支。
- 完整記錄畫筆、橡皮擦、復原、重做和清除事件，並儲存歸一化座標。
- 獨立回放引擎：Play、Pause、Restart、拖動進度、2×/4×/8×。
- 回放直接使用繪畫事件模擬繪製；舊版本快照仍可相容讀取。
- IndexedDB 草稿自動儲存繪畫、留言、暱稱、電子郵件與網址；重新整理可還原，發佈成功後只清除繪畫和留言，暱稱、電子郵件與網址繼續保留。
- 發佈時只產生 PNG 原圖與 480 px WebP 縮圖。
- 響應式瀑布流、游標分頁、獨立作品詳情頁、預設自動回放與留言區。
- 作品列表與詳情頁皆支援直接按讚，每個 IP 對同一作品只計一次。
- 列表與詳情頁顯示作者圓形頭像：填了電子郵件的作品依電子郵件雜湊讀取 Gravatar 相容頭像（cravatar.cn，失敗自動回退），沒填則用暱稱首字母產生彩色圓形頭像；電子郵件改為選填。
- 發佈流程不包含標題，以暱稱與留言作為作品內容。
- Worker 注入作品級 Open Graph / Twitter Card 中繼資料，不依賴爬蟲執行 JavaScript。
- Cloudflare D1 中繼資料、R2 檔案、電子郵件 AES-GCM 加密、Turnstile 伺服器端驗證。
- 投稿與按讚使用 D1 固定視窗限流；管理員改密後既有會話自動失效。
- 管理後台：使用者名稱／密碼登入、作品隱藏／恢復／刪除、留言編輯、設定、統計、稽核日誌、R2 清理重試。
- 後台「預設語言」可設為跟隨瀏覽器，或固定為簡體中文 / 繁體中文 / English；訪客手動選過的語言始終優先。
- 後台「作品廣場預設顯示個數」預設 9，控制作品廣場與首頁「最新塗鴉」每次載入的作品數量。
- 官方 `embed.js` 一段程式碼嵌入、後台內建三模式即時預覽的嵌入設定頁，以及 `full` / `canvas` / `gallery` iframe 模式。
- 作品詳情頁「分享程式碼」：產生一段純 iframe 回放嵌入程式碼，貼到部落格、markdown 文件等任何支援 HTML 的位置即可自動播放；畫面寬高全走 CSS，隨視口縮放。
- 嵌入腳本支援安全的 postMessage 驗證與自動高度；網站為單一通用主題（明／暗／彩色背景通用），主色與邊線色可在後台設定。
- 首頁、作品廣場和頁尾的通用文案可在後台直接修改；表單會預填目前生效的內建多語文案。
- English、简体中文、繁體中文即時切換，自動辨識瀏覽器語言並在本機記住選擇。

## 技術棧

- Astro 7 + TypeScript
- 原生 HTML Canvas 2D、Pointer Events、IndexedDB、Clipboard API
- Cloudflare Workers + Workers Static Assets
- Cloudflare D1 + R2 + Turnstile + Access
- 可選部署後端：Vercel Functions、Netlify Functions + MongoDB Atlas（文件 + GridFS）
- pnpm workspace
- Vitest + Playwright
- ESLint + Prettier

## 快速開始

需要 Node.js 24+ 和 pnpm 11+；沒有 pnpm 時執行 `corepack enable`（或 `npm i -g pnpm@11`）。以下指令都在專案根目錄（`doodlebook/`）執行：

```bash
git clone https://github.com/bosichong/doodlebook.git
cd doodlebook
pnpm install
pnpm local:start
```

`pnpm local:start`（與 `pnpm dev` 相同）會先建置 Astro，再啟動完整的本機 Worker：

- 應用：`http://127.0.0.1:8787`
- 本機 D1：`.wrangler/dev/doodlebook.sqlite`
- 本機 R2：`.wrangler/dev/r2/`
- 本機管理後台：`http://127.0.0.1:8787/admin`

本機資料庫使用 Node 內建 SQLite，R2 以檔案系統模擬；不需要 Cloudflare 帳號即可完成繪畫、發佈、回放與管理操作。
本機模式預設管理員帳號為 `admin / admin`，透過 `/admin/login` 登入後管理作品、留言與系統設定。
本機資料完全位於 `.wrangler/dev/`，不會讀寫線上生產環境的 D1/R2，也不會自動同步到生產。

需要從容器、區域網路或連接埠轉送存取時，監聽所有網卡：

```bash
LOCAL_HOST=0.0.0.0 PORT=8787 pnpm local:start
```

本機執行參數：

- `LOCAL_HOST`：監聽位址，預設 `127.0.0.1`
- `PORT`：監聽連接埠，預設 `8787`
- `ADMIN_USERNAME`：管理員使用者名稱，預設 `admin`
- `ADMIN_PASSWORD`：管理員密碼，本機預設 `admin`
- `PUBLIC_APP_URL`：選填；留空時自動使用瀏覽器目前存取位址

不啟動連接埠也可以驗證本機 SQLite/R2、靜態資源與完整管理流程：

```bash
pnpm local:smoke
```

需要 Astro HMR 時，可在兩個終端機分別執行：

```bash
pnpm dev:worker
pnpm dev:web
```

Astro 開發伺服器監聽 `http://127.0.0.1:4321`，並將 `/api`、`/media` 代理到 Worker。

## 生產部署

五種正式執行方式，資料彼此獨立：

| 方式                | 指令 / 入口                    | 儲存                         | 適用場景              |
| ------------------- | ------------------------------ | ---------------------------- | --------------------- |
| Cloudflare Workers  | `pnpm deploy:production`       | Cloudflare D1 + R2           | 免維運、自動擴展      |
| Vercel + MongoDB    | 連接專案到 Vercel              | MongoDB Atlas（文件+GridFS） | 免維運、自動擴展      |
| Netlify + MongoDB   | 連接專案到 Netlify             | MongoDB Atlas（文件+GridFS） | 不用 Cloudflare 帳號  |
| 自有伺服器 + Docker | `docker compose up -d --build` | 命名卷 `doodlebook-data`     | VPS、獨立伺服器、NAS  |
| Node.js + systemd   | `pnpm start:server`            | `DATA_DIR` 本機目錄          | 不用容器的 Linux 主機 |

### 方案一：Cloudflare Workers（推薦）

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

後續更新：改程式碼後重新執行 `pnpm deploy:production`，不會動資料庫資料、圖片與金鑰；新版本若新增 `database/migrations/*.sql`，先備份再 `d1 migrations apply`。完整說明見
[部署文件](./docs/DEPLOYMENT.md)。

### 方案二：Netlify + MongoDB Atlas

適合沒有 Cloudflare 帳號／R2 開不通，又不想自己維護伺服器的情境：靜態頁面託管在 Netlify，介面由單一函式（`netlify/functions/server.ts`）承擔，資料存在 MongoDB Atlas，圖片走 GridFS。專案裡已帶 `netlify.toml`，連上專案即可。

1. 在 [cloud.mongodb.com](https://cloud.mongodb.com) 註冊，建立免費的 M0 叢集；新增資料庫使用者（對 `doodlebook` 庫有讀寫權限）；Network Access 先放開 `0.0.0.0/0`（Netlify 函式出口 IP 不固定）。複製連線字串。

2. Netlify 控制台 Add new site → Import an existing project → GitHub → 選 Doodlebook 專案。建置指令 `pnpm build`、發佈目錄 `apps/web/dist`、函式目錄和 `included_files` 都由 `netlify.toml` 決定，Netlify 會自動安裝 pnpm。

3. 站點設定 → Environment variables 裡設定：

   | 變數                   | 說明                                                               |
   | ---------------------- | ------------------------------------------------------------------ |
   | `MONGO_URI`            | Atlas 連線字串（`mongodb+srv://user:pass@cluster.mongodb.net`）    |
   | `PUBLIC_APP_URL`       | 最終 https 網址，例如 `https://你的站點.netlify.app`               |
   | `ADMIN_USERNAME`       | 後台使用者名稱（預設 `admin`）                                     |
   | `ADMIN_PASSWORD`       | 後台密碼（`openssl rand -base64 24` 產生）                         |
   | `EMAIL_ENCRYPTION_KEY` | 電子郵件加密密鑰（`openssl rand -base64 32` 產生，收稿後不要更換） |

   選填：`MONGO_DB`（預設 `doodlebook`）、`MONGO_GRIDFS_BUCKET`（預設 `doodlebook`）、`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`、`EMBED_ALLOWED_ORIGINS`、`PUBLIC_API_ALLOWED_ORIGINS`、`STATS_UTC_OFFSET_MINUTES`、`PUBLIC_SUBMISSION_RATE_LIMIT`、`PUBLIC_LIKE_RATE_LIMIT`。

4. 儲存後重新部署一次；開啟 `https://你的網域/api/health` 確認 `database`、`storage`、`configuration` 都是 `ok`，再到 `/admin/login` 登入。

5. 更新：`git push` 即可，Netlify 自動重建並部署，Atlas 和 GridFS 裡的資料不動。

限制：Netlify 函式請求/回應緩衝上限 6 MB，備份匯出/匯入和超大的投稿要控制在這個範圍內（Cloudflare 和自架更寬鬆）。想不註冊 Netlify 先在本地驗證這套：`docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7`，然後 `MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local`（監聽 8788）。

### 方案三：Vercel + MongoDB Atlas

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

踩坑說明（函式預打包、相對 URL、命名方法匯出等）見 [部署文件](./docs/DEPLOYMENT.md) 的 Vercel 一節。

### 方案四：Docker 自架（自有伺服器 / NAS）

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

完整的環境變數、反向代理設定範例、備份、改密碼與 systemd 設定見
[自架部署](./docs/SELF_HOSTING.md)。

## 常用指令

```bash
pnpm dev             # 建置並啟動完整本機應用
pnpm local:start     # 同上，明確的本機部署入口
pnpm local:reset     # 刪除並重新產生本機 SQLite 與 R2 模擬資料
pnpm local:smoke     # 無連接埠重新整理本機資源並驗證發佈和完整管理流程
pnpm netlify:local   # 本機執行 Netlify 風格服務（MongoDB 後端，預設 8788）
pnpm dev:web         # Astro 開發伺服器
pnpm dev:worker      # Node/Workers fetch 本機轉接器
pnpm dev:wrangler    # Wrangler/Workerd 本機模擬
pnpm build           # Astro 靜態建置
pnpm start:server    # 啟動 Node.js 自架生產伺服器
pnpm deploy:production # 建置並依 production 環境部署到 Cloudflare
pnpm typecheck       # 所有原始碼與測試 TypeScript 檢查
pnpm lint            # ESLint
pnpm format          # Prettier 寫入
pnpm format:check    # Prettier 檢查
pnpm test            # Vitest 單元與整合測試
pnpm test:e2e        # Playwright 端對端測試
pnpm check           # 格式、Lint、型別、測試、建置
```

## 頁面

| 路徑                  | 說明                                                 |
| --------------------- | ---------------------------------------------------- |
| `/`                   | 繪畫工作台與作品廣場                                 |
| `/gallery`            | 完整作品瀑布流                                       |
| `/docs`               | 訪客使用說明文件（使用者文件）                       |
| `/docs/admin`         | 安裝部署、嵌入與後台維護文件（管理員文件）           |
| `/works/:id`          | 作品詳情、分享操作與回放                             |
| `/embed`              | 登入後的第三方嵌入設定與程式碼產生頁                 |
| `/embed?mode=full`    | 工作台 + 留言牆嵌入模式                              |
| `/embed?mode=canvas`  | 僅畫板嵌入模式                                       |
| `/embed?mode=gallery` | 僅留言牆嵌入模式                                     |
| `/embed-test`         | 儲存庫內的 iframe / postMessage 整合測試頁           |
| `/admin`              | 管理後台（生產由 Access 保護，本機直接可用）         |
| `/admin/login`        | 管理員使用者名稱／密碼登入                           |
| `/privacy`            | 隱私說明                                             |
| `/about`              | 畫板站點介紹（專案／作者／更新紀錄都在後台「關於」） |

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

完整協定見 [API.md](./docs/API.md)。

## 專案結構

```text
.
├── apps/web/              # Astro 頁面、元件、瀏覽器功能
├── packages/
│   ├── data-model/        # 繪畫事件、回放狀態、API 型別與驗證
│   ├── drawing-engine/    # Canvas 繪製、歷史、草稿與匯出
│   ├── replay-engine/     # 回放控制、進度跳轉與舊快照相容
│   ├── share-card/        # 剪貼簿工具與舊分享卡片繪製
│   └── shared/            # 專案常數與輸入文字驗證
├── worker/                # Worker 路由、服務、安全與本機模擬
├── database/              # D1 完整建庫 SQL
├── tests/                 # unit / integration / e2e
├── docs/                  # 完整專案文件
└── wrangler.jsonc         # 單 Worker 部署設定
```

## 環境變數

- 前端公開變數範本：`.env.example`
- Worker 本機 secrets 範本：`.dev.vars.example`
- 非秘密 Worker vars：`wrangler.jsonc`
- 生產 secrets：`wrangler secret put`

`.dev.vars`、`.env` 與本機 `.wrangler/` 資料皆不提交。

## 本機與生產資料隔離

- 本機部署（`pnpm local:start`）只使用 `.wrangler/dev/doodlebook.sqlite` 和
  `.wrangler/dev/r2/`，透過本機轉接器讀寫，不呼叫生產 D1/R2。
- Docker/Node 啟動時會自動執行尚未套用的 SQLite migrations。
- 線上生產部署（`pnpm deploy:production`）明確使用 `--env production`，連線
  `wrangler.jsonc` 中 production 環境綁定的遠端 D1/R2。
- Netlify 生產把資料寫到 MongoDB Atlas（`MONGO_DB` 指的那個庫），與 D1/R2、本機資料互不相通。
- `pnpm netlify:local` 使用本機 MongoDB 上的獨立資料庫，驗證完可整個刪庫。
- 本機的作品、圖片與設定不會自動上傳到生產；生產資料也不會下載到本機。
- `.wrangler/`、`*.sqlite*`、`backups/` 與本機環境變數皆被 `.gitignore` 忽略，
  因此本機部署資料不會被推送到 GitHub。

## 測試

目前自動化涵蓋：

- 畫布座標、平滑繪製、畫筆、橡皮擦、復原、重做、清除、草稿恢復。
- 事件序列化、回放狀態一致性、播放控制、倍速、進度跳轉、50 操作快照。
- 分享卡片中文換行與邊界截斷。
- AES-GCM 電子郵件加密、管理員會話 Cookie、Turnstile，並選填相容 Cloudflare Access JWT。
- 作品發佈、D1/R2 關聯、電子郵件隔離、游標分頁、隱藏、恢復、刪除。
- 部分上傳失敗、D1 寫入失敗、R2 刪除失敗與清理重試。
- 動態作品 Open Graph HTML。
- Playwright 涵蓋繪畫、草稿、發佈、回放、iframe 模式與管理操作。
- 國際化測試涵蓋三套語言、持久化偏好、API 錯誤文案與分享卡片參數。

詳見 [CODEX_TASKS.md](./docs/CODEX_TASKS.md)。

## 作者

**J.sky** — 獨立開發者，碎言部落格作者。

- 部落格：<https://suiyan.cc/>
- GitHub：<https://github.com/bosichong>
- Mastodon：<https://mastodon.social/@J_sky>
- 電子郵件：<285911@gmail.com>

## 贊助支持

如果這個小站讓你覺得有趣，歡迎請我喝杯咖啡，或替我家那位四腳吞金獸補充點口糧。
你的每一分打賞，都在阻止我轉行去送外送。大恩不言謝，祝你程式碼永無報錯，摸魚不被抓包！

![贊助碼](./apps/web/public/images/reward.jpg)

網站內的對應位置在管理後台「關於」面板。

## 文件

- [產品需求](./docs/PRD.md)
- [架構設計](./docs/ARCHITECTURE.md)
- [資料模型](./docs/DATA_MODEL.md)
- [API](./docs/API.md)
- [部署](./docs/DEPLOYMENT.md)
- [自有伺服器與 Docker 部署](./docs/SELF_HOSTING.md)
- [安全](./docs/SECURITY.md)
- [iframe 嵌入](./docs/EMBEDDING.md)
- [備份與還原](./docs/BACKUP.md)
- [開發任務與驗證紀錄](./docs/CODEX_TASKS.md)
