# Deployment

## 部署平台

Doodlebook 支持多种正式生产方式，它们使用同一份 Worker 请求处理代码：

| 平台                | 命令 / 入口                    | 存储                           | 适用场景                             |
| ------------------- | ------------------------------ | ------------------------------ | ------------------------------------ |
| Cloudflare Workers  | `pnpm deploy:production`       | Cloudflare D1 + R2             | 免运维、自动扩展                     |
| Netlify + MongoDB   | 连接仓库到 Netlify             | MongoDB Atlas（文档 + GridFS） | 不用 Cloudflare 账号、不想维护服务器 |
| 自有服务器 + Docker | `docker compose up -d --build` | 命名卷 `doodlebook-data`       | VPS、独服、NAS、支持 Docker 的云主机 |
| Node.js + systemd   | `pnpm start:server`            | `DATA_DIR` 本地目录            | 不使用容器的 Linux 主机              |

自有服务器的完整 Docker、反向代理、systemd、备份和更新步骤见
[SELF_HOSTING.md](./SELF_HOSTING.md)。

## Cloudflare Workers

### 目标资源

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

本地环境与生产环境是两套独立数据：

| 环境            | 入口                           | D1                                | R2                   | 是否自动同步 |
| --------------- | ------------------------------ | --------------------------------- | -------------------- | ------------ |
| 本地部署        | `pnpm local:start`             | `.wrangler/dev/doodlebook.sqlite` | `.wrangler/dev/r2/`  | 否           |
| Cloudflare 生产 | `pnpm deploy:production`       | Cloudflare 远程 D1                | Cloudflare 远程 R2   | 否           |
| Netlify 生产    | `git push`（Netlify 自动构建） | MongoDB Atlas 库 `MONGO_DB`       | GridFS（同库）       | 否           |
| Docker 生产     | `docker compose up -d --build` | 卷 `doodlebook-data`              | 卷 `doodlebook-data` | 否           |

本地模式使用 Node SQLite 与文件系统适配器，不使用 Cloudflare 凭据；生产部署显式使用
`--env production`。本地数据目录、SQLite 文件和 `backups/` 均被 Git 忽略。

## Netlify + MongoDB Atlas

与 Cloudflare 方案共用同一份 `worker/src/index.ts`，只把存储换成 MongoDB：
`worker/netlify/mongo-store.ts` 实现文档存储（works / work_likes / audit_logs /
system_settings / admin_sessions / admin_login_attempts / request_rate_limits），
`worker/netlify/mongo-object-store.ts` 用 GridFS 存原图、缩略图、录屏和快照。
`netlify/functions/server.ts` 是唯一的 Functions v2 入口，路由与 `wrangler.jsonc`
的 `run_worker_first` 对齐（清单在 `worker/netlify/routes.ts`），静态页仍由 Netlify CDN
托管，`netlify.toml` 把 `apps/web/dist` 一起打进函数用于 `/works/:id` 元数据注入和 404 页。

构建时 `netlify.toml` 的构建命令会多跑一步 `node scripts/bundle-netlify-function.mjs`：
用 esbuild 把 `server.ts` 连同 `@doodlebook/data-model`、`mongodb` 等依赖打成单个
`.netlify-functions/_bundle/handler.mjs`，再写一个入口 `.netlify-functions/server.mjs`
（`export const config = { path: [...] }` 用字面量写死，因为 Netlify 只认源码里的字面
量路由表；整个目录已 gitignore）。原因有两个：Netlify 自带的 esbuild 打包不会内联 pnpm
workspace 包（`@doodlebook/data-model` 会变成裸 import，运行时报 `Cannot find package`）；
而预打包后的单文件里 `config` 是 `export { config }` 形式，Netlify 解析不到路由。
`netlify.toml` 的 `[functions] directory` 因此指向 `.netlify-functions`。

### 首次部署

1. MongoDB Atlas：在 cloud.mongodb.com 创建免费 M0 集群，Database Access 建用户
   （对 `doodlebook` 库 readWrite），Network Access 允许 `0.0.0.0/0`（Netlify 函数出口
   IP 不固定）。复制连接串。
2. Netlify：Add new site → Import an existing project → GitHub → 选本仓库。构建命令
   `pnpm build`、发布目录 `apps/web/dist`、函数目录 `netlify/functions` 和
   `included_files` 全部由 `netlify.toml` 决定，无需在界面里改；Netlify 会自动安装 pnpm。
3. 环境变量（Site configuration → Environment variables）：

| 变量                                                      | 必填 | 说明                                                         |
| --------------------------------------------------------- | ---- | ------------------------------------------------------------ |
| `MONGO_URI`                                               | 是   | Atlas 连接串，`mongodb+srv://user:pass@cluster.mongodb.net`  |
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

4. 保存变量后重新部署一次（Deploys → Trigger deploy），让函数读到它们。
5. 验证：`https://你的域名/api/health` 的 `database`、`storage`、`configuration` 都是
   `ok`；`/admin/login` 能登录；发布一条带邮箱的作品并确认 `/media/:id/original.png`、
   回放、后台「查看邮箱」正常。

数据库集合与索引不用手工建：函数首次连接时 `ensureMongoIndexes` 会创建（含
`work_likes` 的 `(work_id, ip_hash)` 唯一索引；遇到旧重复数据会先自动去重）。

### 后续更新与限制

- 更新：`git push` 即可，Netlify 自动重建部署，Atlas 与 GridFS 数据不动。没有
  migration 步骤，Mongo 侧字段都是无模式的，新增列/字段不需要迁移。
- **6 MB 限制**：Netlify 函数缓冲请求和响应各 6 MB。备份导入（`POST /api/admin/backup/import`）
  的 JSON、备份导出的响应、以及一次特别大的投稿（PNG + 录屏 multipart）都要小于这个值；
  超出会得到 Netlify 的 413/502，而不是应用的 JSON 错误。数据量大时先用 Cloudflare 或
  自托管导出备份。
- 函数超时 60 秒；备份导出导入这类批量操作在数据多时也可能触顶。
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

## 版本

- Wrangler `4.34.0`
- `compatibility_date = 2025-09-01`
- Astro `7.4.11`

Wrangler 保守锁定为支持 Workers Static Assets 的稳定版本。升级核心依赖前应重新核对
Cloudflare 官方兼容日期和配置 schema。

### 首次创建资源

```bash
pnpm install
pnpm dlx wrangler@4.34.0 login

pnpm dlx wrangler@4.34.0 d1 create doodlebook
pnpm dlx wrangler@4.34.0 r2 bucket create doodlebook
```

将 `wrangler.jsonc` 中两处 D1 `database_id` 从
`00000000-0000-4000-8000-000000000001` 替换为真实 ID。生产环境应使用
`--env production`。

使用自己的域名时，同时修改 `env.production.routes[0].pattern` 与
`env.production.vars.PUBLIC_APP_URL`。

### D1 建库

本地：

```bash
pnpm dlx wrangler@4.34.0 d1 execute doodlebook --local --env production --file=database/schema.sql
```

生产：

```bash
pnpm dlx wrangler@4.34.0 d1 execute doodlebook --remote --env production --file=database/schema.sql
```

`database/schema.sql` 是当前完整建库脚本，可重复执行；Worker 启动时不自动建表。

已有生产库升级时执行增量 migration：

```bash
pnpm dlx wrangler@4.34.0 d1 migrations apply doodlebook \
  --remote \
  --env production
```

新库执行完整建库脚本后也运行一次 migrations，使 D1 的 migration 记录保持一致。

## 本地完整部署

不依赖 Cloudflare 账号的本地部署：

```bash
pnpm install
pnpm local:start
```

访问 `http://127.0.0.1:8787`，管理后台为
`http://127.0.0.1:8787/admin`。`worker/dev.mjs` 会自动创建本地 SQLite、文件型 R2，
默认管理员为 `admin / admin`，首次访问会跳转到 `/admin/login`。

验证本地静态资源、发布、回放数据、设置、编辑、隐藏、恢复、日志、删除和 R2 清理：

```bash
pnpm local:smoke
```

本地冒烟验证使用系统临时目录，不会修改正式的本地数据，也不会接触生产数据。

## Cloudflare Secrets / Vars

先分别生成管理员密码和邮箱加密密钥：

```bash
openssl rand -base64 24   # 管理员密码
openssl rand -base64 32   # 邮箱加密密钥
```

写入生产 Secret：

```bash
pnpm dlx wrangler@4.34.0 secret put ADMIN_PASSWORD --env production
pnpm dlx wrangler@4.34.0 secret put EMAIL_ENCRYPTION_KEY --env production
```

命令会提示粘贴对应值。`ADMIN_PASSWORD` 与 `EMAIL_ENCRYPTION_KEY` 用途完全不同：

- `ADMIN_PASSWORD` 只是后台登录密码，可以定期更换。
- `EMAIL_ENCRYPTION_KEY` 用于 AES-GCM 加密投稿邮箱，必须从接收第一份投稿前就固定保存；
  更换后旧邮箱密文仍需旧密钥才能解密。
- Worker 接受 Base64 的 32 字节 key；其他字符串会先经 SHA-256 派生，但不建议使用弱口令。

在 `wrangler.jsonc` 的 `env.production.vars` 中配置：

- `PUBLIC_APP_URL=https://draw.suiyan.cc`
- `ADMIN_USERNAME`（默认 `admin`，可修改）
- `TURNSTILE_SITE_KEY`
- `EMBED_ALLOWED_ORIGINS`（后台尚未保存域名白名单时的回退值）
- `PUBLIC_API_ALLOWED_ORIGINS`
- `STATS_UTC_OFFSET_MINUTES`（当前站点为 `480`，后台“今日新增”按该时区切日）

升级已有数据库时需执行 migration，`0002_system_settings_embed_origins.sql` 会为
`system_settings` 增加后台可编辑的嵌入域名白名单字段。部署后在管理后台“系统设置”中
配置允许嵌入的域名即可立即生效。

生产环境必须通过 Secret 设置强 `ADMIN_PASSWORD`，不要使用本地默认密码。部署后访问
`https://draw.suiyan.cc/admin/login` 登录；会话保存在 HttpOnly Cookie 中，服务端在
`admin_sessions` 表保存会话令牌哈希。

### 修改管理员用户名或密码

- 修改用户名：编辑 `wrangler.jsonc` 中 `env.production.vars.ADMIN_USERNAME`。
- 修改密码：

```bash
pnpm dlx wrangler@4.34.0 secret put ADMIN_PASSWORD --env production
pnpm deploy:production
```

已有登录会话最长有效 7 天。需要强制全部重新登录时，清空会话表：

```bash
pnpm dlx wrangler@4.34.0 d1 execute doodlebook \
  --remote \
  --env production \
  --command "DELETE FROM admin_sessions"
```

修改管理员密码不需要修改 `EMAIL_ENCRYPTION_KEY`。

## 可选：Cloudflare Access

用户名/密码登录是默认方式。若还要叠加上游 Cloudflare Access，可配置
`ACCESS_TEAM_DOMAIN`、`ACCESS_AUD`，并将 `/admin*` 和 `/api/admin/*` 放进同一个
Access 应用；Worker 会继续验证 Access JWT。

## Turnstile

Turnstile 可以关闭，此时不需要配置它的 Key 与 Secret。需要启用的顺序如下：

1. 创建 Turnstile Site，域名填写 `draw.suiyan.cc`。
2. Site Key 写入 `wrangler.jsonc` 的 production `TURNSTILE_SITE_KEY`。
3. Secret 通过下方命令保存：

   ```bash
   pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production
   ```

4. 在管理后台“系统设置”启用 Turnstile。

Worker 会调用官方 Siteverify；浏览器只存在 token 不代表验证成功。

## 构建、检查与部署

```bash
pnpm check
pnpm check:production
pnpm dlx wrangler@4.34.0 deploy --dry-run --env production
pnpm deploy:production
```

`pnpm check:production` 会拒绝仍使用全零占位值的 D1 ID、非 HTTPS 公网地址，以及既没有
Custom Domain 路由、又不在 `*.workers.dev` 下的配置。`deploy:production` 会自动执行该预检。

部署内容：

- Worker 脚本 `worker/src/index.ts`
- Static Assets `apps/web/dist`
- D1 binding `DB`
- R2 binding `BUCKET`
- 自定义域 route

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
- 作品列表/详情 API：`no-store`，保证发布、隐藏和删除立即生效；配置 API 缓存 60 秒。
- 绘画记录：1 小时。
- 管理 API：`no-store`。

## 部署后冒烟测试

```bash
curl -I https://draw.suiyan.cc/
curl -s https://draw.suiyan.cc/api/health
curl -s https://draw.suiyan.cc/api/config
```

然后人工验证：

1. 绘画、撤销/重做、刷新恢复草稿。
2. 发布包含中文标题和简介的作品。
3. 打开 `/works/:id`，检查 og:title / og:image / og:url。
4. 验证作品默认自动回放、暂停、跳转、倍速和最终画面。
5. 使用未授权浏览器访问管理 API，确认 401。
6. 管理员隐藏、恢复、删除作品并查看审计日志。
7. 在 `https://suiyan.cc` 的测试文章嵌入 `/embed?mode=full`。

## 回滚

- 静态页面和 Worker 作为同一版本回滚。
- 结构变更同时更新完整建库 SQL 与 `database/migrations`；Cloudflare 在部署前应用
  migrations，自托管 SQLite 会在启动时自动应用。
- Secrets 值不入库；回滚前确认变量名称和版本仍有效。

## 当前环境说明

本仓库完成时执行环境没有外网、Cloudflare 凭证和 Wrangler 本地缓存，因此实际云端资源
创建、`wrangler deploy --dry-run` 与生产部署需要在联网环境完成。应用代码、配置占位、
建库 SQL 和本地 SQLite/R2 完整流程已经验证。
