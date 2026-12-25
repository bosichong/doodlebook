# Security

## 已实现

### 管理认证

- `/api/admin/*` 在 Worker 内验证 Cloudflare Access JWT。
- 验证 RS256 签名、JWKS、`aud`、`exp`、可选 `nbf` 和邮箱白名单。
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
- 访客摘要使用 IP + User-Agent 哈希；IP 不公开也不写日志。
- 总 multipart 请求默认限制 32 MB。
- 绘画记录默认 2 MB。
- 单图片/快照默认 3 MB。
- 最多 64 张快照。
- 文本长度在浏览器和 Worker 双重校验。

### 输入与文件校验

- 昵称、邮箱、网址统一规范化；邮箱必填，网址只允许 http/https。
- 拒绝控制字符。
- PNG / WebP 检查 magic signature。
- Recording 校验版本、画布、事件类型、坐标、压力、工具、颜色、粗细、时间单调性、
  历史状态和字节上限。
- 未知事件、断开的 stroke、异常历史序列会被拒绝。
- 用户文本没有直接写入 `innerHTML`；动态 Open Graph HTML 使用 HTML 属性转义。

### 邮箱

- 表单必填；服务端再次校验格式与长度。
- AES-GCM 应用层加密。
- 随机 12 字节 IV。
- 固定 additional authenticated data。
- 密文格式：`v1.<iv-base64url>.<ciphertext-base64url>`。
- 密钥来自 Worker Secret。
- 公开 API、分享卡片、R2、日志和管理列表均不返回邮箱。
- 草稿不保存邮箱。

### 存储路径

- 作品 ID 使用 `crypto.randomUUID()`。
- R2 key 只由 Worker 根据 UUID 生成。
- 媒体请求先查 D1 获得 key，再访问 R2。
- 本地模拟也检查路径穿越。

### Access / CORS / iframe

- 公共 API CORS 仅允许当前 origin 与显式配置来源。
- 管理 API 只允许同源 CORS。
- 默认允许任意网站嵌入；`EMBED_ALLOWED_ORIGINS` 也可设为来源白名单限制
  `frame-ancestors`。
- 管理页面 `frame-ancestors 'none'`。
- 只有 `/embed.js` 使用 `Cross-Origin-Resource-Policy: cross-origin`，其余静态资源
  保持同源限制。
- 宿主 postMessage 必须校验 `event.origin` 和固定消息类型。
- 嵌入页只响应宿主 origin 的 `request-height`，官方脚本还会校验 iframe 的
  `event.source`。

### CSP / Headers

Worker 对页面响应设置：

- `Content-Security-Policy`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`
- `Cross-Origin-Resource-Policy`

CSP 允许 Turnstile 脚本与 frame，样式允许 Astro 所需 inline style，其余资源默认同源。

### 数据删除

- 先软删除并从公开接口移除。
- R2 删除失败可重试。
- 审计日志不记录邮箱或 secret。
- 清理完成后不承诺恢复。

## 部署时必须配置

- Cloudflare Access 应用与策略。
- Turnstile Site 和 Secret。
- `EMAIL_ENCRYPTION_KEY` Secret。
- WAF Rate Limiting Rule。
- CSP / CORS 中的实际域名。
- 生产 secret 轮换和备份流程。

## 已知边界

- 没有注册体系，昵称不是经过验证的作者身份。
- 冷却 Cookie 可由用户清除；WAF 和 Turnstile 负责补充防滥用。
- R2 与 D1 无跨服务事务，依赖清理日志补偿。
- 浏览器剪贴板能力因权限和浏览器而异，已有下载降级。
