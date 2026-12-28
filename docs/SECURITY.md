# Security

## 已实现

### 管理认证

- 管理员使用 `ADMIN_USERNAME` 与 Secret `ADMIN_PASSWORD` 登录。
- 密码使用 SHA-256 摘要后执行常量时间比较；会话使用 32 字节随机令牌。
- D1 仅保存会话令牌哈希；浏览器使用 `HttpOnly; SameSite=Lax; Secure` Cookie。
- 会话默认 7 天过期，退出登录立即删除。
- 登录失败按 HMAC 后的 IP 和账户分别计数；同一 IP 15 分钟内连续失败 5 次返回 429，
  成功登录后清零，不在计数表中保存原始 IP 或用户名。
- 可选兼容 Cloudflare Access JWT，并验证 RS256 签名、JWKS、`aud`、`exp`、`nbf` 和邮箱白名单。
- JWKS 在 isolate 内缓存 5 分钟。
- 生产环境不使用开发管理员头；仅在非生产且 `ALLOW_DEV_ADMIN=true` 时允许
  `x-dev-admin-email`。

### Turnstile

- Worker 调用 `https://challenges.cloudflare.com/turnstile/v0/siteverify`。
- 同时提交 remote IP。
- secret 不存在或网络失败时按验证失败处理。
- 前端 token 只作为输入，不作为验证结果。

### 限流与提交限制

- WAF Rate Limiting Rule（部署配置）。
- Worker HMAC 冷却 Cookie，默认 30 秒。
- D1 固定窗口限流：每 IP 默认每 10 分钟最多 20 次投稿请求、120 次点赞请求；
  限流在读取和解析上传正文之前执行。
- 访客摘要使用 IP + User-Agent 哈希；限流与点赞去重只存哈希，原始 IP 与 User-Agent
  仅写入管理后台可见的审计日志（`audit_logs.details.ip` / `userAgent`）。
- 总 multipart 请求默认限制 32 MB。
- multipart 和 JSON 限制按实际读取字节数执行，不依赖客户端提供的 `Content-Length`。
- 绘画记录默认 2 MB。
- 原图 / 缩略图默认各 3 MB。
- 文本长度在浏览器和 Worker 双重校验。

### 输入与文件校验

- 昵称、邮箱、网址统一规范化；邮箱必填，网址只允许 http/https。
- 拒绝控制字符。
- PNG / WebP 检查文件结构、IHDR / VP8 头、尺寸和像素上限；原图尺寸必须匹配回放画布，
  缩略图必须匹配 480 px 等比缩放结果。
- Recording 校验版本、画布、事件类型、坐标、压力、工具、颜色、粗细、时间单调性、
  历史状态和字节上限。
- 未知事件、断开的 stroke、异常历史序列会被拒绝。
- 用户文本没有直接写入 `innerHTML`；动态 Open Graph HTML 使用 HTML 属性转义。

### 邮箱

- 选填；服务端再次校验格式与长度。
- AES-GCM 应用层加密。
- 随机 12 字节 IV。
- 固定 additional authenticated data。
- 密文格式：`v1.<iv-base64url>.<ciphertext-base64url>`。
- 密钥来自 Worker Secret。
- 公开 API、R2、日志和管理列表均不返回邮箱；仅管理员在后台点击「查看邮箱」时通过
  `GET /api/admin/works/:id/email` 按需解密，并写入 `view_email` 审计日志。
- IndexedDB 草稿包含昵称、邮箱和网址（邮箱在浏览器内为明文），刷新时恢复，发布成功后继续保留，清除站点数据即可删除。提交到服务器的邮箱仍按上述加密规则处理。
- 数据备份（`GET /api/admin/backup/export` / `POST /api/admin/backup/import`）仅管理员可用，
  导出文件里的邮箱仍是密文；导入只接受 `doodlebook/` 前缀的 R2 key，且先完成全部校验再写入，
  并写入 `backup_export` / `backup_import` 审计日志。

### 存储路径

- 作品 ID 使用 `crypto.randomUUID()`。
- R2 key 只由 Worker 根据 UUID 生成。
- 媒体请求先查 D1 获得 key，再访问 R2。
- 本地模拟也检查路径穿越。

### Access / CORS / iframe

- 公共 API CORS 仅允许当前 origin 与显式配置来源。
- 管理 API 只允许同源 CORS。
- 嵌入来源白名单可在管理后台“系统设置”中维护并写入数据库；Worker 每次返回 `/embed`
  或 `/works/:id` 时读取该设置生成 CSP `frame-ancestors`。`*` 允许任意网站，留空仅允许本站。
- `EMBED_ALLOWED_ORIGINS` 是数据库尚未保存该项时的环境变量回退值。
- 管理页面 `frame-ancestors 'none'`。
- 只有 `/embed.js` 使用 `Cross-Origin-Resource-Policy: cross-origin`，其余静态资源
  保持同源限制。
- 宿主 postMessage 必须校验 `event.origin` 和固定消息类型。
- 嵌入页只响应宿主 origin 的 `request-height`，官方脚本还会校验 iframe 的
  `event.source`。
- 管理 API 拒绝携带异源 `Origin` 的请求，防止同站子域发起 CSRF。

### CSP / Headers

Worker 对页面响应设置：

- `Content-Security-Policy`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`
- `Cross-Origin-Resource-Policy`
- `Strict-Transport-Security`（HTTPS 响应）

CSP 允许 Turnstile 脚本与 frame，样式允许 Astro 所需 inline style，其余资源默认同源。

### 数据删除

- 先软删除并从公开接口移除。
- 恢复删除作品前逐个检查 R2 对象；已有部分对象被清理时拒绝恢复。
- R2 删除失败可重试。
- 审计日志不记录邮箱或 secret；会记录操作者/访客的 IP 与 User-Agent（仅后台可见）。
- 清理完成后不承诺恢复。
- 修改管理员用户名或密码后，会话中的凭据指纹立即失配，旧会话自动失效。

## 部署时必须配置

- Cloudflare Access 应用与策略。
- Turnstile Site 和 Secret。
- `EMAIL_ENCRYPTION_KEY` Secret。
- WAF Rate Limiting Rule。
- CSP / CORS 中的实际域名。
- 生产 secret 轮换和备份流程。

## 已知边界

- 没有注册体系，昵称不是经过验证的作者身份。
- 冷却 Cookie 可由用户清除；固定窗口限流、WAF 和 Turnstile 负责补充防滥用。
- R2 与 D1 无跨服务事务，依赖清理日志补偿。
- 浏览器剪贴板能力因权限和浏览器而异，已有下载降级。
