# Data Model

## D1

完整建库脚本位于 `database/schema.sql`，包含全部表、索引和默认设置。

### works

| 字段              | 类型      | 说明                               |
| ----------------- | --------- | ---------------------------------- |
| `id`              | TEXT PK   | UUID                               |
| `title`           | TEXT      | 旧版兼容字段，前台已取消标题       |
| `description`     | TEXT      | 留言，最多 300 字符                |
| `nickname`        | TEXT      | 最多 30 字符                       |
| `website`         | TEXT      | 可选公开网址，只允许 http/https    |
| `email_encrypted` | TEXT NULL | AES-GCM 密文，不公开               |
| `image_key`       | TEXT      | PNG 原图 key                       |
| `thumbnail_key`   | TEXT      | WebP key                           |
| `share_key`       | TEXT      | 1200 × 630 PNG key                 |
| `recording_key`   | TEXT      | 事件 JSON key                      |
| `snapshot_key`    | TEXT NULL | JSON 数组，保存快照 key 列表       |
| `canvas_width`    | INTEGER   | 固定 800                           |
| `canvas_height`   | INTEGER   | 固定 600                           |
| `duration`        | INTEGER   | 绘画时长，毫秒                     |
| `status`          | TEXT      | `published` / `hidden` / `deleted` |
| `created_at`      | INTEGER   | 毫秒时间戳                         |
| `updated_at`      | INTEGER   | 毫秒时间戳                         |

索引：

- `created_at DESC`
- `status`
- `(status, created_at DESC, id DESC)` 用于公开游标分页
- `id`

### system_settings

单行 `id = 'global'`：

- `submission_enabled`
- `turnstile_enabled`
- `submission_cooldown_ms`
- `max_recording_bytes`
- `max_image_bytes`
- `gallery_page_size`
- `page_title`
- `project_id`
- `updated_at`

### work_likes

- `work_id`：关联作品
- `ip_hash`：使用服务端密钥计算的 IP HMAC，不保存原始 IP
- `created_at`
- 联合主键 `(work_id, ip_hash)`，保证同一 IP 对同一作品只计一次点赞

### audit_logs

- `id`
- `operation`
- `work_id`
- `actor`
- `created_at`
- `result`
- `details`（JSON，不包含邮箱）

R2 清理失败任务使用：

```text
operation = 'cleanup_pending'
result = 'pending' | 'failed' | 'success' | 'cancelled'
```

这样无需引入额外数据库或队列即可重试清理。

### admin_sessions

Cloudflare Access 是主身份系统。该表保留给确实需要应用级会话时使用，当前不写入。

## 绘画记录

`Recording`：

```ts
{
  version: 1,
  canvas: { width: 800, height: 600 },
  duration: number,
  events: DrawingEvent[],
  snapshots: RecordingSnapshot[]
}
```

事件：

- `stroke_start`
- `stroke_points`
- `stroke_end`
- `undo`
- `redo`
- `clear`

所有事件包含时间偏移和历史游标信息。点坐标使用 `0..1` 归一化表示，包含时间与压力。
服务端校验版本、画布、事件类型、坐标范围、颜色、粗细、时间单调性、历史序列与字节上限。

## R2

```text
doodlebook/images/{work_id}/original.png
doodlebook/images/{work_id}/thumbnail.webp
doodlebook/shares/{work_id}/share-card.png
doodlebook/recordings/{work_id}/events.json
doodlebook/snapshots/{work_id}/snapshot-001.png
```

对象 key 全部由 Worker 根据 UUID 生成，不使用用户输入。Megabyte 级限制：

| 对象                                | 上限      |
| ----------------------------------- | --------- |
| 绘画事件 JSON                       | 默认 2 MB |
| 原图 / 缩略图 / 分享卡片 / 单个快照 | 默认 3 MB |

## 本地数据

- D1：`.wrangler/dev/doodlebook.sqlite`
- R2：`.wrangler/dev/r2/`

本地 D1 每次启动都会执行幂等的 `database/schema.sql`，无需维护 migration 版本。
