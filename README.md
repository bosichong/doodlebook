# Doodlebook

**Draw a little. Leave a memory.**

语言：[简体中文](./README.md) | [English](./README.en.md) | [繁體中文](./README.zh-TW.md)

Doodlebook 是一个轻量级在线绘画与回放留言簿。访客可以在固定画布上绘画、撤销和重做，填写留言、昵称、邮箱与可选个人网址后立即公开；其他人可以点赞，并按 0.5×–4× 速度回放创作过程。

项目保留 Cloudflare Workers 的无服务器部署方式，也支持通过 Docker 或 Node.js 部署到自己
的服务器；本地开发、自托管生产和 Cloudflare 生产使用相互独立的数据。

项目源码：<https://github.com/bosichong/doodlebook>

## 功能

- 逻辑画布默认 640 × 480，可在后台修改；鼠标、触屏与触控笔统一使用 Pointer Events。手指可作画，手写笔支持压感（压力改变线宽）和基础手掌误触防护。
- 画笔、橡皮擦、黑/白基础色与 56 色网格色板、粗细控制、撤销、重做、清空确认与快捷键。
- 一笔作为一条历史命令；撤销后继续绘画会裁剪重做分支。
- 完整记录画笔、橡皮擦、撤销、重做和清空事件，并保存归一化坐标。
- 独立回放引擎：Play、Pause、Restart、拖动进度、0.5×/1×/2×/4×。
- 回放直接使用绘画事件模拟绘制；旧版本快照仍可兼容读取。
- IndexedDB 自动保存绘画、留言、昵称和网址；不保存邮箱。
- 发布时只生成 PNG 原图和 480 px WebP 缩略图。
- 响应式瀑布流、游标分页、独立作品详情页、默认自动回放与留言区。
- 作品列表与详情页均支持直接点赞，每个 IP 对同一作品只计一次。
- 列表与详情页显示作者圆形头像：填了邮箱的作品按邮箱哈希读取 Gravatar 兼容头像（cravatar.cn，失败自动回退），没填邮箱则用昵称首字母生成彩色圆形头像；邮箱改为选填。
- 发布流程不包含标题，以昵称和留言作为作品内容。
- Worker 注入作品级 Open Graph / Twitter Card 元数据，不依赖爬虫执行 JavaScript。
- Cloudflare D1 元数据、R2 文件、邮箱 AES-GCM 加密、Turnstile 服务端验证。
- 投稿与点赞使用 D1 固定窗口限流；管理员改密后已有会话自动失效。
- 管理后台：用户名/密码登录、作品隐藏/恢复/删除、留言编辑、设置、统计、审计日志、R2 清理重试。
- 后台「默认语言」可设为跟随浏览器或固定为简体中文 / 繁體中文 / English；访客手动选过的语言始终优先。
- 后台「作品广场默认显示个数」默认 9，控制作品广场与首页「最新涂鸦」每次加载的作品数量。
- 官方 `embed.js` 一段代码嵌入、管理后台内带三模式实时预览的嵌入配置页，以及 `full` / `canvas` / `gallery` iframe 模式。
- 嵌入脚本支持安全 postMessage 校验和自动高度；站点为单一通用主题（明/暗/彩色背景通用），主色与边线色可在后台配置。
- 首页、作品广场和页脚通用标语的文案可在后台直接修改；表单会预填当前生效的内置多语言文案。
- English、简体中文、繁體中文即时切换，自动识别浏览器语言并在本地记住选择。

## 技术栈

- Astro 7 + TypeScript
- 原生 HTML Canvas 2D、Pointer Events、IndexedDB、Clipboard API
- Cloudflare Workers + Workers Static Assets
- Cloudflare D1 + R2 + Turnstile + Access
- pnpm workspace
- Vitest + Playwright
- ESLint + Prettier

## 快速开始

要求 Node.js 24+ 和 pnpm 11+。

```bash
pnpm install
pnpm local:start
```

`pnpm local:start`（与 `pnpm dev` 等价）会先构建 Astro，再启动一个完整的本地 Worker：

- 应用：`http://127.0.0.1:8787`
- 本地 D1：`.wrangler/dev/doodlebook.sqlite`
- 本地 R2：`.wrangler/dev/r2/`
- 本地管理后台：`http://127.0.0.1:8787/admin`

本地数据库使用 Node 内置 SQLite，R2 使用文件系统模拟；无需 Cloudflare 账号即可完成绘画、发布、回放和管理操作。
本地模式默认管理员账号为 `admin / admin`，通过 `/admin/login` 登录后管理作品、留言和系统设置。
本地数据完全位于 `.wrangler/dev/`，不会读取或写入在线生产环境的 D1/R2，也不会自动同步到生产。

需要从容器、局域网或端口转发访问时，监听所有网卡：

```bash
LOCAL_HOST=0.0.0.0 PORT=8787 pnpm local:start
```

本地运行参数：

- `LOCAL_HOST`：监听地址，默认 `127.0.0.1`
- `PORT`：监听端口，默认 `8787`
- `ADMIN_USERNAME`：管理员用户名，默认 `admin`
- `ADMIN_PASSWORD`：管理员密码，本地默认 `admin`
- `PUBLIC_APP_URL`：可选；留空时自动使用浏览器当前访问地址

不启动端口也可以验证本地 SQLite/R2、静态资源和完整管理流程：

```bash
pnpm local:smoke
```

需要 Astro HMR 时，可以在两个终端中分别运行：

```bash
pnpm dev:worker
pnpm dev:web
```

Astro 开发服务器监听 `http://127.0.0.1:4321`，并把 `/api`、`/media` 代理到 Worker。

## 生产部署

项目支持多种正式运行方式：

- **Cloudflare Workers**：使用 D1 与 R2，执行 `pnpm deploy:production`。
- **Docker 自托管**：适用于 VPS、独服、NAS 或支持 Docker 的云主机：

```bash
cp .env.server.example .env.production
# 编辑域名、管理员密码和加密密钥
docker compose up -d --build
```

- **Node.js + systemd**：使用 `pnpm start:server` 和独立的 `DATA_DIR`。

完整安装、HTTPS 反向代理、更新、数据卷备份和 systemd 配置见
[自托管部署](./docs/SELF_HOSTING.md)。

## 常用命令

```bash
pnpm dev             # 构建并启动完整本地应用
pnpm local:start     # 同上，明确的本地部署入口
pnpm local:reset     # 删除并重新生成本地 SQLite 与 R2 模拟数据
pnpm local:smoke     # 无端口刷新本地资源并验证发布和完整管理流程
pnpm dev:web         # Astro 开发服务器
pnpm dev:worker      # Node/Workers fetch 本地适配器
pnpm dev:wrangler    # Wrangler/Workerd 本地模拟
pnpm build           # Astro 静态构建
pnpm start:server    # 启动 Node.js 自托管生产服务器
pnpm deploy:production # 构建并按 production 环境部署到 Cloudflare
pnpm typecheck       # 所有源码与测试 TypeScript 检查
pnpm lint            # ESLint
pnpm format          # Prettier 写入
pnpm format:check    # Prettier 检查
pnpm test            # Vitest 单元与集成测试
pnpm test:e2e        # Playwright 端到端测试
pnpm check           # 格式、Lint、类型、测试、构建
```

## 页面

| 路径                  | 说明                                               |
| --------------------- | -------------------------------------------------- |
| `/`                   | 绘画工作台与作品广场                               |
| `/gallery`            | 完整作品瀑布流                                     |
| `/docs`               | 访客使用帮助文档（用户文档）                       |
| `/docs/admin`         | 安装部署、嵌入与后台维护文档（管理员文档）         |
| `/works/:id`          | 作品详情、分享操作与回放                           |
| `/embed`              | 登录后的第三方嵌入配置和代码生成页                 |
| `/embed?mode=full`    | 工作台 + 留言墙嵌入模式                            |
| `/embed?mode=canvas`  | 仅画板嵌入模式                                     |
| `/embed?mode=gallery` | 仅留言墙嵌入模式                                   |
| `/embed-test`         | 仓库内 iframe / postMessage 集成测试页             |
| `/admin`              | 管理后台（生产由 Access 保护，本地直接可用）       |
| `/admin/login`        | 管理员用户名/密码登录                              |
| `/privacy`            | 隐私说明                                           |
| `/about`              | 画板站点介绍（项目/作者/更新记录都在后台「关于」） |

## API

- `GET /api/config`
- `GET /api/works`
- `POST /api/works`
- `GET /api/works/:id`
- `GET /api/works/:id/recording`
- `GET|PATCH /api/admin/works`
- `PATCH|DELETE /api/admin/works/:id`
- `GET|PATCH /api/admin/settings`
- `GET /api/admin/logs`
- `POST /api/admin/cleanup/retry`
- `GET /api/admin/stats`

完整协议见 [API.md](./docs/API.md)。

## 项目结构

```text
.
├── apps/web/              # Astro 页面、组件、浏览器功能
├── packages/
│   ├── data-model/        # 绘画事件、回放状态、API 类型与校验
│   ├── drawing-engine/    # Canvas 渲染、历史、草稿与导出
│   ├── replay-engine/     # 回放控制、进度跳转与旧快照兼容
│   ├── share-card/        # 剪贴板工具与旧分享卡片渲染
│   └── shared/            # 项目常量与输入文本校验
├── worker/                # Worker 路由、服务、安全与本地模拟
├── database/              # D1 完整建库 SQL
├── tests/                 # unit / integration / e2e
├── docs/                  # 完整项目文档
└── wrangler.jsonc         # 单 Worker 部署配置
```

## 环境变量

- 前端公开变量模板：`.env.example`
- Worker 本地 secrets 模板：`.dev.vars.example`
- 非秘密 Worker vars：`wrangler.jsonc`
- 生产 secrets：`wrangler secret put`

`.dev.vars`、`.env` 与本地 `.wrangler/` 数据均不提交。

## 本地与生产数据隔离

- 本地部署（`pnpm local:start`）只使用 `.wrangler/dev/doodlebook.sqlite` 和
  `.wrangler/dev/r2/`，通过本地适配器读写，不调用生产 D1/R2。
- Docker/Node 启动时会自动执行尚未应用的 SQLite migrations。
- 在线生产部署（`pnpm deploy:production`）明确使用 `--env production`，连接
  `wrangler.jsonc` 中 production 环境绑定的远程 D1/R2。
- 本地的作品、图片和设置不会自动上传到生产；生产数据也不会下载到本地。
- `.wrangler/`、`*.sqlite*`、`backups/` 和本地环境变量均被 `.gitignore` 忽略，
  因此本地部署数据不会被推送到 GitHub。

## 测试

当前自动化覆盖：

- 画布坐标、平滑渲染、画笔、橡皮擦、撤销、重做、清空、草稿恢复。
- 事件序列化、回放状态一致性、播放控制、倍速、进度跳转、50 操作快照。
- 分享卡片中文换行与边界截断。
- AES-GCM 邮箱加密、管理员会话 Cookie、Turnstile，并可选兼容 Cloudflare Access JWT。
- 作品发布、D1/R2 关联、邮箱隔离、游标分页、隐藏、恢复、删除。
- 部分上传失败、D1 写入失败、R2 删除失败和清理重试。
- 动态作品 Open Graph HTML。
- Playwright 覆盖绘画、草稿、发布、回放、iframe 模式和管理操作。
- 国际化测试覆盖三套语言、持久化偏好、API 错误文案和分享卡片参数。

详见 [CODEX_TASKS.md](./docs/CODEX_TASKS.md)。

## 作者

**J.sky** — 独立开发者，碎言博客作者。

- 博客：<https://suiyan.cc/>
- GitHub：<https://github.com/bosichong>
- Mastodon：<https://mastodon.social/@J_sky>
- 邮箱：<285911@gmail.com>

## 赞赏支持

如果这个小站点让你觉得有趣，欢迎请我喝杯咖啡，或者给我家那位四脚吞金兽续点口粮。
你的每一分打赏，都在阻止我转行去送外卖。大恩不言谢，祝你代码永无报错，摸鱼不被抓包！

![赞赏码](./apps/web/public/images/reward.jpg)

网站内的对应页面在管理后台「关于」面板。

## 文档

- [产品需求](./docs/PRD.md)
- [架构设计](./docs/ARCHITECTURE.md)
- [数据模型](./docs/DATA_MODEL.md)
- [API](./docs/API.md)
- [部署](./docs/DEPLOYMENT.md)
- [自有服务器与 Docker 部署](./docs/SELF_HOSTING.md)
- [安全](./docs/SECURITY.md)
- [iframe 嵌入](./docs/EMBEDDING.md)
- [备份与恢复](./docs/BACKUP.md)
- [开发任务与验证记录](./docs/CODEX_TASKS.md)
