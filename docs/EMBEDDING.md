# Embedding Doodlebook

推荐使用官方嵌入脚本。宿主网站只需要一段 HTML，脚本会自动创建 iframe、按内容调整
高度，并处理跨域消息校验。

## 一段代码接入

```html
<script
  async
  src="https://draw.suiyan.cc/embed.js"
  data-doodlebook
  data-mode="full"
></script>
```

可用参数：

| 参数           | 取值                          | 默认值 | 说明                                 |
| -------------- | ----------------------------- | ------ | ------------------------------------ |
| `data-mode`    | `full` / `canvas` / `gallery` | `full` | 显示画板与留言墙、仅画板，或仅留言墙 |
| `data-height`  | `320`–`20000`                 | 自动   | iframe 初始高度；加载后会自动调整    |
| `data-title`   | 任意文字                      | 自动   | iframe 的无障碍标题                  |
| `data-loading` | `lazy` / `eager`              | `lazy` | iframe 加载策略                      |

`full` 模式适合在文章末尾加入画板和公开留言墙；`canvas` 模式只提供绘画与发布表单；
`gallery` 模式适合只展示公开作品。

## 直接使用 iframe

如果博客编辑器不允许插入脚本，也可以直接使用 iframe：

```text
https://draw.suiyan.cc/embed/full
https://draw.suiyan.cc/embed/canvas
https://draw.suiyan.cc/embed/gallery
```

```html
<iframe
  src="https://draw.suiyan.cc/embed/full"
  title="Doodlebook"
  loading="lazy"
  allow="clipboard-write"
  style="
    width: 100%;
    height: 1200px;
    border: 0;
    background: transparent;
  "
></iframe>
```

## 分享代码（回放嵌入）

在作品详情页点「分享代码」，可以得到一段纯 iframe 代码，粘贴到博客、markdown
文档或其他任何支持 HTML 的位置即可播放这幅画的回放（自动播放，附播放/暂停按钮
和进度条，速度下拉可调）。代码里的宽高全部走 CSS：宽度 100%、最大 800px、
`aspect-ratio` 撑高，画面随视口缩放，不会挤爆页面：

```html
<iframe
  src="https://draw.suiyan.cc/embed/replay?work=作品ID&speed=2"
  title="Doodlebook 回放"
  style="width:100%;max-width:800px;aspect-ratio:800/600;height:auto;border:0;display:block;margin:0 auto"
  loading="lazy"
  allow="clipboard-write"
>
</iframe>
```

`speed` 取 `2` / `4` / `8`（默认 4）。页面加载后自动开始回放；嵌入页透明底，
放白底、黑底页面都成立。`aspect-ratio` 与作品画布比例一致（详情页生成时代入，
默认 800/600），保证任何宽度下画面都不变形、iframe 内不出现滚动条——控制条以
视频播放器的方式悬浮在画布底部。

## 单一通用主题

站点只有一套主题，旧参数 `data-theme` 会被忽略。

嵌入页（`/embed?mode=...`）**不铺底色**，只留边线和文字，所以放到白底、黑底或彩色底页面里都成立：

- 嵌入页的文字/边线深浅由后台「嵌入设置 → 嵌入颜色适配」决定（`embedTheme`：`light` 默认 / `dark`）；放到浅色页面选亮色，深色页面选暗色。画布和作品图片始终白底。
- 从嵌入页点进作品详情页时，详情页沿用同一配色并隐藏站点导航，顶部显示「返回留言墙」。
- 后台设置读不到时退回访问者系统的深浅设置。

`/embed` 配置页和站点自己的页面仍是半透明白底，需要个性化时只改这几项，在 `/admin` → 设置里配置（走 `PATCH /api/admin/settings`）：

- `accentColor` 主色：按钮、链接、焦点框
- `borderColor` 边线色：卡片边框与分割线（按半透明渲染）
- `embedTheme` 嵌入颜色适配：`light` / `dark`

其余颜色全部自动派生，无需改代码。

## 自动高度协议

官方脚本会自动处理以下协议；自行编写宿主脚本时也可以使用：

- iframe 向宿主发送 `{ "type": "doodlebook:height", "height": 982 }`。
- 宿主可向 iframe 发送 `{ "type": "doodlebook:request-height" }` 主动请求高度。
- 宿主必须验证 `event.origin`、`event.source` 和消息类型。

## 嵌入配置页

登录管理后台后，从“嵌入”标签或 `/embed` 进入配置页，可以切换显示内容、实时预览并复制
生成的官方嵌入代码（主题为单一通用主题，无需选择）。

## 安全配置

- 登录 `/admin` → 设置，在“允许嵌入的域名”中维护白名单。填写逗号分隔的完整来源，
  如 `https://example.com,https://www.example.com`；设为 `*` 时允许任意网站，留空时
  仅允许 Doodlebook 本站嵌入。保存后刷新宿主 iframe 即生效，无需重新部署。
- `EMBED_ALLOWED_ORIGINS`：Worker 环境变量，作为数据库尚未保存该项设置时的初始回退值。
- `PUBLIC_API_ALLOWED_ORIGINS`：跨域使用公开 API 时允许的来源。
- 管理后台默认只允许同源访问，并由 Worker 在服务端验证管理员会话。

如果宿主网站设置了 CSP，需要允许官方脚本和 iframe 来源：

```text
script-src https://draw.suiyan.cc;
frame-src https://draw.suiyan.cc;
```

## 测试页面

仓库内 `/embed-test` 使用官方 `embed.js` 挂载嵌入，用于验证脚本加载、origin 校验和
自动高度通信。
