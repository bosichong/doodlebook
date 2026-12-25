# Deployment

## 目标资源

- 一个 Worker：`doodlebook-production`
- 一个 D1：`doodlebook`
- 一个 R2：`doodlebook`
- 一个 Turnstile Site
- 自定义域：`draw.suiyan.cc`

开发环境使用 `wrangler dev` / Node 本地模拟，不与生产 D1、R2 共享数据。

## 版本

- Wrangler `4.34.0`
- `compatibility_date = 2025-09-01`
- Astro `7.4.11`

Wrangler 保守锁定为支持 Workers Static Assets 的稳定版本。升级核心依赖前应重新核对
Cloudflare 官方兼容日期和配置 schema。

## 首次创建资源

```bash
pnpm install
pnpm exec wrangler login

pnpm exec wrangler d1 create doodlebook
pnpm exec wrangler r2 bucket create doodlebook
```

将 `wrangler.jsonc` 中两处 D1 `database_id` 从
`00000000-0000-4000-8000-000000000001` 替换为真实 ID。生产环境应使用
`--env production`。

## D1 建库

本地：

```bash
pnpm exec wrangler d1 execute doodlebook --local --env production --file=database/schema.sql
```

生产：

```bash
pnpm exec wrangler d1 execute doodlebook --remote --env production --file=database/schema.sql
```

`database/schema.sql` 是当前完整建库脚本，可重复执行；Worker 启动时不自动建表。

已有生产库升级时执行增量 migration：

```bash
pnpm exec wrangler d1 migrations apply doodlebook \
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

## Secrets / Vars

生产 secrets：

```bash
pnpm exec wrangler secret put EMAIL_ENCRYPTION_KEY --env production
pnpm exec wrangler secret put ADMIN_PASSWORD --env production
pnpm exec wrangler secret put TURNSTILE_SECRET_KEY --env production
```

`EMAIL_ENCRYPTION_KEY` 建议使用至少 32 字节随机值；Worker 接受 Base64 的 32 字节 key，
其他字符串会先经 SHA-256 派生。

在 `wrangler.jsonc` 的 `env.production.vars` 中配置：

- `PUBLIC_APP_URL=https://draw.suiyan.cc`
- `ADMIN_USERNAME`（默认 `admin`，可修改）
- `TURNSTILE_SITE_KEY`
- `EMBED_ALLOWED_ORIGINS`
- `PUBLIC_API_ALLOWED_ORIGINS`
- `STATS_UTC_OFFSET_MINUTES`（当前站点为 `480`，后台“今日新增”按该时区切日）

生产环境必须通过 Secret 设置强 `ADMIN_PASSWORD`，不要使用本地默认密码。部署后访问
`https://draw.suiyan.cc/admin/login` 登录；会话保存在 HttpOnly Cookie 中，服务端在
`admin_sessions` 表保存会话令牌哈希。

## 可选：Cloudflare Access

用户名/密码登录是默认方式。若还要叠加上游 Cloudflare Access，可配置
`ACCESS_TEAM_DOMAIN`、`ACCESS_AUD`，并将 `/admin*` 和 `/api/admin/*` 放进同一个
Access 应用；Worker 会继续验证 Access JWT。

## Turnstile

1. 创建 Turnstile Site，域名填写 `draw.suiyan.cc`。
2. Site Key 写入 `TURNSTILE_SITE_KEY`。
3. Secret 通过 `wrangler secret put TURNSTILE_SECRET_KEY` 保存。
4. 在管理后台“系统设置”启用 Turnstile。

Worker 会调用官方 Siteverify；浏览器只存在 token 不代表验证成功。

## 构建、检查与部署

```bash
pnpm check
pnpm build
pnpm exec wrangler deploy --dry-run --env production
pnpm exec wrangler deploy --env production
```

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

Worker 层仍保留签名冷却、请求大小、文件签名、事件结构和 Turnstile 校验。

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
- 数据模型确定前不维护增量 migration；结构变更时更新完整建库 SQL，并重新生成测试/本地库。
- Secrets 值不入库；回滚前确认变量名称和版本仍有效。

## 当前环境说明

本仓库完成时执行环境没有外网、Cloudflare 凭证和 Wrangler 本地缓存，因此实际云端资源
创建、`wrangler deploy --dry-run` 与生产部署需要在联网环境完成。应用代码、配置占位、
建库 SQL 和本地 SQLite/R2 完整流程已经验证。
