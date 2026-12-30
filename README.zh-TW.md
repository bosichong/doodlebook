# Doodlebook

**Draw a little. Leave a memory.**

語言：[简体中文](./README.md) | [English](./README.en.md) | [繁體中文](./README.zh-TW.md)

Doodlebook 是一個輕量的線上繪畫與回放留言簿。訪客可以在固定畫布上繪畫、復原和重做，填寫留言、暱稱、電子郵件與選填的個人網址後立即公開；其他人可以按讚，並以 2×/4×/8× 速度回放創作過程。

線上演示：<https://suiyan.cc/draw/>

![Doodlebook 線上演示](./docs/doodlebook.png)

專案保留 Cloudflare Workers 的無伺服器部署方式，也支援 Vercel、Netlify + MongoDB Atlas 或
Node.js 自架部署；本地開發、各託管平台生產環境使用相互獨立的資料。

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

### 使用者流程

![Doodlebook 使用者流程](./docs/user-flow.png)

### 後台管理流程

![Doodlebook 後台管理流程](./docs/admin-flow.png)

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

需要從區域網路或連接埠轉送存取時，監聽所有網卡：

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

五種正式執行方式，資料彼此獨立；每種方式的完整步驟見對應文件：

| 方式                | 指令 / 入口                    | 儲存                         | 適用場景              | 完整文件                                                               |
| ------------------- | ------------------------------ | ---------------------------- | --------------------- | ---------------------------------------------------------------------- |
| Cloudflare Workers  | `pnpm deploy:production`       | Cloudflare D1 + R2           | 免維運、自動擴展      | [部署指南](./docs/deploy/cloudflare-workers.zh-TW.md)（推薦）          |
| Vercel + MongoDB    | 連接專案到 Vercel              | MongoDB Atlas（文件+GridFS） | 免維運、自動擴展      | [部署指南](./docs/deploy/vercel-mongo.zh-TW.md)                        |
| Netlify + MongoDB   | 連接專案到 Netlify             | MongoDB Atlas（文件+GridFS） | 不用 Cloudflare 帳號  | [部署指南](./docs/deploy/netlify-mongo.zh-TW.md)                       |
| 雲主機（阿里雲/騰訊雲） | 原始碼安裝，見雲主機指南    | `DATA_DIR` 目錄              | 國內雲主機使用者      | [雲主機部署指南（原始碼安裝）](./docs/deploy/cloud-vps.md)             |
| Node.js + systemd   | `pnpm start:server`            | `DATA_DIR` 本機目錄          | Linux 主機               | [自架部署](./docs/SELF_HOSTING.md)                                     |

各語言版本：[English](./docs/deploy/cloudflare-workers.en.md) · [简体中文](./docs/deploy/cloudflare-workers.md)

通用文件：[部署總覽](./docs/DEPLOYMENT.md) · [自架部署](./docs/SELF_HOSTING.md)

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
- Node/自架啟動時會自動執行尚未套用的 SQLite migrations。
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

## 貢獻者

[![Contributors](https://img.shields.io/github/contributors/bosichong/doodlebook?style=social)](https://github.com/bosichong/doodlebook/graphs/contributors)

感謝以下開發者為本專案貢獻程式碼（依提交數排序）：

- [![bosichong](https://avatars.githubusercontent.com/u/22513703?s=48)](https://github.com/bosichong) — 77 次提交
- [![liWanr](https://avatars.githubusercontent.com/u/114280055?s=48)](https://github.com/liWanr) — 3 次提交

專案作者 **J.sky** — 獨立開發者，碎言部落格作者。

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
- [部署總覽](./docs/DEPLOYMENT.md)
- [Cloudflare Workers 部署](./docs/deploy/cloudflare-workers.zh-TW.md)
- [Vercel + MongoDB 部署](./docs/deploy/vercel-mongo.zh-TW.md)
- [Netlify + MongoDB 部署](./docs/deploy/netlify-mongo.zh-TW.md)
- [雲主機部署指南（阿里雲/騰訊雲）](./docs/deploy/cloud-vps.md)
- [自有伺服器部署](./docs/SELF_HOSTING.md)
- [安全](./docs/SECURITY.md)
- [iframe 嵌入](./docs/EMBEDDING.md)
- [備份與還原](./docs/BACKUP.md)
- [開發任務與驗證記錄](./docs/CODEX_TASKS.md)
