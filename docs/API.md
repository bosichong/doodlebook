# API

统一响应：

```json
{
  "ok": true,
  "data": {}
}
```

```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable message",
    "details": {}
  }
}
```

## 公开接口

### `GET /api/config`

返回投稿开关、Turnstile、冷却、大小上限、作品广场默认显示个数、画布规格、项目显示信息、页面宽度
`pageWidth`（前台写入 `--content-width`）、默认语言 `defaultLocale`（`auto` / `zh-CN` / `zh-TW` / `en`，`auto` 跟随浏览器语言；访客没手动选过语言时生效）、主题色
`accentColor` / `borderColor`（前台写入 `--accent` / `--line-base`）、嵌入颜色适配
宿主嵌入页地址 `hostEmbedUrl`（嵌入页前端读取：独立站点关闭时的跳转目标，
嵌入态详情页「返回」按钮和仅留言墙嵌入页「我也要画画」链接都用它）。
`embedTheme`（`light` / `dark`，默认 `light`，决定透明底嵌入页和嵌入里的作品详情的文字/边线深浅），以及首页和作品广场自定义文案
`homeEyebrow` / `homeTitle` / `homeLead`、
`galleryEyebrow` / `galleryHeading` / `galleryLead` / `galleryTitle` / `galleryDescription`
（空字符串表示使用前台内置多语言文案），并通过 `pageCopy` 对象下发页脚等通用自定义文案。

### `GET /api/works`

参数：

- `limit`：4–50，默认取系统设置。
- `cursor`：上一页返回的不透明游标。

只返回 `status = published`，按 `created_at DESC, id DESC` 排序。

```json
{
  "items": [
    {
      "id": "uuid",
      "title": "Title",
      "description": "Message",
      "nickname": "Author",
      "website": "https://example.com/",
      "avatarHash": "b7847eb128b50c6e0479a94b88f24d52",
      "likeCount": 2,
      "liked": true,
      "imageUrl": "https://draw.suiyan.cc/media/...",
      "thumbnailUrl": "https://draw.suiyan.cc/media/...",
      "canvasWidth": 640,
      "canvasHeight": 480,
      "duration": 1234,
      "createdAt": 0,
      "updatedAt": 0
    }
  ],
  "nextCursor": null
}
```

不包含邮箱。`avatarHash` 为投稿邮箱（去空格、转小写）的 MD5，供前端拼接
Gravatar 兼容头像地址（如 `https://cravatar.cn/avatar/<hash>`）；没填邮箱时为 `null`，
前端改用昵称首字母圆形头像。

### `POST /api/works`

`multipart/form-data`：

| 字段             | 说明                                                                |
| ---------------- | ------------------------------------------------------------------- |
| `nickname`       | 必填，最多 20 字符                                                  |
| `email`          | 选填，最多 254 字符，加密保存且不公开                               |
| `website`        | 选填，仅允许 http/https，最多 254 字符                              |
| `title`          | 兼容旧客户端；前台已取消标题展示                                    |
| `description`    | 留言，选填，上限取后台 `maxDescriptionLength`（默认 500）           |
| `original`       | PNG，最大 3 MB                                                      |
| `thumbnail`      | WebP，最大 3 MB（浏览器不支持 canvas 编码 WebP 时回落 PNG，也接受） |
| `recording`      | Recording JSON，最大 2 MB                                           |
| `turnstileToken` | 启用 Turnstile 时必填                                               |

Worker 执行：

- 文本与长度校验
- 邮箱与网址格式校验
- 图片/WebP/PNG 文件签名与大小校验（缩略图按真实字节判 `content-type`）
- Recording 结构、坐标、时间和历史序列校验
- 冷却 Cookie
- D1 固定窗口限流：默认每个访客每 10 分钟最多 20 次投稿请求
- Turnstile Siteverify
- 邮箱 AES-GCM
- UUID 与 R2 key 生成
- R2 上传、D1 写入、失败清理

成功返回 `201`：

```json
{
  "ok": true,
  "data": {
    "work": {
      "id": "uuid"
    }
  }
}
```

### `GET /api/works/:id`

只返回公开作品。`hidden` 和 `deleted` 返回 404。响应不含邮箱；`liked`
表示当前请求 IP 是否已对该作品点赞。

### `GET /api/works/:id/recording`

读取事件 JSON。新作品的 `snapshots` 为空；旧版快照仍会转换为
`snapshots[].imageData` 返回。

### `POST /api/works/:id/likes`

按 `(work_id, IP 哈希)` 唯一计数。首次点赞使 `likeCount + 1`，同一 IP 重复请求返回当前
总数，不会继续增加。

公开点赞默认每个访客 IP 每 10 分钟最多 120 次请求。可通过
`PUBLIC_SUBMISSION_RATE_LIMIT` 与 `PUBLIC_LIKE_RATE_LIMIT` 调整，超限返回
`429 RATE_LIMITED` 和 `Retry-After`。

```json
{
  "ok": true,
  "data": {
    "liked": true,
    "likeCount": 2
  }
}
```

## 媒体

### `GET /media/:id/original.png`

### `GET /media/:id/thumbnail.webp`

### `GET /media/:id/share-card.png`（旧版兼容）

Worker 先根据 D1 解析对象 key，再从 R2 返回。支持 ETag / If-None-Match。已删除或隐藏
作品返回 404。

## 管理员接口

先调用 `POST /api/admin/login` 获取会话 Cookie；之后请求 `/api/admin/*` 时浏览器会自动
携带该 Cookie。生产环境 Cookie 使用 `HttpOnly`、`SameSite=Lax` 和 `Secure`。

仍兼容 Cloudflare Access 的 `Cf-Access-Jwt-Assertion`，但不是必需条件。

### `POST /api/admin/login`

```json
{
  "username": "admin",
  "password": "your-password"
}
```

成功返回 `200` 并设置 `doodlebook_admin_session` HttpOnly Cookie；用户名或密码错误返回
`401 INVALID_CREDENTIALS`。同一 IP 在 15 分钟内失败 5 次或同一账户累计失败 50 次后
返回 `429 LOGIN_RATE_LIMITED` 和 `Retry-After`。

### `POST /api/admin/logout`

删除当前 D1 会话并清除 Cookie。

### `GET /api/admin/stats`

返回总数、公开、隐藏、删除和今日作品数。

### `GET /api/admin/works`

参数：`status`、`q`、`cursor`、`limit`。可查看公开、隐藏和删除记录。

### `PATCH /api/admin/works/:id`

JSON：

```json
{ "status": "published" }
```

允许状态：

- `published`
- `hidden`
- `deleted`

从 `deleted` 恢复前会检查清理日志和全部 R2 对象；物理文件已清理或只清理了部分对象时
返回 409，避免恢复出缺少文件的作品。

`multipart/form-data`：

- `title`
- `nickname`
- `description`
  只更新文字字段，不再生成任何派生图片。

### `DELETE /api/admin/works/:id`

1. 状态标记为 `deleted`。
2. 写入 `cleanup_pending`。
3. 删除 R2 全部对象。
4. 更新审计结果。

若删除失败，保留可重试记录。

### `GET /api/admin/works/:id/email`

按需解密并返回该作品的投稿邮箱：`{ email: string | null }`。没有邮箱或工作已无记录时
`email` 为 `null`；`EMAIL_ENCRYPTION_KEY` 未配置或密文损坏时返回 `EMAIL_ENCRYPTION_UNCONFIGURED` / `EMAIL_DECRYPT_FAILED`。
每次读取都会写入一条 `view_email` 审计日志（不含邮箱明文）。响应 `cache-control: no-store`。

### `GET /api/admin/backup/export`

导出完整数据备份（`Content-Disposition: attachment; filename="doodlebook-backup-<UTC时间>.json"`），
JSON 结构为 `BackupFile`：`format`（`doodlebook-backup`）、`version`（1）、`exportedAt`、
`settings`（全部系统设置）、`works`（含状态、时间、昵称/留言/网站、邮箱密文、点赞的 `ip_hash` 列表）
与 `objects`（所有 R2 对象按 key → base64，包含原图、缩略图、分享卡、录屏事件 JSON、快照）。
写入 `backup_export` 审计日志；媒体对象原始总量超过 32 MB 或最终 JSON 超过
64 MB 时返回 `413 BACKUP_TOO_LARGE`。公开或隐藏作品缺少原图、缩略图或 recording
时返回 `409 BACKUP_MISSING_OBJECTS`。

### `POST /api/admin/backup/import`

请求体为 `application/json` 的备份文件内容（上限 64 MB）。导入前会完整校验：
格式/版本、与投稿一致的昵称/留言/网址规则、对象 key 必须以 `doodlebook/` 开头、
非删除作品的原图与缩略图结构/尺寸，以及 recording。校验失败返回
`400 INVALID_BACKUP` / `UNSUPPORTED_BACKUP_VERSION`，不会写入任何数据。备份启用
Turnstile 但当前环境没有 Site Key/Secret 时返回 `400 TURNSTILE_UNCONFIGURED`。
校验通过后先写 R2 对象再按 ID upsert 作品与点赞（同 ID 覆盖，其余现有作品保留），并用备份里的
`settings` 覆盖系统设置；作品、点赞和设置的数据库写入在同一个 D1 batch 中完成。
返回 `{ works, created, updated, objects, skippedObjects }`，
写入 `backup_import` 审计日志。邮箱保持密文，恢复后在密钥相同的情况下仍可在后台查看。

### `GET|PATCH /api/admin/settings`

读取或更新系统设置。启用 Turnstile 时要求站点 key 与 secret 已配置。
`canvasWidth` 范围为 `320–1600`、`canvasHeight` 范围为 `240–1200`，默认分别为
`640` / `480`，用于控制新作品的逻辑画布尺寸。
`pageWidth` 范围为 `320–1920` 像素，默认 `700`，用于页头、正文和页脚的最大宽度。
`galleryPageSize` 范围为 `4–50`，默认 `9`，控制作品广场初始加载以及每次「加载更多」拉取的作品个数。`maxDescriptionLength` 范围为 `10–2000`，默认 `500`，控制访客留言字数上限，并通过 `/api/config` 下发给前台。
`defaultLocale` 为 `auto` / `zh-CN` / `zh-TW` / `en` 之一，默认 `auto`（跟随浏览器语言）；它只在访客未手动切换过语言时生效（访客自己的选择保存在浏览器里，优先于该设置）。
`embedAllowedOrigins` 为逗号分隔的嵌入来源白名单，允许 `http://`、`https://` 和
`https://*.example.com` 子域通配写法；`*` 允许任意网站嵌入，空字符串仅允许本站嵌入。
它直接控制 `/embed` 响应的 CSP `frame-ancestors`。
`accentColor` / `borderColor` 为 6 位十六进制色值（如 `#557694`），用于单一通用主题的主色与边线色。
`embedTheme` 为 `light` / `dark`（默认 `light`）：嵌入页背景透明，只切换文字和边线的深浅，管理员按宿主页面背景选择；设置读不到时前台退回系统深浅。
`standaloneSiteEnabled` 默认 `false`：关闭时独立应用页面（`/`、`/gallery`）不开放，
显示「独立站点页面未启用」提示页，3 秒后跳转。跳转目标由 `hostEmbedUrl` 决定
（填宿主嵌入页地址如 `https://example.com/draw` 则跳过去；留空则显示「站点页面已关闭展示」提示页，不跳转）。
项目只通过 `/embed?mode=…` 嵌入视图、`/works/:id`、`/admin`、API 与媒体访问；`/docs`、`/about`、`/privacy` 照常可看。开启后恢复完整站点。
`hostEmbedUrl` 必须为空或以 `http://` / `https://` 开头，最长 500 字符。
首页和作品广场文案字段支持自定义覆盖；后台表单会预填当前生效的默认文案，更新时文案字段不能为空。
`pageCopy` 使用注册文 key 到字符串的映射；未知 key 和空字符串都会被拒绝。

### `GET /api/admin/logs`

参数：

- `limit`（1–100，默认 50）、`before`：按日志 ID 倒序分页，只有存在下一页时才返回 `nextBefore`。
- `operation`：按动作精确过滤（如 `like_work`、`submit_work`、`admin_login`；`all` 或不传为全部）。
- `q`：模糊搜索（不区分大小写，最长 200 字符），匹配 `operation`、`actor`、`work_id` 和
  `details` JSON 文本（因此可搜 IP、浏览器 User-Agent、昵称等）。
- `from` / `to`：毫秒时间戳，过滤 `created_at` 区间（含端点）；非法值返回 `400 INVALID_TIME_RANGE`。

每条日志的 `details` 含 `ip`、`userAgent`，管理操作另含 `changes`（参数修改前后值）或
`page` / `tab`（访问的后台界面）。

### `GET /api/admin/logs/export`

参数同 `GET /api/admin/logs` 的过滤项（`operation`、`q`、`from`、`to`），按日志 ID 升序导出
最多 10000 条为 CSV（`text/csv; charset=utf-8`，带 BOM，方便 Excel 打开），列：
`id, created_at_ms, time_iso, operation, result, actor, work_id, ip, user_agent, details`。
响应头 `x-log-count` 为条数、`x-log-truncated` 为是否超出上限；文件名
`doodlebook-logs-<UTC时间>.csv`。导出动作本身会写一条 `logs_export` 审计日志。

### `POST /api/admin/view`

记录管理员访问后台界面：JSON 体 `{ "page": "/admin", "tab": "logs" }`（`page` 必填，
最长 120；`tab` 可选，最长 60）。写入一条 `admin_view` 审计日志，附带请求 IP 与
User-Agent。

### `POST /api/admin/cleanup/retry`

重试最新的 `cleanup_pending` 失败任务，并更新审计结果。

## CORS / OPTIONS

- 公开 API 只向当前 origin 和 `PUBLIC_API_ALLOWED_ORIGINS` 返回 CORS 头。
- 管理 API 只允许同源 CORS。
- 未允许 origin 的预检返回 403。
- 管理 API 的非预检请求若带有异源 `Origin`，返回 `403 CROSS_ORIGIN_ADMIN_REQUEST`。

## 健康检查

`GET /api/health` 会实际查询 D1、访问 R2 binding，并在生产环境检查 HTTPS 公网地址、
管理员密码、邮箱密钥及已启用 Turnstile 的密钥。任一依赖或配置不可用时返回
`503 SERVICE_UNAVAILABLE`，错误详情的 `checks` 不包含任何 Secret 值。
