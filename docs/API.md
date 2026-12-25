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

返回投稿开关、Turnstile、冷却、大小上限、每页数量、画布规格、项目显示信息、页面宽度
`pageWidth`（前台写入 `--content-width`）、主题色
`accentColor` / `borderColor`（前台写入 `--accent` / `--line-base`），以及首页和作品广场自定义文案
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
      "likeCount": 2,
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

不包含邮箱。

### `POST /api/works`

`multipart/form-data`：

| 字段             | 说明                                   |
| ---------------- | -------------------------------------- |
| `nickname`       | 必填，最多 30 字符                     |
| `email`          | 必填，最多 254 字符，加密保存且不公开  |
| `website`        | 选填，仅允许 http/https，最多 254 字符 |
| `title`          | 兼容旧客户端；前台已取消标题展示       |
| `description`    | 留言，选填，最多 300 字符              |
| `original`       | PNG，最大 3 MB                         |
| `thumbnail`      | WebP，最大 3 MB                        |
| `recording`      | Recording JSON，最大 2 MB              |
| `turnstileToken` | 启用 Turnstile 时必填                  |

Worker 执行：

- 文本与长度校验
- 邮箱必填与网址协议校验
- 图片/WebP/PNG 文件签名与大小校验
- Recording 结构、坐标、时间和历史序列校验
- 冷却 Cookie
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

只返回公开作品。`hidden` 和 `deleted` 返回 404。响应不含邮箱。

### `GET /api/works/:id/recording`

读取事件 JSON。新作品的 `snapshots` 为空；旧版快照仍会转换为
`snapshots[].imageData` 返回。

### `POST /api/works/:id/likes`

按 `(work_id, IP 哈希)` 唯一计数。首次点赞使 `likeCount + 1`，同一 IP 重复请求返回当前
总数，不会继续增加。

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

### `GET|PATCH /api/admin/settings`

读取或更新系统设置。启用 Turnstile 时要求站点 key 与 secret 已配置。
`canvasWidth` 范围为 `320–1600`、`canvasHeight` 范围为 `240–1200`，默认分别为
`640` / `480`，用于控制新作品的逻辑画布尺寸。
`pageWidth` 范围为 `320–1920` 像素，默认 `680`，用于页头、正文和页脚的最大宽度。
`accentColor` / `borderColor` 为 6 位十六进制色值（如 `#557694`），用于单一通用主题的主色与边线色。
首页和作品广场文案字段支持自定义覆盖；后台表单会预填当前生效的默认文案，更新时文案字段不能为空。
`pageCopy` 使用注册文 key 到字符串的映射；未知 key 和空字符串都会被拒绝。

### `GET /api/admin/logs`

参数：`limit`（1–100，默认 50）、`before`。按日志 ID 倒序；只有存在下一页时才返回
`nextBefore`。

### `POST /api/admin/cleanup/retry`

重试最新的 `cleanup_pending` 失败任务，并更新审计结果。

## CORS / OPTIONS

- 公开 API 只向当前 origin 和 `PUBLIC_API_ALLOWED_ORIGINS` 返回 CORS 头。
- 管理 API 只允许同源 CORS。
- 未允许 origin 的预检返回 403。
- 管理 API 的非预检请求若带有异源 `Origin`，返回 `403 CROSS_ORIGIN_ADMIN_REQUEST`。

## 健康检查

`GET /api/health` 会实际查询 D1 并访问 R2 binding；任一依赖失败时返回
`503 SERVICE_UNAVAILABLE`。成功响应包含 `checks.database` 与 `checks.storage`。
