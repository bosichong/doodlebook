# Doodlebook

**Draw a little. Leave a memory.**

语言：[简体中文](./README.md) | [English](./README.en.md) | [繁體中文](./README.zh-TW.md)

Doodlebook 是一个轻量级在线绘画与回放留言簿。访客可以在固定画布上绘画、撤销和重做，填写留言、昵称、邮箱与可选个人网址后立即公开；其他人可以点赞，并按 2×/4×/8× 速度回放创作过程。

项目保留 Cloudflare Workers 的无服务器部署方式，也支持 Vercel、Netlify + MongoDB Atlas、Docker 或
Node.js 部署；本地开发、各自托管平台的生产环境使用相互独立的数据。

项目源码：<https://github.com/bosichong/doodlebook>

## 功能

- 逻辑画布默认 640 × 480，可在后台修改；鼠标、触屏与触控笔统一使用 Pointer Events。手指可作画，手写笔支持压感（压力改变线宽）和基础手掌误触防护。
- 画笔、橡皮擦、黑/白基础色与 56 色网格色板、粗细控制、撤销、重做、清空确认与快捷键。
- 一笔作为一条历史命令；撤销后继续绘画会裁剪重做分支。
- 完整记录画笔、橡皮擦、撤销、重做和清空事件，并保存归一化坐标。
- 独立回放引擎：Play、Pause、Restart、拖动进度、2×/4×/8×。
- 回放直接使用绘画事件模拟绘制；旧版本快照仍可兼容读取。
- IndexedDB 草稿自动保存绘画、留言、昵称、邮箱和网址；刷新可恢复，发布成功后只清除绘画和留言，昵称、邮箱和网址继续保留。
- 发布时只生成 PNG 原图和 480 px WebP 缩略图（浏览器不支持 canvas 编码 WebP 时回落 PNG，服务端同样接受）。
- 响应式瀑布流、游标分页、独立作品详情页、默认自动回放与留言区。
- 作品列表与详情页均支持直接点赞，每个 IP 对同一作品只计一次。
- 列表与详情页显示作者圆形头像：填了邮箱的作品按邮箱哈希读取 Gravatar 兼容头像（cravatar.cn，失败自动回退），没填邮箱则用昵称首字母生成彩色圆形头像；邮箱改为选填。
- 发布流程不包含标题，以昵称和留言作为作品内容。
- Worker 注入作品级 Open Graph / Twitter Card 元数据，不依赖爬虫执行 JavaScript。
- Cloudflare D1 元数据、R2 文件、邮箱 AES-GCM 加密、Turnstile 服务端验证。
- 投稿与点赞使用 D1 固定窗口限流；管理员改密后已有会话自动失效。
- 管理后台：用户名/密码登录、作品隐藏/恢复/删除、留言编辑、设置、统计、审计日志、R2 清理重试。
- 后台「默认语言」可设为跟随浏览器或固定为简体中文 / 繁體中文 / English；访客手动选过的语言始终优先。
- 后台「作品广场默认显示个数」默认 9，控制作品广场与首页「最新涂鸦」每次加载的作品数量。
- 官方 `embed.js` 一段代码嵌入、管理后台内带三模式实时预览的嵌入配置页，以及 `full` / `canvas` / `gallery` iframe 模式。
- 作品详情页「分享代码」：生成一段纯 iframe 回放嵌入代码，粘贴到博客、markdown 文档等任何支持 HTML 的位置即可自动播放；画面宽高全走 CSS，随视口缩放。
- 嵌入脚本支持安全 postMessage 校验和自动高度；站点为单一通用主题（明/暗/彩色背景通用），主色与边线色可在后台配置；嵌入页不铺底色、只留边线，文字深浅由后台「嵌入颜色适配」选择 `light` / `dark`（默认 `light`）。
- 首页、作品广场和页脚通用标语的文案可在后台直接修改；表单会预填当前生效的内置多语言文案。
- English、简体中文、繁體中文即时切换，自动识别浏览器语言并在本地记住选择。

## 技术栈

- Astro 7 + TypeScript
- 原生 HTML Canvas 2D、Pointer Events、IndexedDB、Clipboard API
- Cloudflare Workers + Workers Static Assets
- Cloudflare D1 + R2 + Turnstile + Access
- 可选部署后端：Vercel Functions、Netlify Functions + MongoDB Atlas（文档 + GridFS）
- pnpm workspace
- Vitest + Playwright
- ESLint + Prettier

## 快速开始

要求 Node.js 24+ 和 pnpm 11+；没有 pnpm 时执行 `corepack enable`（或 `npm i -g pnpm@11`）。以下命令都在仓库根目录（`doodlebook/`）运行：

```bash
git clone https://github.com/bosichong/doodlebook.git
cd doodlebook
pnpm install
pnpm local:start
```

`pnpm local:start`（与 `pnpm dev` 等价）会先构建 Astro，再启动一个完整的本地 Worker：

- 应用：`http://127.0.0.1:8787`
- 本地 D1：`.wrangler/dev/doodlebook.sqlite`
- 本地 R2：`.wrangler/dev/r2/`
- 本地管理后台：`http://127.0.0.1:8787/admin`

本地数据库使用 Node 内置 SQLite，R2 使用文件系统模拟；无需 Cloudflare 账号即可完成绘画、发布、回放和管理操作。
本地模式默认管理员账号为 `admin / admin`，通过 `/admin/login` 登录后管理作品、留言和系统设置。
本地数据完全位于 `.wrangler/dev/`，不会读取或写入在线生产环境的 D1/R2，也不会自动同步到生产。

需要从容器、局域网或端口转发访问时，监听所有网卡：

```bash
LOCAL_HOST=0.0.0.0 PORT=8787 pnpm local:start
```

本地运行参数：

- `LOCAL_HOST`：监听地址，默认 `127.0.0.1`
- `PORT`：监听端口，默认 `8787`
- `ADMIN_USERNAME`：管理员用户名，默认 `admin`
- `ADMIN_PASSWORD`：管理员密码，本地默认 `admin`
- `PUBLIC_APP_URL`：可选；留空时自动使用浏览器当前访问地址

不启动端口也可以验证本地 SQLite/R2、静态资源和完整管理流程：

```bash
pnpm local:smoke
```

需要 Astro HMR 时，可以在两个终端中分别运行：

```bash
pnpm dev:worker
pnpm dev:web
```

Astro 开发服务器监听 `http://127.0.0.1:4321`，并把 `/api`、`/media` 代理到 Worker。

## 生产部署

五种正式运行方式，数据彼此独立：

| 方式                | 命令 / 入口                    | 存储                         | 适用场景              |
| ------------------- | ------------------------------ | ---------------------------- | --------------------- |
| Cloudflare Workers  | `pnpm deploy:production`       | Cloudflare D1 + R2           | 免运维、自动扩展      |
| Vercel + MongoDB    | 连接仓库到 Vercel              | MongoDB Atlas（文档+GridFS） | 免运维、自动扩展      |
| Netlify + MongoDB   | 连接仓库到 Netlify             | MongoDB Atlas（文档+GridFS） | 不用 Cloudflare 账号  |
| 自有服务器 + Docker | `docker compose up -d --build` | 命名卷 `doodlebook-data`     | VPS、独服、NAS        |
| Node.js + systemd   | `pnpm start:server`            | `DATA_DIR` 本地目录          | 不用容器的 Linux 主机 |

### 方案一：Cloudflare Workers（推荐）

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

后续更新：改代码后重新执行 `pnpm deploy:production`，不会动数据库数据、图片和密钥；新版本若新增 `database/migrations/*.sql`，先备份再 `d1 migrations apply`。完整说明见
[部署文档](./docs/DEPLOYMENT.md)。

### 方案二：Netlify + MongoDB Atlas

适合没有 Cloudflare 账号／R2 开不通，又不想自己维护服务器的情况：静态页面托管在 Netlify，接口跑一个函数（`netlify/functions/server.ts`），数据放 MongoDB Atlas，图片走 GridFS。仓库里已带 `netlify.toml`，连仓库即可。

1. 在 [cloud.mongodb.com](https://cloud.mongodb.com) 注册，创建一个免费的 M0 集群；添加数据库用户（对 `doodlebook` 库有读写权限）；Network Access 先放开 `0.0.0.0/0`（Netlify 函数出口 IP 不固定）。复制连接串。

2. 在 Netlify 控制台 Add new site → Import an existing project → GitHub → 选 Doodlebook 仓库。构建命令（含函数预打包，踩坑说明见 [部署文档](./docs/DEPLOYMENT.md)）、发布目录 `apps/web/dist`、函数目录 `.netlify-functions` 和 `included_files` 都由 `netlify.toml` 决定，Netlify 会自动安装 pnpm。

3. 站点设置 → Environment variables 里配置：

   | 变量                   | 说明                                                          |
   | ---------------------- | ------------------------------------------------------------- |
   | `MONGO_URI`            | Atlas 连接串（`mongodb+srv://user:pass@cluster.mongodb.net`） |
   | `PUBLIC_APP_URL`       | 最终 https 地址，例如 `https://你的站点.netlify.app`          |
   | `ADMIN_USERNAME`       | 管理后台用户名（默认 `admin`）                                |
   | `ADMIN_PASSWORD`       | 后台密码（`openssl rand -base64 24` 生成）                    |
   | `EMAIL_ENCRYPTION_KEY` | 邮箱加密密钥（`openssl rand -base64 32` 生成，收稿后不要换）  |

   可选：`MONGO_DB`（默认 `doodlebook`）、`MONGO_GRIDFS_BUCKET`（默认 `doodlebook`）、`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`、`EMBED_ALLOWED_ORIGINS`、`PUBLIC_API_ALLOWED_ORIGINS`、`STATS_UTC_OFFSET_MINUTES`、`PUBLIC_SUBMISSION_RATE_LIMIT`、`PUBLIC_LIKE_RATE_LIMIT`。

4. 保存后重新部署一次；访问 `https://你的域名/api/health` 确认 `database`、`storage`、`configuration` 都是 `ok`，再到 `/admin/login` 登录。默认「独立站点页面」关闭——`/` 和 `/gallery` 会返回 404，登录后台在「设置 → 独立站点页面」打开即可访问；嵌入用 `/embed?mode=canvas|gallery|full`。

5. 更新：`git push` 即可，Netlify 自动重建并部署，Atlas 和 GridFS 里的数据不动。

限制：Netlify 函数请求/响应缓冲上限 6 MB，备份导出/导入和超大投稿要控制在这个范围内（Cloudflare 和自托管更宽松）。想不注册 Netlify 先在本地验证这套：`docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7`，然后 `MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local`（监听 8788）。

### 方案三：Vercel + MongoDB Atlas

与 Netlify 方案同源（共用 worker 核心 + MongoDB Atlas + GridFS），只是托管平台换成 Vercel：静态页面 + 单个 Node.js 函数（`api/server.js`）承接全部路由，`vercel.json` 的 rewrites 把全站转发到函数。仓库里已带 `vercel.json`、`worker/vercel/entry.ts` 和打包脚本，连仓库即可。

1. 在 [cloud.mongodb.com](https://cloud.mongodb.com) 建 Atlas 集群（与 Netlify 方案第 1 步相同：M0 免费、数据库用户、Network Access 放开 `0.0.0.0/0`），复制连接串。

2. 在 Vercel 控制台 Add New → Project → Import an existing project → GitHub → 选 Doodlebook 仓库。构建命令（含函数预打包）、发布目录、函数配置都由 `vercel.json` 决定，不用在界面改。

3. 项目设置 → Environment Variables 里配置（`PUBLIC_APP_URL` 必须选 **Config** 类型——带 `PUBLIC_` 框架前缀的变量不能用 Secret）：

   | 变量                   | 说明                                                         |
   | ---------------------- | ------------------------------------------------------------ |
   | `MONGO_URI`            | Atlas 连接串（`mongodb+srv://user:***@cluster.mongodb.net`） |
   | `PUBLIC_APP_URL`       | 最终 https 地址（Config 类型）                               |
   | `ADMIN_USERNAME`       | 管理后台用户名（默认 `admin`）                               |
   | `ADMIN_PASSWORD`       | 后台密码（`openssl rand -base64 24` 生成）                   |
   | `EMAIL_ENCRYPTION_KEY` | 邮箱加密密钥（`openssl rand -base64 32` 生成，收稿后不要换） |

4. 添加自定义域名：Domains → Add Domain → 输入域名 → Vercel 给出 DNS 记录指引——在域名 DNS 商（Cloudflare 等）把 CNAME 指向 Vercel 给的 `xxx.vercel-dns-017.com`，代理状态保持「仅 DNS」。生效后访问 `https://你的域名/api/health` 确认 `database`、`storage`、`configuration` 都是 `ok`，再到 `/admin/login` 登录。

5. 更新：`git push` 即可，Vercel 自动重建并部署，Atlas 和 GridFS 里的数据不动。

踩坑说明（函数预打包、相对 URL、命名方法导出等）见 [部署文档](./docs/DEPLOYMENT.md) 的 Vercel 一节。

### 方案四：Docker 自托管（自有服务器 / NAS）

1. 在服务器上克隆仓库并准备环境变量（只要求 Docker Engine + Compose v2，不需要本机装 Node/pnpm）：

   ```bash
   git clone https://github.com/bosichong/doodlebook.git
   cd doodlebook
   cp .env.server.example .env.production
   chmod 600 .env.production
   ```

   编辑 `.env.production`，至少填写 `PUBLIC_APP_URL`（最终 HTTPS 地址）、`ADMIN_USERNAME`、`ADMIN_PASSWORD`、`EMAIL_ENCRYPTION_KEY`；不能保留 `replace-with-a-strong-password` 之类的示例值。两个密钥用下面的命令分别生成：

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   ```

2. 构建并启动：

   ```bash
   docker compose up -d --build
   docker compose logs -f doodlebook
   ```

   容器只监听 `127.0.0.1:8787`，数据保存在命名卷 `doodlebook-data`（`/data/doodlebook.sqlite` 与 `/data/r2/`）。

3. 用 Caddy / Nginx 提供 HTTPS 反向代理，并把 `PUBLIC_APP_URL` 设为实际对外域名。Nginx 需要传递 `Host`、`X-Forwarded-Proto`、`X-Forwarded-Host`、`X-Forwarded-For` 并设置 `client_max_body_size 64m`（否则备份导入会 413）。模板里 `TRUST_PROXY=true` 适用于反代场景，直接把 8787 端口暴露到公网时改成 `false`。

4. 验证：`curl -s http://127.0.0.1:8787/api/health`；再用 `https://你的域名/admin/login` 登录。

5. 更新版本：`git pull` 后 `docker compose up -d --build`，SQLite migration 会在启动时自动执行。

完整的环境变量、反向代理配置示例、备份、改密码和 systemd 配置见
[自托管部署](./docs/SELF_HOSTING.md)。

## 常用命令

```bash
pnpm dev             # 构建并启动完整本地应用
pnpm local:start     # 同上，明确的本地部署入口
pnpm local:reset     # 删除并重新生成本地 SQLite 与 R2 模拟数据
pnpm local:smoke     # 无端口刷新本地资源并验证发布和完整管理流程
pnpm netlify:local   # 本地跑 Netlify 风格服务（MongoDB 后端，默认 8788）
pnpm dev:web         # Astro 开发服务器
pnpm dev:worker      # Node/Workers fetch 本地适配器
pnpm dev:wrangler    # Wrangler/Workerd 本地模拟
pnpm build           # Astro 静态构建
pnpm start:server    # 启动 Node.js 自托管生产服务器
pnpm deploy:production # 构建并按 production 环境部署到 Cloudflare
pnpm typecheck       # 所有源码与测试 TypeScript 检查
pnpm lint            # ESLint
pnpm format          # Prettier 写入
pnpm format:check    # Prettier 检查
pnpm test            # Vitest 单元与集成测试
pnpm test:e2e        # Playwright 端到端测试
pnpm check           # 格式、Lint、类型、测试、构建
```

## 页面

| 路径                  | 说明                                               |
| --------------------- | -------------------------------------------------- |
| `/`                   | 绘画工作台与作品广场                               |
| `/gallery`            | 完整作品瀑布流                                     |
| `/docs`               | 访客使用帮助文档（用户文档）                       |
| `/docs/admin`         | 安装部署、嵌入与后台维护文档（管理员文档）         |
| `/works/:id`          | 作品详情、分享操作与回放                           |
| `/embed`              | 登录后的第三方嵌入配置和代码生成页                 |
| `/embed?mode=full`    | 工作台 + 留言墙嵌入模式                            |
| `/embed?mode=canvas`  | 仅画板嵌入模式                                     |
| `/embed?mode=gallery` | 仅留言墙嵌入模式                                   |
| `/embed-test`         | 仓库内 iframe / postMessage 集成测试页             |
| `/admin`              | 管理后台（生产由 Access 保护，本地直接可用）       |
| `/admin/login`        | 管理员用户名/密码登录                              |
| `/privacy`            | 隐私说明                                           |
| `/about`              | 画板站点介绍（项目/作者/更新记录都在后台「关于」） |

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

完整协议见 [API.md](./docs/API.md)。

## 项目结构

```text
.
├── apps/web/              # Astro 页面、组件、浏览器功能
├── packages/
│   ├── data-model/        # 绘画事件、回放状态、API 类型与校验
│   ├── drawing-engine/    # Canvas 渲染、历史、草稿与导出
│   ├── replay-engine/     # 回放控制、进度跳转与旧快照兼容
│   ├── share-card/        # 剪贴板工具与旧分享卡片渲染
│   └── shared/            # 项目常量与输入文本校验
├── worker/                # Worker 路由、服务、安全与本地模拟
├── database/              # D1 完整建库 SQL
├── tests/                 # unit / integration / e2e
├── docs/                  # 完整项目文档
└── wrangler.jsonc         # 单 Worker 部署配置
```

## 环境变量

- 前端公开变量模板：`.env.example`
- Worker 本地 secrets 模板：`.dev.vars.example`
- 非秘密 Worker vars：`wrangler.jsonc`
- 生产 secrets：`wrangler secret put`

`.dev.vars`、`.env` 与本地 `.wrangler/` 数据均不提交。

## 本地与生产数据隔离

- 本地部署（`pnpm local:start`）只使用 `.wrangler/dev/doodlebook.sqlite` 和
  `.wrangler/dev/r2/`，通过本地适配器读写，不调用生产 D1/R2。
- Docker/Node 启动时会自动执行尚未应用的 SQLite migrations。
- 在线生产部署（`pnpm deploy:production`）明确使用 `--env production`，连接
  `wrangler.jsonc` 中 production 环境绑定的远程 D1/R2。
- Netlify 生产把数据写到 MongoDB Atlas（`MONGO_DB` 指那个库），与 D1/R2、本地数据互不相通。
- `pnpm netlify:local` 用本地 MongoDB 上的独立数据库，验证完可整个删库。
- 本地的作品、图片和设置不会自动上传到生产；生产数据也不会下载到本地。
- `.wrangler/`、`*.sqlite*`、`backups/` 和本地环境变量均被 `.gitignore` 忽略，
  因此本地部署数据不会被推送到 GitHub。

## 测试

当前自动化覆盖：

- 画布坐标、平滑渲染、画笔、橡皮擦、撤销、重做、清空、草稿恢复。
- 事件序列化、回放状态一致性、播放控制、倍速、进度跳转、50 操作快照。
- 分享卡片中文换行与边界截断。
- AES-GCM 邮箱加密、管理员会话 Cookie、Turnstile，并可选兼容 Cloudflare Access JWT。
- 作品发布、D1/R2 关联、邮箱隔离、游标分页、隐藏、恢复、删除。
- 部分上传失败、D1 写入失败、R2 删除失败和清理重试。
- 动态作品 Open Graph HTML。
- Playwright 覆盖绘画、草稿、发布、回放、iframe 模式和管理操作。
- 国际化测试覆盖三套语言、持久化偏好、API 错误文案和分享卡片参数。

详见 [CODEX_TASKS.md](./docs/CODEX_TASKS.md)。

## 作者

**J.sky** — 独立开发者，碎言博客作者。

- 博客：<https://suiyan.cc/>
- GitHub：<https://github.com/bosichong>
- Mastodon：<https://mastodon.social/@J_sky>
- 邮箱：<285911@gmail.com>

## 赞赏支持

如果这个小站点让你觉得有趣，欢迎请我喝杯咖啡，或者给我家那位四脚吞金兽续点口粮。
你的每一分打赏，都在阻止我转行去送外卖。大恩不言谢，祝你代码永无报错，摸鱼不被抓包！

![赞赏码](./apps/web/public/images/reward.jpg)

网站内的对应页面在管理后台「关于」面板。

## 文档

- [产品需求](./docs/PRD.md)
- [架构设计](./docs/ARCHITECTURE.md)
- [数据模型](./docs/DATA_MODEL.md)
- [API](./docs/API.md)
- [部署](./docs/DEPLOYMENT.md)
- [自有服务器与 Docker 部署](./docs/SELF_HOSTING.md)
- [安全](./docs/SECURITY.md)
- [iframe 嵌入](./docs/EMBEDDING.md)
- [备份与恢复](./docs/BACKUP.md)
- [开发任务与验证记录](./docs/CODEX_TASKS.md)
