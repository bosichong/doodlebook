# Codex Tasks

## Phase 0：项目调研和初始化

- [x] 检查当前工作目录，确认原目录为空。
- [ ] 联网打开 Astro / Cloudflare 官方文档。当前环境 DNS 禁用，已用本机 Astro 7.4.11 官方脚手架逻辑与 Cloudflare 配置参考核对。
- [x] 确认 Astro 静态输出 + 独立 Worker + Workers Static Assets。
- [x] pnpm Monorepo、TypeScript、ESLint、Prettier、Vitest、Playwright、Wrangler。
- [x] 基础 Astro 页面、Worker、健康检查、环境变量模板与 README。

## Phase 1：绘画引擎

- [x] 固定 800 × 600 逻辑画布与自适应显示。
- [x] 屏幕坐标到归一化坐标转换。
- [x] 画笔、橡皮擦、预设颜色与独立粗细范围。
- [x] 撤销、重做、清空确认、历史分支裁剪和快捷键。
- [x] Pointer Events、pointer capture、pointercancel、触屏与触控笔压力记录。
- [x] 合并高频事件、距离/时间采样与二次曲线平滑。
- [x] IndexedDB 自动草稿、刷新恢复、成功后清理、不保存邮箱。
- [x] 单元测试覆盖画笔、橡皮擦、撤销、重做、清空和草稿恢复。

## Phase 2：绘画记录和回放

- [x] Recording 版本化数据格式与全部六类事件。
- [x] 归一化笔迹序列化、时间偏移、历史状态与事件一致性校验。
- [x] 独立回放引擎，不依赖原始 Canvas。
- [x] Play、Pause、Restart、进度拖动、0.5×/1×/2×/4×。
- [x] 每 50 个历史操作生成 PNG 快照并上传 R2。
- [x] 回放跳转使用最近快照，遇到撤销/重做/清空时自动完整重放。
- [x] 回放最终渲染命令与绘画最终状态一致性测试。

## Phase 3：图片和分享卡片

- [x] 浏览器导出 PNG 原图。
- [x] 生成最大宽度 480 px 的 WebP 缩略图。
- [x] 独立 Canvas 2D 生成 1200 × 630 PNG 分享卡片。
- [x] 标题、简介、昵称、项目名和访问地址排版。
- [x] 中文、英文与 emoji 字素安全换行和截断。
- [x] 下载原图、复制原图、下载/复制分享卡片、复制链接。
- [x] Clipboard API 不可用时降级为下载或手动复制。

## Phase 4：Cloudflare 后端

- [x] D1 migration、四张表和索引。
- [x] R2 key 结构与本地文件模拟。
- [x] 作品配置、列表、发布、详情、记录 API。
- [x] 游标分页与状态过滤。
- [x] multipart 文本、PNG/WebP 文件签名、Recording 与大小校验。
- [x] 邮箱 AES-GCM 加密，公开层完全不返回邮箱。
- [x] R2 上传、D1 写入、部分失败和孤立文件清理。
- [x] 删除软标记、审计、R2 清理与重试。
- [x] 16 项 Worker 集成测试。
- [ ] 使用真实 Cloudflare 凭证创建生产 D1 / R2 并把占位 ID 替换为真实值。

## Phase 5：作品广场和详情

- [x] 响应式瀑布流，桌面 4/3 列、平板和手机 2 列。
- [x] WebP 缩略图、懒加载、悬停轻微放大和回放提示。
- [x] 游标分页与 Load more。
- [x] 独立作品详情 URL 和公开 API。
- [x] 回放按需加载，不自动播放。
- [x] 图片复制/下载、分享卡片复制/下载和链接复制。
- [x] Worker 服务端注入 og:title、og:description、og:image、og:url。
- [x] 动态 HTML 用户文本转义测试。

## Phase 6：管理后台

- [x] Cloudflare Access JWT 服务端验证、JWKS 缓存与可选邮箱白名单。
- [x] 管理概览、作品状态过滤、搜索和游标分页。
- [x] 隐藏、恢复公开、软删除、删除失败提示。
- [x] 简介/标题/昵称修改，并通过浏览器重新生成分享卡片后同步替换。
- [x] 系统设置管理。
- [x] 审计日志与清理重试。
- [x] 未授权访问测试。

## Phase 7：安全与部署

- [x] Turnstile 前端组件与 Worker Siteverify。
- [x] 签名访客冷却、请求大小、记录大小、图片大小和文件签名限制。
- [x] AES-GCM 邮箱密钥配置模板。
- [x] CSP、CORS、iframe `frame-ancestors`、安全响应头。
- [x] 图片、列表、记录和动态 HTML 缓存策略。
- [x] Worker、D1、R2 单部署单元 Wrangler 配置。
- [x] 自定义域 route、生产变量占位和生产环境绑定。
- [x] 部署、备份与恢复文档。
- [ ] 联网执行 `pnpm install` 生成 pnpm lockfile。
- [ ] 安装 Wrangler 后执行 `wrangler deploy --dry-run`。
- [ ] 在 Cloudflare 控制台创建实际 Turnstile Site / Access 策略 / WAF 规则并部署。
- [ ] 在非沙箱环境完整运行 Playwright 浏览器测试。

## Phase 8：博客集成

- [x] `/embed?mode=full`。
- [x] `/embed?mode=gallery`。
- [x] `ResizeObserver` 自动高度与 postMessage。
- [x] 宿主 origin 与消息类型校验。
- [x] `/embed-test` Astro 集成测试页。
- [x] 移动端嵌入布局。
- [x] 第三方 iframe 接入说明和完整宿主示例。

## 额外功能：国际化（i18n）

- [x] English / 简体中文 / 繁體中文语言选择器。
- [x] 浏览器语言自动识别与 localStorage / Cookie 持久化。
- [x] 静态页面、画板、表单、作品广场、详情回放和管理后台翻译。
- [x] API 错误、日期、时长、校验提示和分享卡片跟随语言。
- [x] 用户作品内容保持原文。
- [x] 单元测试与 Playwright 语言切换场景。

## 后续调整：投稿字段

- [x] 投稿表单保留标题、留言、昵称，并加入邮箱和网址。
- [x] 昵称和邮箱必填，网址选填。
- [x] 邮箱继续加密保存且不公开；网址写入 D1 并公开展示。
- [x] 新增 `0002_work_website.sql` migration。
- [x] 作品卡片、详情页、Open Graph、分享卡片和管理编辑同步支持网址。

## 自动化测试矩阵

| 模块       | 测试                                                         |
| ---------- | ------------------------------------------------------------ |
| Drawing    | 坐标、画笔、橡皮擦、平滑命令、草稿恢复                       |
| History    | 撤销、重做、分支裁剪、清空后撤销                             |
| Recording  | 六类事件、序列化、结构/时间/历史校验                         |
| Replay     | 最终渲染命令与 Canvas 像素哈希一致性、控制、倍速、跳转、暂停 |
| Snapshot   | 50 操作周期快照、PNG key 与上传返回                          |
| Share Card | 中文换行、宽度上限、截断                                     |
| Security   | AES-GCM、冷却、Turnstile、Access JWT                         |
| API        | 发布、邮箱隔离、分页、隐藏、恢复、删除、设置                 |
| Storage    | 部分上传、D1 写入失败、R2 删除失败、重试                     |
| Open Graph | 标题/描述转义、分享图 URL                                    |
| Embed      | full/gallery 模式切换（Playwright）                          |
| Admin      | 隐藏/恢复/删除（Playwright）                                 |
| I18n       | 三套语言、自动识别、持久化、错误翻译和分享卡片参数           |

## 当前验证结果

- `pnpm check`：通过。
- Astro build：9 个静态路由通过。
- Vitest：7 个测试文件、37 项测试通过。
- Worker 集成：16 项通过，使用真实 SQLite 语义模拟 D1 和内存 R2。
- Node 本地 D1/R2：完成发布、详情、媒体读取与重启后 R2 文件持久化冒烟。
- Playwright：6 项测试通过 TypeScript 检查和测试发现；当前沙箱禁止本地 socket 和 Chromium socket，浏览器执行需在非沙箱环境补跑。
- 在线 Astro / Cloudflare 文档复核和 Wrangler dry-run 受外网禁用限制。
