# Embedding Doodlebook

推荐使用官方嵌入脚本。宿主网站只需要一段 HTML，脚本会自动创建 iframe、按内容调整
高度，并处理主题和跨域消息校验。

## 一段代码接入

```html
<script
  async
  src="https://draw.suiyan.cc/embed.js"
  data-doodlebook
  data-mode="full"
  data-theme="auto"
></script>
```

可用参数：

| 参数           | 取值                          | 默认值 | 说明                                 |
| -------------- | ----------------------------- | ------ | ------------------------------------ |
| `data-mode`    | `full` / `canvas` / `gallery` | `full` | 显示画板与留言墙、仅画板，或仅留言墙 |
| `data-theme`   | `auto` / `light` / `dark`     | `auto` | 自动跟随系统，或适配指定背景         |
| `data-height`  | `320`–`20000`                 | 自动   | iframe 初始高度；加载后会自动调整    |
| `data-title`   | 任意文字                      | 自动   | iframe 的无障碍标题                  |
| `data-loading` | `lazy` / `eager`              | `lazy` | iframe 加载策略                      |

`full` 模式适合在文章末尾加入画板和公开留言墙；`canvas` 模式只提供绘画与发布表单；
`gallery` 模式适合只展示公开作品。

## 直接使用 iframe

如果博客编辑器不允许插入脚本，也可以直接使用 iframe：

```text
https://draw.suiyan.cc/embed?mode=full
https://draw.suiyan.cc/embed?mode=canvas
https://draw.suiyan.cc/embed?mode=gallery
```

```html
<iframe
  src="https://draw.suiyan.cc/embed?mode=full&theme=dark"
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

## 主题与透明背景

页面本身使用透明背景，面板使用半透明表面和细边线，默认跟随系统明暗主题。

- `data-theme="dark"` 或 `?theme=dark`：适合深色或黑色背景。
- `data-theme="light"` 或 `?theme=light`：适合浅色背景。
- `auto` 或省略：自动跟随访问者的系统主题。

## 自动高度协议

官方脚本会自动处理以下协议；自行编写宿主脚本时也可以使用：

- iframe 向宿主发送 `{ "type": "doodlebook:height", "height": 982 }`。
- 宿主可向 iframe 发送 `{ "type": "doodlebook:request-height" }` 主动请求高度。
- 宿主必须验证 `event.origin`、`event.source` 和消息类型。

## 嵌入配置页

访问 `/embed` 可以切换显示内容与主题，并复制生成的官方嵌入代码。

## 安全配置

- `EMBED_ALLOWED_ORIGINS`：Worker 环境变量。设为 `*` 时允许任意网站嵌入；如需限制，
  可改为逗号分隔的站点来源。
- `PUBLIC_API_ALLOWED_ORIGINS`：跨域使用公开 API 时允许的来源。
- 管理后台默认只允许同源访问，并由 Cloudflare Access 在服务端验证身份。

如果宿主网站设置了 CSP，需要允许官方脚本和 iframe 来源：

```text
script-src https://draw.suiyan.cc;
frame-src https://draw.suiyan.cc;
```

## 测试页面

仓库内 `/embed-test` 使用官方 `embed.js` 挂载嵌入，用于验证脚本加载、origin 校验和
自动高度通信。
