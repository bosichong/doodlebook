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

返回投稿开关、Turnstile、冷却、大小上限、每页数量、画布规格和项目显示信息。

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
      "shareCardUrl": "https://draw.suiyan.cc/media/...",
      "canvasWidth": 800,
      "canvasHeight": 600,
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
| `shareCard`      | PNG，最大 3 MB                         |
| `recording`      | Recording JSON，最大 2 MB              |
| `snapshotIndex`  | 快照元数据 JSON 数组                   |
| `snapshot-0...`  | 对应 PNG，最多 64 个                   |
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

读取事件 JSON 与关联快照，向 `snapshots[].imageData` 填入 `data:image/png;base64,...`。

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

### `GET /media/:id/share-card.png`

Worker 先根据 D1 解析对象 key，再从 R2 返回。支持 ETag / If-None-Match。已删除作品
返回 404。

## 管理员接口

除本地开发外，必须携带由 Cloudflare Access 验证的 `Cf-Access-Jwt-Assertion`。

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

从 `deleted` 恢复前会检查清理日志；物理文件清理完成后返回 409。

`multipart/form-data`：

- `title`
- `nickname`
- `description`
- `shareCard`：重新生成的 PNG

任何文字变化都必须同时提交分享卡片，确保分享图与留言一致。

### `DELETE /api/admin/works/:id`

1. 状态标记为 `deleted`。
2. 写入 `cleanup_pending`。
3. 删除 R2 全部对象。
4. 更新审计结果。

若删除失败，保留可重试记录。

### `GET|PATCH /api/admin/settings`

读取或更新系统设置。启用 Turnstile 时要求站点 key 与 secret 已配置。

### `GET /api/admin/logs`

参数：`limit`、`before`。按日志 ID 倒序。

### `POST /api/admin/cleanup/retry`

重试最新的 `cleanup_pending` 失败任务，并更新审计结果。

## CORS / OPTIONS

- 公开 API 只向当前 origin 和 `PUBLIC_API_ALLOWED_ORIGINS` 返回 CORS 头。
- 管理 API 只允许同源 CORS。
- 未允许 origin 的预检返回 403。
