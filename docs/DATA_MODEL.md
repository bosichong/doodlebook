# Data Model

## D1

完整建库脚本位于 `database/schema.sql`，包含全部表、索引和默认设置。

### works

| 字段              | 类型      | 说明                                        |
| ----------------- | --------- | ------------------------------------------- |
| `id`              | TEXT PK   | UUID                                        |
| `title`           | TEXT      | 旧版兼容字段，前台已取消标题                |
| `description`     | TEXT      | 留言，默认上限 500 字符（后台可配 10–2000） |
| `nickname`        | TEXT      | 最多 20 字符                                |
| `website`         | TEXT      | 可选公开网址，只允许 http/https             |
| `email_encrypted` | TEXT NULL | AES-GCM 密文，不公开                        |
| `image_key`       | TEXT      | PNG 原图 key                                |
| `thumbnail_key`   | TEXT      | 缩略图 key（WebP，兼容 PNG 回落）           |
| `share_key`       | TEXT      | 旧版分享卡片 key，新作品为空                |
| `recording_key`   | TEXT      | 事件 JSON key                               |
| `snapshot_key`    | TEXT NULL | 旧版回放快照 key 列表                       |
| `canvas_width`    | INTEGER   | 作品创建时的逻辑画布宽度，默认 640          |
| `canvas_height`   | INTEGER   | 作品创建时的逻辑画布高度，默认 480          |
| `duration`        | INTEGER   | 绘画时长，毫秒                              |
| `status`          | TEXT      | `published` / `hidden` / `deleted`          |
| `created_at`      | INTEGER   | 毫秒时间戳                                  |
| `updated_at`      | INTEGER   | 毫秒时间戳                                  |

索引：

- `created_at DESC`
- `status`
- `(status, created_at DESC, id DESC)` 用于公开游标分页
- `id`

### system_settings

单行 `id = 'global'`：

- `submission_enabled`
- `turnstile_enabled`
- `standalone_site_enabled`（默认 `0`；关闭时首页与作品广场不开放，显示提示页，有宿主嵌入页地址则 3 秒跳转，留空则提示「站点页面已关闭展示」不跳转）
- `host_embed_url`（默认空；独立站点页面关闭时的跳转目标，访客访问首页或作品广场 3 秒后跳到这里，留空则显示「站点页面已关闭展示」提示页不跳转）
- `default_locale`（默认 `auto`，可选 `auto` / `zh-CN` / `zh-TW` / `en`；访客没手动选过语言时的默认界面语言，`auto` 跟随浏览器）
- `submission_cooldown_ms`
- `max_recording_bytes`
- `max_image_bytes`
- `gallery_page_size`（作品广场每页作品数，默认 `9`，范围 `4–50`）
- `max_description_length`（留言字数上限，默认 `500`，范围 `10–2000`）
- `canvas_width`（新作品画布宽度，默认 `640`）
- `canvas_height`（新作品画布高度，默认 `480`）
- `page_title`
- `project_id`（旧版兼容保留，后台不再使用）
- `page_width`（默认 `700`，页面最大宽度，像素）
- `accent_color`（默认 `#557694`，主色）
- `border_color`（默认 `#546474`，边线色）
- `embed_allowed_origins`（嵌入域名白名单；为空时回退环境变量 `EMBED_ALLOWED_ORIGINS`）
- `embed_theme`（默认 `light`；嵌入页和嵌入态作品详情的透明底配色：`light` / `dark`）
- `home_eyebrow`（首页顶部标签；未设置时使用内置多语言文案）
- `home_title`（首页主标题；未设置时使用内置多语言文案）
- `home_lead`（首页页面介绍；未设置时使用内置多语言文案）
- `page_copy`（页脚等通用内容区的 JSON 自定义文案，空对象或缺少 key 时使用内置多语言文案）
- `gallery_eyebrow`（作品广场顶部标签；未设置时使用内置多语言文案）
- `gallery_heading`（作品广场主标题；未设置时使用内置多语言文案）
- `gallery_lead`（作品广场页面介绍；未设置时使用内置多语言文案）
- `gallery_title`（作品区标题；未设置时使用内置多语言文案）
- `gallery_description`（作品区说明；未设置时使用内置多语言文案）
- `updated_at`

结构变更同时更新完整 `database/schema.sql` 与 `database/migrations` 中的增量文件；
Cloudflare 部署使用 Wrangler migrations，自托管 SQLite 启动时自动应用尚未执行的版本。

`page_copy` 的可配置 key 由 `packages/shared` 的 `PAGE_COPY_FIELDS` 注册，当前只保存页脚
通用标语；首页和作品广场使用各自的配置字段。隐私页、作品详情、404、管理后台、管理员登录和
嵌入页面继续使用内置多语言文案。以后新增内容区时只需注册 key、在页面标记
`data-config-copy`，无需再次修改数据库结构。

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

`details` 自动附带请求来源：`ip`（`cf-connecting-ip` / `x-forwarded-for` 首个地址，
本地为 `local`）和 `userAgent`（截断到 400 字符）。记录的操作：

- 访客：`submit_work`（作品、时长、事件数等）、`like_work`（是否新增点赞、总赞数）
- 管理员：`admin_login` / `admin_logout`、`admin_view`（`page` / `tab`）、
  `update_settings`（`changes` 字段级 from/to 差异，含 `pageCopy.<key>`）、
  `update_work`（`changes` 字段级 from/to）、`change_status` / `restore_work`（from/to）、
  `view_email`、`backup_export` / `backup_import`、`logs_export`（导出日志，含过滤条件和条数）、
  `cleanup_pending`
- `actor`：访客提交为昵称，点赞为 `visitor`，管理员为用户名/邮箱。

R2 清理失败任务使用：

```text
operation = 'cleanup_pending'
result = 'pending' | 'failed' | 'success' | 'cancelled'
```

这样无需引入额外数据库或队列即可重试清理。

### admin_sessions

管理员用户名/密码登录成功后，写入随机会话令牌的 SHA-256 哈希、管理员用户名、创建时间
和过期时间，并保存当前管理员用户名/密码的 SHA-256 凭据指纹。浏览器只保存 HttpOnly
会话 Cookie，D1 不保存明文令牌或密码；凭据变化后旧会话立即失效。

### admin_login_attempts

管理员登录失败计数表，主键为经过 HMAC 的 `login:ip:<hash>` 或
`login:account:<hash>`。保存失败次数和 15 分钟窗口开始时间，不保存原始 IP 或用户名；
成功登录后删除对应记录。

### request_rate_limits

公开投稿和点赞的固定窗口限流表。主键为 `scope + 访客 IP HMAC + 窗口起点`，保存窗口内
命中次数和过期时间；过期记录会在后续请求中清理，不保存原始 IP。

## 绘画记录

`Recording`：

```ts
{
  version: 1,
  canvas: { width: 800, height: 600 },
  duration: number,
  events: DrawingEvent[],
  snapshots: RecordingSnapshot[] // 新作品为空，仅兼容旧版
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
doodlebook/recordings/{work_id}/events.json
```

旧版作品可能仍包含以下派生对象，删除作品时 Worker 会一并清理：

```text
doodlebook/shares/{work_id}/share-card.png
doodlebook/snapshots/{work_id}/snapshot-001.png
```

对象 key 全部由 Worker 根据 UUID 生成，不使用用户输入。当前写入的对象限制：

| 对象          | 上限      |
| ------------- | --------- |
| 绘画事件 JSON | 默认 2 MB |
| 原图 / 缩略图 | 默认 3 MB |

## 本地数据

- D1：`.wrangler/dev/doodlebook.sqlite`
- R2：`.wrangler/dev/r2/`

本地 D1 使用完整的 `database/schema.sql` 初始化，并维护 `schema_migrations` 表。
已有自托管数据库会在启动时自动执行新增 migration，无需手工重置数据。

这些文件只属于本地部署，不读取或写入生产 D1/R2，也不会自动同步。`.wrangler/` 与
`*.sqlite*` 已加入 `.gitignore`，不会被提交到 GitHub。
