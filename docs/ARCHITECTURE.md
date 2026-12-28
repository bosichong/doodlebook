# Architecture

## 系统边界

Doodlebook 使用 **Astro 静态构建 + 独立 Worker 入口 + Workers Static Assets**，保持一个 Worker、一个 D1、一个 R2 和一个部署单元。

```text
Browser
  |
Cloudflare Worker
  |-- /api/*   -> REST API / Access 校验 -> D1 + R2
  |-- /media/* -> D1 key lookup -> R2
  |-- /works/:id -> D1 元数据 -> 动态注入 Open Graph HTML
  |-- /embed*  -> 静态页面 + CSP frame-ancestors
  `-- 其他页面 -> ASSETS binding -> Astro dist
```

前端静态资源位于 `apps/web/dist`。Astro 仍由 Vite 构建，但 Worker 入口保持为项目自己的 `worker/src/index.ts`。

## 存储适配层（多云部署）

`worker/src/index.ts` 里的路由与服务不直接绑定具体平台：`worker/src/platform/` 定义
`DataStore`（行式数据接口）与 `ObjectStore`（对象接口）两套接口，Cloudflare 用
`d1-store.ts` + `r2-store.ts` 实现，Netlify / Vercel 用 `worker/netlify/mongo-store.ts`
（MongoDB 文档）+ `mongo-object-store.ts`（GridFS）实现，由 `getDataStore(env)` /
`getObjectStore(env)` 按 `env.STORE` / `env.OBJECT_STORE` 选择，缺省回落 D1/R2。
自托管（SQLite + 文件系统）在 `worker/dev-data.mjs` 里模拟同样的 D1/R2 绑定。

```text
Netlify Functions v2 (netlify/functions/server.ts, 路由见 worker/netlify/routes.ts)
  |-- 业务逻辑复用 worker/src/index.ts（与 Cloudflare 完全同一份）
  |-- STORE -> worker/netlify/mongo-store.ts   (works / work_likes / audit_logs / ...)
  |-- OBJECT_STORE -> worker/netlify/mongo-object-store.ts (GridFS)
  `-- ASSETS -> worker/netlify/asset-fetcher.ts (打包进函数的 apps/web/dist)

Vercel Functions (api/server.js, 构建期由 scripts/bundle-vercel-function.mjs
  从 worker/vercel/entry.ts 生成; 全站 rewrites 转发到函数)
  `-- 同一核心 + 同一 MongoDB/GridFS 存储实现, 入口负责 Vercel 怪癖
     (相对 URL 重建 / headers 防御包装 / 客户端 IP 提取)
```

详见 [DEPLOYMENT.md](./DEPLOYMENT.md) 的 Netlify + MongoDB Atlas 和
Vercel + MongoDB Atlas 章节。

## 为什么不用 @astrojs/cloudflare

Astro 7 的 Cloudflare 集成会生成 `@astrojs/cloudflare/entrypoints/server` 作为 Worker
入口。本项目同时需要独立 REST API、R2 媒体路由和动态作品 HTML；直接使用 Astro 静态
输出可以：

- 让 Worker 持有完整路由控制权。
- 避免 Astro Adapter 与业务 API 争用唯一入口。
- 继续使用 Workers Static Assets，不增加第二个 Worker。
- 在 `/works/:id` 服务端注入 Open Graph 元数据。

以后需要 Astro SSR 时，可以在一次独立架构变更中改用 Adapter，但不能重复创建 Worker。

## 前端模块

### Drawing Engine

`packages/drawing-engine`：

- 默认 640 × 480 逻辑坐标，尺寸由系统设置决定；CSS 缩放只影响显示。
- Pointer Events、pointer capture、pointercancel、合并事件采样；手指固定线宽，手写笔按压力变粗细（`p=0.5` 时线宽 1×，范围 0.5×–1.5×），笔尖优先并取消手指误触产生的短笔画。
- 画笔与橡皮擦使用同一确定性二次曲线平滑算法。
- 透明内容层使用 `destination-out` 实现橡皮擦，再合成到白色背景。
- 每条笔迹或清空是一次历史命令；撤销后新增命令会裁剪重做分支。
- 事件不仅记录最终笔迹，还记录 undo、redo 和 clear。
- IndexedDB 草稿保存绘画、留言、昵称、邮箱和网址；刷新时恢复，发布成功后只清除绘画和留言，保留昵称、邮箱和网址。

### Recording / Replay

`packages/data-model` 定义事件与纯状态投影：

```text
stroke_start -> stroke_points -> stroke_end
undo / redo
clear
```

投影器从事件流重建 `operations + cursor + liveStroke`。绘画和回放共享这一投影规则。
`packages/replay-engine` 不依赖原始画布：

- `ReplayEngine` 接收独立 Canvas。
- 支持 Play、Pause、Restart、拖动、0.5×/2×/4×/8×。
- 新作品直接使用事件流回放，不再生成 PNG 快照。
- 旧作品快照仍记录 `eventIndex`、时间、历史游标与 R2 key，并可继续用于加速跳转。
- 撤销、重做或清空会回退到完整重放，保证正确性。

### Share Card

分享卡片已取消生成和持久化。`packages/share-card` 仍提供详情页使用的剪贴板工具，
并保留旧版卡片渲染兼容代码。

### Internationalization

`apps/web/src/features/i18n.ts` 提供无第三方依赖的轻量 i18n：

- 支持 `en`、`zh-CN`、`zh-TW`。
- 首次访问按浏览器语言自动选择，随后用 localStorage 与 Cookie 记住用户选择。
- 静态 Astro 元素使用 `data-i18n` / `data-i18n-attr`，动态模块直接调用 `t()`。
- 日期、时长、回放控制、表单校验、API 错误、管理后台和分享卡片均跟随当前语言。
- 用户作品标题、简介和昵称保持原文，不会被自动翻译。

## Worker 分层

```text
worker/src/
├── index.ts               # 路由编排与错误边界
├── routes/
│   ├── public.ts          # 配置、作品、记录
│   ├── media.ts           # R2 媒体读取
│   ├── work-page.ts       # 动态 Open Graph HTML
│   └── admin.ts           # 管理、设置、日志、清理
├── services/              # D1 / R2 / settings / audit
├── security/              # Access、Turnstile、加密、冷却
├── validators/            # multipart 与文件签名校验
└── http/                  # 统一响应、CORS、CSP、cursor
```

## 提交流程与一致性

```text
本地校验
  -> 生成 PNG 原图、WebP 缩略图和绘画事件 JSON
  -> Worker 校验文本、文件签名、大小、事件和 Turnstile
  -> 生成 UUID 与固定 R2 key
  -> 上传 R2
  -> 写入 D1（status = published）
  -> 返回 201，作品立即可公开访问
```

失败处理：

- R2 部分上传失败：删除本次所有候选 key，不创建作品。
- R2 上传成功、D1 写入失败：删除 R2 对象，并尽力写入 `cleanup_pending` 审计记录。
- 删除作品：先标记 `deleted`，再写清理任务，再删除 R2。
- R2 删除失败：审计记录为 `failed`，后台可调用 `/api/admin/cleanup/retry` 重试。
- 物理文件清理完成前可恢复；清理完成后恢复返回 409。

## Open Graph

`/works/index.html` 是 Astro 构建的详情页壳。Worker 对 `/works/:id`：

1. 从 D1 查询公开作品。
2. 读取详情页壳。
3. 服务端替换 `<title>`、description，并插入 OG / Twitter 元数据。
4. 返回无需爬虫执行 JavaScript 的 HTML。

用户文本全部经过 HTML 属性转义。

## 安全边界

- 公共 API、管理 API、媒体和页面分别设置 CORS / CSP。
- 管理 API 在 Worker 内验证管理员会话，而不是只保护前端路由；可选兼容 Cloudflare Access JWT。
- JWKS 在 Worker isolate 中缓存 5 分钟。
- `/embed` 与 `/works/:id` 的 `frame-ancestors` 只包含当前 origin 与 `EMBED_ALLOWED_ORIGINS`。
- Turnstile token 由 Worker 调用 Siteverify。
- 邮箱使用 AES-GCM 与 Worker Secret 加密。
- 冷却 Cookie 使用 HMAC-SHA256 绑定访客摘要，不公开 IP。
- 投稿与点赞使用 D1 固定窗口限流，并在读取上传正文之前执行。
- Node 生产适配器限制请求缓冲、规范化代理地址，并在停机时等待在途请求完成。

## 本地开发

`worker/dev.mjs` 是轻量 Node 适配器：

- `node:sqlite` 模拟 D1，数据库位于 `.wrangler/dev/`。
- 文件系统模拟 R2，对象位于 `.wrangler/dev/r2/`。
- SQLite 启动时自动应用 `database/migrations`，R2 对象按需从磁盘读取，不在进程内无限缓存。
- 静态文件来自 `apps/web/dist`。
- 运行同一个 `worker/src/index.ts` fetch 处理函数。

`pnpm dev:wrangler` 则在 Workerd / Miniflare 中运行同一配置。

## 性能策略

- 首页首屏只加载绘画工作台；详情页显示后动态加载回放模块并自动播放。
- 管理后台单独入口。
- 瀑布流只加载 WebP 缩略图，图片使用 lazy loading。
- 作品列表使用 `(created_at, id)` 游标分页。
- 图片返回长期 Cache-Control 与 ETag。
- 作品列表与详情 API 禁止缓存，发布、隐藏和删除立即生效；配置与不可变记录使用短/长期缓存。
- Pointer Events 全部在浏览器处理，不实时上传。
