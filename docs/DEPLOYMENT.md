# Deployment

## 部署平台

Doodlebook 支持多种正式生产方式，它们使用同一份 Worker 请求处理代码：

| 平台                | 命令 / 入口                    | 存储                           | 适用场景                             |
| ------------------- | ------------------------------ | ------------------------------ | ------------------------------------ |
| Cloudflare Workers  | `pnpm deploy:production`       | Cloudflare D1 + R2             | 免运维、自动扩展                     |
| Vercel + MongoDB    | 连接仓库到 Vercel               | MongoDB Atlas（文档 + GridFS） | 免运维、自动扩展                     |
| Netlify + MongoDB   | 连接仓库到 Netlify             | MongoDB Atlas（文档 + GridFS） | 不用 Cloudflare 账号、不想维护服务器 |
| 自有服务器 + Docker | `docker compose up -d --build` | 命名卷 `doodlebook-data`       | VPS、独服、NAS、支持 Docker 的云主机 |
| Node.js + systemd   | `pnpm start:server`            | `DATA_DIR` 本地目录            | 不使用容器的 Linux 主机              |

自有服务器的完整 Docker、反向代理、systemd、备份和更新步骤见
[SELF_HOSTING.md](./SELF_HOSTING.md)。

### 数据隔离

本地环境与各生产环境是几套独立数据：

| 环境            | 入口                           | D1                                | R2                   | 是否自动同步 |
| --------------- | ------------------------------ | --------------------------------- | -------------------- | ------------ |
| 本地部署        | `pnpm local:start`             | `.wrangler/dev/doodlebook.sqlite` | `.wrangler/dev/r2/`  | 否           |
| Cloudflare 生产 | `pnpm deploy:production`       | Cloudflare 远程 D1                | Cloudflare 远程 R2   | 否           |
| Netlify 生产    | `git push`（Netlify 自动构建） | MongoDB Atlas 库 `MONGO_DB`       | GridFS（同库）       | 否           |
| Vercel 生产     | `git push`（Vercel 自动构建）  | MongoDB Atlas 库 `MONGO_DB`       | GridFS（同库）       | 否           |
| Docker 生产     | `docker compose up -d --build` | 卷 `doodlebook-data`              | 卷 `doodlebook-data` | 否           |

本地模式使用 Node SQLite 与文件系统适配器，不使用 Cloudflare 凭据；生产部署显式使用
`--env production`。本地数据目录、SQLite 文件和 `backups/` 均被 Git 忽略。

## 前置要求

- Node.js 24+
- pnpm 11+（没有就 `corepack enable`，或 `npm i -g pnpm@11`）
- Git；Docker 部署需要 Docker Engine + Compose v2
- 只有 Cloudflare 方案需要 Wrangler 登录（用 `pnpm dlx` 临时拉取，不用全局安装）

## 本地安装与运行

```bash
git clone https://github.com/bosichong/doodlebook.git
cd doodlebook
pnpm install
pnpm local:start        # 等价于 pnpm dev：先构建 Astro，再起本地 Worker
```

- 应用 `http://127.0.0.1:8787`，管理后台 `http://127.0.0.1:8787/admin`，默认管理员
  `admin / admin`（首次访问会跳 `/admin/login`）
- 本地 D1 `.wrangler/dev/doodlebook.sqlite`、本地 R2 `.wrangler/dev/r2/`：Node 内置 SQLite
  加文件系统模拟，不用 Cloudflare 账号
- 从容器 / 局域网访问：`LOCAL_HOST=0.0.0.0 PORT=8787 pnpm local:start`
- 重置本地数据：`pnpm local:reset`
- 不占端口的冒烟验证（临时目录，不动本地和生产数据）：`pnpm local:smoke`
- 需要 HMR 时开两个终端：`pnpm dev:worker`（Worker 端口 8787）和 `pnpm dev:web`
  （Astro 4321，`/api`、`/media` 代理到 8787）
- 本地运行参数：`LOCAL_HOST`（默认 `127.0.0.1`）、`PORT`（默认 `8787`）、
  `ADMIN_USERNAME`、`ADMIN_PASSWORD`（默认 `admin`）、`PUBLIC_APP_URL`（留空则用当前访问地址）
- 质量检查：`pnpm check`（格式 + Lint + 类型 + 测试 + 构建）；单跑 `pnpm format:check`、
  `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:e2e`

## Cloudflare Workers

### 目标资源

下面以一个 Worker + 自定义域 `draw.suiyan.cc` 为例，换成你自己的域名即可：

- 一个 Worker：`doodlebook-production`
- 一个 D1：`doodlebook`
- 一个 R2：`doodlebook`
- 一个 Turnstile Site
- 自定义域：`draw.suiyan.cc`

### Cloudflare 首次部署（照顺序执行）

以下命令都在项目根目录运行；`--env production` 指向生产资源，和本地数据互不影响。

1. 克隆仓库、安装依赖并登录 Cloudflare（会打开浏览器授权，没有账号先注册并把域名接入 CF）：

   ```bash
   git clone https://github.com/bosichong/doodlebook.git
   cd doodlebook
   pnpm install
   pnpm dlx wrangler@4.34.0 login
   ```

2. 创建 D1 与 R2（各一次），记下 `d1 create` 输出里的 `database_id`（UUID）：

   ```bash
   pnpm dlx wrangler@4.34.0 d1 create doodlebook
   pnpm dlx wrangler@4.34.0 r2 bucket create doodlebook
   ```

3. 编辑 `wrangler.jsonc`：把顶层和 `env.production` 两处 `database_id` 的占位值
   `00000000-0000-4000-8000-000000000001` 换成真实 ID；把 `env.production.routes[0].pattern`
   和 `PUBLIC_APP_URL` 改成你的域名（域名需已托管在 Cloudflare，Custom Domain 才会自动生效）。
   没有自有域名时删掉整个 `env.production.routes`，`PUBLIC_APP_URL` 用
   `https://<worker 名>.<子域>.workers.dev`。

4. 初始化生产 D1：先建表，再记录 migration 版本（只做一次）：

   ```bash
   pnpm dlx wrangler@4.34.0 d1 execute doodlebook --remote --env production --file=database/schema.sql
   pnpm dlx wrangler@4.34.0 d1 migrations apply doodlebook --remote --env production
   ```

   `database/schema.sql` 是当前完整建库脚本，可重复执行；Worker 启动时不会自动建表。新库
   执行完 schema 后也要跑一次 `migrations apply`，让 D1 的 migration 记录和仓库对齐。

5. 生成并写入密钥（两个值分别生成、不要混用；`EMAIL_ENCRYPTION_KEY` 开始收稿后不要换）：

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   pnpm dlx wrangler@4.34.0 secret put ADMIN_PASSWORD --env production
   pnpm dlx wrangler@4.34.0 secret put EMAIL_ENCRYPTION_KEY --env production
   ```

6. 部署（自动构建 + 预检 + 发布 Worker 与静态页面）：

   ```bash
   pnpm deploy:production
   ```

7. 验证：`https://你的域名/api/health` 返回 `"status":"ok"`；打开 `/admin/login`
   用 `ADMIN_USERNAME`（默认 admin）和第 5 步的密码登录，发布一条带邮箱的测试作品，
   确认图片、回放、后台「查看邮箱」正常。

8. 按需配置 Turnstile（创建 Site → Site Key 写入 `wrangler.jsonc` → Secret → 后台启用）。

### 后续更新

- 只改代码/页面：`pnpm deploy:production`。整包替换 Worker 与静态资源，不动 D1 数据、
  R2 对象和 Secrets。
- 新版本若新增了 `database/migrations/*.sql`：先在后台「数据备份」导出 JSON，然后
  `d1 migrations list` 查看待执行项，有则 `d1 migrations apply --remote --env production`，
  最后再部署：

  ```bash
  pnpm dlx wrangler@4.34.0 d1 migrations list doodlebook --remote --env production
  pnpm dlx wrangler@4.34.0 d1 migrations apply doodlebook --remote --env production
  pnpm deploy:production
  ```

- 修改管理员密码只需 `secret put ADMIN_PASSWORD --env production` 后重新部署；
  修改用户名改 `wrangler.jsonc` 的 `ADMIN_USERNAME` 后重新部署。

## Netlify + MongoDB Atlas

适合没有 Cloudflare 账号、或者不想维护服务器的场景：静态页面托管在 Netlify，接口跑一个
Functions v2 函数，数据放 MongoDB Atlas，图片和录屏走 GridFS。

### 架构

与 Cloudflare 方案共用同一份 `worker/src/index.ts`，只换存储实现：
`worker/netlify/mongo-store.ts` 实现文档存储（works / work_likes / audit_logs /
system_settings / admin_sessions / admin_login_attempts / request_rate_limits），
`worker/netlify/mongo-object-store.ts` 用 GridFS 存原图、缩略图、录屏和快照。

`netlify/functions/server.ts` 是唯一的函数入口，路由与 `wrangler.jsonc` 的
`run_worker_first` 对齐（清单在 `worker/netlify/routes.ts`）；静态页由 Netlify CDN
托管，`netlify.toml` 的 `included_files` 把 `apps/web/dist` 一并带进函数，用于
`/works/:id` 的 Open Graph 注入和 404 页。

函数在构建期预打包：`netlify.toml` 的构建命令会多跑一步
`node scripts/bundle-netlify-function.mjs`，先用 esbuild 把 `server.ts` 连同
`@doodlebook/data-model`、`mongodb` 等依赖打成 `.netlify-functions/_bundle/handler.mjs`，
再生成入口 `.netlify-functions/server.mjs`（路由表用字面量 `export const config` 写死），
`[functions] directory` 指向 `.netlify-functions`（目录已 gitignore）。这层预打包解决两个坑：

- Netlify 自带的 esbuild 打包不内联 pnpm workspace 包，`@doodlebook/data-model`
  会留成裸 import，运行时报 `Cannot find package`；
- 预打包后的单文件里 `config` 是 `export { config }` 形式，而 Netlify 只解析源码中的
  字面量 `export const config = { path: [...] }`，否则路由丢失（`/api/*` 全 404）。

### 首次部署

1. **建 Atlas 集群**（cloud.mongodb.com，注册或登录）

   - Create cluster：Tier 选 `M0 Free`，Provider 选 AWS，Region 挑近的（最好和 Netlify
     函数区域同侧，默认函数在美东），其余默认
   - Database Access → Add New Database User：Authentication 选 Password，用户名如
     `doodlebook`，密码用 `openssl rand -hex 16` 生成（纯十六进制，放进连接串不用转义），
     角色选 Built-in Role → `Read and write to any database`（或限定 `readWrite` @
     `doodlebook` 库）
   - Network Access → Add IP Address → `Allow access from anywhere`（0.0.0.0/0），
     Netlify 函数出口 IP 不固定
   - 集群页 Connect → Drivers → 复制连接串（形如
     `mongodb+srv://doodlebook:***@cluster0.xxxxx.mongodb.net/`），把 `<password>`
     换成刚才的密码。连接串不用带库名，库名由 `MONGO_DB` 决定（默认 `doodlebook`）

2. **生成两个密钥**（本地执行）：

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   ```

   `EMAIL_ENCRYPTION_KEY` 开始收稿后不要再换，否则已存的邮箱解不开。

3. **导入仓库到 Netlify**：app.netlify.com → Add new project → Import an existing
   project → GitHub → 选 `doodlebook` 仓库（没有写权限就先 fork 自己的）。构建设置会从
   `netlify.toml` 自动读好，不用在界面改：

   - Build command：`pnpm build && node scripts/bundle-netlify-function.mjs`
   - Publish directory：`apps/web/dist`
   - Functions directory：`.netlify-functions`
   - Project name 可选，留空随机；它决定默认地址 `https://<名字>.netlify.app`

4. **填环境变量**：导入页 Environment variables → Add environment variables → Add
   key/value pairs（或部署后在 Project configuration → Environment variables 填），见下表。
   `MONGO_URI`、`ADMIN_PASSWORD`、`EMAIL_ENCRYPTION_KEY` 建议勾上「Contains secret
   values」（保存时 Netlify 也会提醒这几个像是敏感值）。`PUBLIC_APP_URL` 先填上一步看到的
   站点地址（`https://<名字>.netlify.app`），自定义域名之后再改。

   | 变量                                                      | 必填 | 说明                                                         |
   | --------------------------------------------------------- | ---- | ------------------------------------------------------------ |
   | `MONGO_URI`                                               | 是   | Atlas 连接串，`mongodb+srv://user:***@cluster.mongodb.net`   |
   | `PUBLIC_APP_URL`                                          | 是   | 最终 https 地址，例如 `https://your-site.netlify.app`        |
   | `ADMIN_USERNAME`                                          | 否   | 后台用户名，默认 `admin`                                     |
   | `ADMIN_PASSWORD`                                          | 是   | 后台密码，`openssl rand -base64 24` 生成                     |
   | `EMAIL_ENCRYPTION_KEY`                                    | 是   | 邮箱加密密钥，`openssl rand -base64 32` 生成，收稿后不要换   |
   | `MONGO_DB`                                                | 否   | 数据库名，默认 `doodlebook`                                  |
   | `MONGO_GRIDFS_BUCKET`                                     | 否   | GridFS 桶名，默认 `doodlebook`                               |
   | `ENVIRONMENT`                                             | 否   | 默认 `production`；设为 `development` 才允许省略上面两个密钥 |
   | `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`             | 否   | 启用 Turnstile 时填                                          |
   | `EMBED_ALLOWED_ORIGINS` / `PUBLIC_API_ALLOWED_ORIGINS`    | 否   | 未在后台保存白名单时的回退值                                 |
   | `STATS_UTC_OFFSET_MINUTES`                                | 否   | 默认 `480`，后台「今日新增」按该时区切日                     |
   | `PUBLIC_SUBMISSION_RATE_LIMIT` / `PUBLIC_LIKE_RATE_LIMIT` | 否   | 覆盖公开接口限流阈值                                         |

5. **部署**：点 Deploy。构建约 30–60 秒（pnpm install → `astro build` → 预打包函数 →
   上传静态文件和 1 个函数）。之后对 `main` 的每次 `git push` 都会自动重建部署。

6. **验证**：

   - `https://<站点>/api/health` 返回 `"status":"ok"`，`database`、`storage`、
     `configuration` 三项都是 `ok`
   - `https://<站点>/api/config` 返回设置 JSON（说明读库正常）
   - 打开 `/admin/login`，用 `ADMIN_USERNAME`（默认 `admin`）和 `ADMIN_PASSWORD` 登录，
     能进后台并读取设置（说明写库、加密、会话都通）
   - 发布一条带邮箱的测试作品：`/media/:id/original.png` 能出图、回放正常、后台「查看邮箱」
     能解密

7. **开启独立站点页面**：后台「设置 → 独立站点页面」默认关闭，关闭时只服务嵌入视图，
   `/` 和 `/gallery` 返回 404。登录后台打开它之后，`/`（画板）和 `/gallery` 才能访问。
   嵌入用 `/embed?mode=canvas`、`/embed?mode=gallery`、`/embed?mode=full`，允许的站点在
   后台「嵌入设置」里配。`/docs`、`/admin/login`、`/api/*` 不受这个开关影响。

8. **（可选）自定义域名**：Netlify → Domain management → Add a domain，按提示加 CNAME；
   生效后把 `PUBLIC_APP_URL` 改成新域名并 Trigger deploy；如果后台保存过嵌入 / API
   白名单，也要把新域名加进去。

数据库集合与索引不用手工建：函数首次连接时 `ensureMongoIndexes` 会创建（含
`work_likes` 的 `(work_id, ip_hash)` 唯一索引；遇到旧重复数据会先自动去重）。

### 后续更新

- 改代码：`git push` 即可，Netlify 自动重建部署，Atlas 与 GridFS 数据不动。没有
  migration 步骤，Mongo 侧字段都是无模式的，新增字段不需要迁移。
- 改环境变量：保存后在 Deploys 里 Trigger deploy，函数才会拿到新值。
- 改管理员密码：改 `ADMIN_PASSWORD` 后 Trigger deploy。
- 改用户名：改 `ADMIN_USERNAME` 后 Trigger deploy。

### 限制与已知坑

- **6 MB 限制**：Netlify 函数缓冲请求和响应各 6 MB。备份导入（`POST /api/admin/backup/import`）
  的 JSON、备份导出的响应、以及一次特别大的投稿（PNG + 录屏 multipart）都要小于这个值；
  超出会得到 Netlify 的 413/502，而不是应用的 JSON 错误。数据量大时先用 Cloudflare 或
  自托管导出备份。
- 函数超时 60 秒；备份导出导入这类批量操作在数据多时也可能触顶。
- 函数区域默认 `cmh`（美东俄亥俄），和 Atlas 区域不一致会多几十毫秒延迟；要改在
  Cloud compute → Functions → Region，改完重新部署。Atlas 集群的 Region 最好建集群时
  就挑靠近的（M0 建好后不好改）。
- 如果以后需要突破返回体积限制，可以把 `netlify/functions/server.ts` 改成流式响应
  （Netlify 流式上限 20 MB），当前用的是缓冲响应。

### 本地验证 Netlify 方案（不用 Netlify 账号）

```bash
docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7
pnpm build
MONGO_URI=mongodb://127.0.0.1:27077 MONGO_DB=doodlebook_smoke \
  PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development \
  PORT=8788 pnpm netlify:local
```

`pnpm netlify:local`（`worker/netlify/local-server.mjs`）用和 Netlify 函数同一个
`createNetlifyEnv()`，监听 8788。自动化走查：

```bash
NETLIFY_SMOKE_BASE=http://127.0.0.1:8788 ./node_modules/.bin/vitest run tests/integration/netlify-mongo.test.ts
```

覆盖发布、列表、详情、点赞去重、GridFS 媒体与 ETag、录屏、`/works/:id` 元数据、后台登录、
统计、邮箱解密、设置修改、隐藏恢复、日志检索与导出、备份导出→删除→导入、错误响应。
注意：`db.dropDatabase()` 会连索引一起删掉，重置测试库后要重启服务（或重新部署）
让 `ensureMongoIndexes` 重建。

## Vercel + MongoDB Atlas

与 Netlify 方案同源：共用同一份 `worker/src/index.ts` 和 MongoDB Atlas + GridFS 存储实现
（`worker/netlify/mongo-store.ts`、`worker/netlify/mongo-object-store.ts`），只换托管平台。
静态页面由 Vercel 托管，接口跑一个 Node.js 函数（`api/server.js`），`vercel.json` 的
rewrites 把全站请求转发到函数，函数用 `includeFiles` 把 `apps/web/dist` 一并带进
部署包（`/works/:id` 的 Open Graph 注入和 404 页需要它）。

### 架构

```
vercel.json ──rewrites──> api/server.js（构建期生成）
                            └─ worker/vercel/entry.ts（env 接线 + Vercel 怪癖处理）
                                 └─ worker/src/index.ts（与 Cloudflare/Netlify 同一核心）
                                      └─ worker/netlify/*（MongoDB + GridFS 存储实现）
```

入口 `worker/vercel/entry.ts` 处理三个 Vercel 特有的怪癖：

- **相对 URL**：rewrites 转发的请求 `request.url` 可能是相对路径（如 `/api/config`），
  Worker 核心的 `new URL(request.url)` 会抛 `ERR_INVALID_URL`；入口用
  `x-forwarded-host` / `host` 头重建绝对 URL（归一化放在 try 外，catch 块里也要解析 URL）。
- **plain-object headers**：Vercel Node 运行时会传 plain object 而非 `Headers` 实例，
  入口用 `asHeaders` 防御包装（`typeof headers.get === "function"` 否则 `new Headers(...)`）。
- **客户端 IP**：Vercel 写 `x-forwarded-for`，入口取首个地址写入 Worker 信任的
  `cf-connecting-ip`，防止伪造 X-Forwarded-For 欺骗限流和点赞去重。

### 函数入口的生成与提交

`vercel.json` 的构建命令是 `pnpm build && node scripts/bundle-vercel-function.mjs`：
esbuild 把 `worker/vercel/entry.ts` 连同 `@doodlebook/data-model`、`mongodb` 等依赖打成
单文件 `api/_bundle/handler.mjs`（platform node、format esm、target node24；CJS 依赖
通过 banner 注入 `createRequire`），再生成入口 `api/server.js`。

**生成的 `api/server.js` 和 `api/_bundle/handler.mjs` 必须提交进仓库**：Vercel 靠克隆
仓库扫描 `api/` 目录发现函数，被 gitignore 的生成文件检测不到，构建会报
`[unused_function] The pattern "api/server.js" defined in functions doesn't match any
Serverless Functions`。生成脚本幂等，每次构建重新生成。

`api/server.js` 导出**命名 HTTP 方法**（GET/POST/PUT/DELETE/PATCH/HEAD/OPTIONS），
不导 default export：Vercel 的 Node 运行时把 bare default export 当旧式
`(req, res) => void` 签名处理，返回的 Response 被直接忽略——函数不报错但 hang 到
300 秒超时。导出命名方法才会启用 fetch 风格 API。

### 首次部署

1. **建 Atlas 集群**：与 Netlify 方案第 1 步完全相同（M0 免费、数据库用户
   `Read and write to any database`、Network Access 放开 `0.0.0.0/0`），复制连接串。

2. **生成两个密钥**（本地执行）：

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   ```

   `EMAIL_ENCRYPTION_KEY` 开始收稿后不要再换，否则已存的邮箱解不开。

3. **导入仓库到 Vercel**：vercel.com → Add New → Project → Import an existing
   project → GitHub → 选 `doodlebook` 仓库。构建设置从 `vercel.json` 自动读好：
   构建命令（含函数预打包）、发布目录 `apps/web/dist`、函数 `api/server.js`
   （`includeFiles: apps/web/dist/**`）和 rewrites。

4. **配置环境变量**（项目设置 → Environment Variables）：

   | 变量                   | 类型   | 说明                                              |
   | ---------------------- | ------ | ------------------------------------------------- |
   | `MONGO_URI`            | Secret | Atlas 连接串（`mongodb+srv://user:***@…`）        |
   | `PUBLIC_APP_URL`      | Config | 最终 https 地址                                   |
   | `ADMIN_USERNAME`       | Secret | 管理后台用户名（默认 `admin`）                     |
   | `ADMIN_PASSWORD`       | Secret | 后台密码（第 2 步生成）                            |
   | `EMAIL_ENCRYPTION_KEY` | Secret | 邮箱加密密钥（第 2 步生成，收稿后不要换）          |

   **`PUBLIC_APP_URL` 必须选 Config 类型**：带 `PUBLIC_` 框架前缀的变量不能用
   Secret 保存（Vercel 平台限制，保存会被直接拒绝）。可选变量同 Netlify 一节。

5. **添加自定义域名**：Domains → Add Domain → 输入域名 → Vercel 给出 DNS 记录
   指引：在域名 DNS 商（Cloudflare 等）把 CNAME 指向 Vercel 给的
   `xxx.vercel-dns-017.com`（每个项目一个专属值），代理状态保持「仅 DNS」（不要开
   灰云代理，Vercel 会接管 SSL）。生效后验证 `https://你的域名/api/health` 返回
   `"status":"ok"`，再到 `/admin/login` 登录。

### 后续更新

`git push` 即可，Vercel 自动重建并部署；Atlas 和 GridFS 里的数据不动。新版本若改了
`worker/vercel/entry.ts` 或打包脚本，`api/server.js` 与 `api/_bundle/handler.mjs`
会在构建命令里自动重新生成（但记得提交）。

### 已知坑（按发现顺序）

- `[unused_function]`：`api/server.js` 被 gitignore → 生成文件提交进仓库。
- `ERR_INVALID_URL … input: '/api/config'`：rewrites 转发相对 URL → 入口重建绝对 URL。
- `request.headers.get is not a function`：运行时传 plain-object headers → `asHeaders` 包装。
- `WARN: default export returned a Response` → 函数 hang 300s 超时：default export 被当
  旧式 `(req, res) => void` 签名 → 只导出命名 HTTP 方法，不导 default。
- `PUBLIC_APP_URL` 保存被拒（Discard Changes 弹窗）：`PUBLIC_` 前缀变量必须用
  Config 类型，不能用 Secret。

## Cloudflare 附加说明

### Secrets 与变量

先分别生成管理员密码和邮箱加密密钥（不要混用）：

```bash
openssl rand -base64 24   # ADMIN_PASSWORD
openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
```

```bash
pnpm dlx wrangler@4.34.0 secret put ADMIN_PASSWORD --env production
pnpm dlx wrangler@4.34.0 secret put EMAIL_ENCRYPTION_KEY --env production
```

- `ADMIN_PASSWORD` 只用于后台登录，可以定期更换。
- `EMAIL_ENCRYPTION_KEY` 用 AES-GCM 加密投稿邮箱，必须从接收第一份投稿前固定保存；换掉后
  旧邮箱密文还需要旧密钥才能解密。接受 Base64 的 32 字节 key；其他字符串会先经 SHA-256
  派生，但不建议用弱口令。

`wrangler.jsonc` 的 `env.production.vars`：

| 变量                                                      | 说明                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------ |
| `PUBLIC_APP_URL`                                          | 生产 https 地址，Custom Domain 模式下要与 route 的 host 一致 |
| `ADMIN_USERNAME`                                          | 后台用户名，默认 `admin`                                     |
| `ALLOW_DEV_ADMIN`                                         | 生产保持 `false`                                             |
| `TURNSTILE_SITE_KEY`                                      | 启用 Turnstile 时填                                          |
| `EMBED_ALLOWED_ORIGINS` / `PUBLIC_API_ALLOWED_ORIGINS`    | 后台尚未保存白名单时的回退值                                 |
| `STATS_UTC_OFFSET_MINUTES`                                | 后台「今日新增」按该时区切日（默认 `480`）                   |
| `PUBLIC_SUBMISSION_RATE_LIMIT` / `PUBLIC_LIKE_RATE_LIMIT` | 覆盖公开接口的限流阈值                                       |

### 修改管理员用户名或密码

- 用户名：改 `wrangler.jsonc` 的 `env.production.vars.ADMIN_USERNAME`，重新部署。
- 密码：`pnpm dlx wrangler@4.34.0 secret put ADMIN_PASSWORD --env production`，再
  `pnpm deploy:production`。
- 登录会话保存在 HttpOnly Cookie 中，服务端在 `admin_sessions` 表存会话令牌哈希，最长
  有效 7 天。要强制全部重新登录：

  ```bash
  pnpm dlx wrangler@4.34.0 d1 execute doodlebook \
    --remote --env production --command "DELETE FROM admin_sessions"
  ```

- 改管理员密码不需要改 `EMAIL_ENCRYPTION_KEY`。

### 可选：Cloudflare Access

用户名/密码登录是默认方式。还要叠加上游 Cloudflare Access 时，配置
`ACCESS_TEAM_DOMAIN`、`ACCESS_AUD`，并把 `/admin*` 和 `/api/admin/*` 放进同一个 Access
应用；Worker 会继续验证 Access JWT。

### Turnstile

Turnstile 可以关闭，关闭时不需要配置 Key 和 Secret。启用顺序：

1. 创建 Turnstile Site，域名填你的站点域名。
2. Site Key 写入 `wrangler.jsonc` 的 `env.production.vars.TURNSTILE_SITE_KEY`。
3. Secret 保存：`pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production`。
4. 重新部署后，在管理后台「系统设置」启用 Turnstile。

Worker 会调用官方 Siteverify；浏览器里存在 token 不代表验证成功。

## 构建、检查与部署

```bash
pnpm check
pnpm check:production
pnpm dlx wrangler@4.34.0 deploy --dry-run --env production
pnpm deploy:production
```

`pnpm check:production` 会拒绝：仍是全零占位值的 D1 ID、非 HTTPS 公网地址、有
`env.production.routes` 但没写 `custom_domain: true` 或 host 与 `PUBLIC_APP_URL` 不一致；
没有 `routes` 时 `PUBLIC_APP_URL` 必须是 `*.workers.dev`。`deploy:production` 会自动执行该预检。

部署内容：

- Worker 脚本 `worker/src/index.ts`
- Static Assets `apps/web/dist`
- D1 binding `DB`
- R2 binding `BUCKET`
- 自定义域 route（如果配置了）

## Cloudflare 侧安全配置

建议在 Cloudflare Dashboard 配置：

- WAF Rate Limiting Rule：限制 `POST /api/works` 每 IP 的短时请求量。
- 为 `/admin*` 绑定 Access 应用。
- Bot Fight Mode 可按成本启用。
- 记录 WAF 规则 ID 到运维记录，不把规则误当成 Worker 输入校验的替代品。

Worker 层仍保留签名冷却、D1 固定窗口限流、请求大小、文件签名、事件结构和 Turnstile
校验。WAF 和 Turnstile 用于进一步抵抗分布式流量。

## 缓存

- Astro 带 hash 的静态资源由 Workers Static Assets 返回。
- 图片：30 天并带 ETag。
- 作品详情 HTML：`max-age=0, must-revalidate`。
- 作品列表/详情 API：`no-store`；配置 API 缓存 60 秒。
- 绘画记录：1 小时。
- 管理 API：`no-store`。

## 部署后冒烟测试

```bash
curl -I https://<你的域名>/
curl -s https://<你的域名>/api/health
curl -s https://<你的域名>/api/config
```

`/api/health` 的 `database`、`storage`、`configuration` 应全为 `ok`（`ok: true`）。然后人工验证：

1. 绘画、撤销/重做、刷新恢复草稿。
2. 发布包含中文昵称和留言的作品。
3. 打开 `/works/:id`，检查 og:title / og:image / og:url。
4. 验证作品自动回放、暂停、跳转、倍速和最终画面。
5. 使用未授权浏览器访问管理 API，确认 401。
6. 管理员隐藏、恢复、删除作品并查看审计日志。
7. 嵌入 `/embed?mode=full` 验证白名单与自动高度。
8. 按需导出 / 导入一次数据备份。

## 回滚

- Cloudflare：静态页面和 Worker 作为同一版本回滚（Workers 部署历史 / 重新执行
  `pnpm deploy:production`），静态资源与 Worker 一起切换。
- 结构变更同时更新完整建库 SQL 与 `database/migrations`；Cloudflare 部署前应用
  migrations，自托管 SQLite 启动时自动应用，Netlify 侧无需迁移。
- Secrets 值不入库；回滚前确认变量名称和版本仍有效。

## 版本与升级

- Wrangler `4.34.0`
- `compatibility_date = 2025-09-01`
- Astro `7.4.11`

Wrangler 保守锁定为支持 Workers Static Assets 的稳定版本。升级核心依赖前重新核对
Cloudflare 官方兼容日期和配置 schema，升级后跑 `pnpm check`。
