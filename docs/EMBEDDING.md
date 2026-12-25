# Embedding Doodlebook

Doodlebook 提供两个 iframe 模式：

```text
https://draw.suiyan.cc/embed?mode=full
https://draw.suiyan.cc/embed?mode=gallery
```

- `full`：绘画工作台 + 作品广场。
- `gallery`：仅作品广场。

## 基础嵌入

宿主网站不需要 Astro，也不需要安装任何 npm 依赖。

```html
<iframe
  id="doodlebook"
  src="https://draw.suiyan.cc/embed?mode=full"
  title="Doodlebook"
  loading="lazy"
  allow="clipboard-write"
  style="width: 100%; height: 1200px; border: 0"
></iframe>
```

## 自动高度

嵌入页面发送：

```json
{ "type": "doodlebook:height", "height": 982 }
```

宿主必须同时验证 `event.origin` 和消息类型，不接受其他消息字段：

```html
<script>
  const frame = document.querySelector("#doodlebook");
  const doodlebookOrigin = "https://draw.suiyan.cc";

  window.addEventListener("message", (event) => {
    if (event.origin !== doodlebookOrigin) return;
    if (event.data?.type !== "doodlebook:height") return;
    if (!Number.isFinite(event.data.height)) return;

    frame.style.height = `${Math.max(
      360,
      Math.min(20000, Math.ceil(event.data.height)),
    )}px`;
  });

  frame.addEventListener("load", () => {
    frame.contentWindow?.postMessage(
      { type: "doodlebook:request-height" },
      doodlebookOrigin,
    );
  });
</script>
```

嵌入页面只响应来自宿主 origin 的 `doodlebook:request-height` 消息。宿主仍必须校验
`event.origin`，不能仅信任 `event.data`。

## 安全配置

- `EMBED_ALLOWED_ORIGINS`：Worker 环境变量，逗号分隔允许通过 CSP `frame-ancestors`
  嵌入的站点来源。
- `PUBLIC_API_ALLOWED_ORIGINS`：跨域使用公开 API 时允许的来源。
- 管理后台默认只允许同源访问，并由 Cloudflare Access 在服务端验证身份。

## 测试页面

仓库内 `/embed-test` 是一个 Astro 宿主测试页，验证了 origin 校验、iframe 高度通信
以及 `full` 模式的实际嵌入。
