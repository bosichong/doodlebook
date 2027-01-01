(() => {
  "use strict";

  const script = document.currentScript;
  const scriptUrl = new URL(
    script?.src || "https://draw.suiyan.cc/embed.js",
    window.location.href,
  );
  const embedOrigin = scriptUrl.origin;
  const processed = new WeakSet();

  // 宿主页面实际使用的 color-scheme（父级未声明时按 light 处理）。
  // 子 iframe 的 color-scheme 必须与之相同，否则 Chrome/Safari 都会把
  // iframe 画成不透明底色（Safari 会按系统明暗解析 light dark，常与宿主不一致）。
  const resolveHostColorScheme = () => {
    const raw =
      (document.body && getComputedStyle(document.body).colorScheme) ||
      (document.documentElement &&
        getComputedStyle(document.documentElement).colorScheme) ||
      "normal";
    const hasLight = /\blight\b/.test(raw);
    const hasDark = /\bdark\b/.test(raw);
    if (hasLight && hasDark) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    return hasDark ? "dark" : "light";
  };
  const hostColorScheme = resolveHostColorScheme();

  const createDetailFrame = (detailUrl) => {
    const frame = document.createElement("iframe");
    frame.src = detailUrl.href;
    frame.title = "Doodlebook work detail";
    frame.loading = "lazy";
    frame.allow = "clipboard-write";
    frame.style.display = "block";
    frame.style.width = "100%";
    frame.style.height = "1200px";
    frame.style.border = "0";
    frame.style.background = "transparent";
    return frame;
  };

  // 检测 ?doodlebook= 参数：分享链接打开时自动嵌入作品详情
  const doodlebookParam = new URLSearchParams(window.location.search).get(
    "doodlebook",
  );
  if (doodlebookParam) {
    // 详情 iframe 挂进原嵌入容器位置；多余容器隐藏，无容器则退回 body 末尾
    const containers = document.querySelectorAll("[data-doodlebook]");
    const detailUrl = new URL(`/${doodlebookParam}`, embedOrigin);
    if (window.location.origin !== "null") {
      detailUrl.searchParams.set("host", window.location.origin);
      detailUrl.searchParams.set("hostUrl", window.location.href);
      // 分享模式标记：详情页「返回」按钮据此跳回宿主页面，而非 iframe 内后退
      detailUrl.searchParams.set("embedShare", "1");
    }
    detailUrl.searchParams.set("scheme", hostColorScheme);
    const frame = createDetailFrame(detailUrl);

    const respondHeight = (event) => {
      if (
        event.origin !== embedOrigin ||
        event.source !== frame.contentWindow ||
        typeof event.data !== "object" ||
        event.data === null ||
        event.data.type !== "doodlebook:height"
      ) {
        return;
      }
      const height = Number(event.data.height);
      if (!Number.isFinite(height)) {
        return;
      }
      frame.style.height = `${Math.min(20_000, Math.max(320, Math.ceil(height)))}px`;
    };
    window.addEventListener("message", respondHeight);
    frame.addEventListener("load", () => {
      frame.contentWindow?.postMessage(
        { type: "doodlebook:request-height" },
        embedOrigin,
      );
    });

    if (containers.length > 0) {
      const target = containers[0];
      if (target.tagName === "SCRIPT") {
        target.parentNode?.insertBefore(frame, target.nextSibling);
      } else {
        target.replaceChildren(frame);
      }
      containers.forEach((el, index) => {
        if (index > 0) {
          el.style.display = "none";
        }
      });
    } else {
      document.body.append(frame);
    }
    return; // 分享链接模式，不走正常嵌入流程
  }

  const mountFrame = (element, config) => {
    if (processed.has(element)) {
      return;
    }
    processed.add(element);

    const mode =
      config.mode === "gallery"
        ? "gallery"
        : config.mode === "canvas"
          ? "canvas"
          : "full";
    const requestedHeight = Number(config.height);
    const initialHeight = Number.isFinite(requestedHeight)
      ? Math.min(20_000, Math.max(320, Math.ceil(requestedHeight)))
      : mode === "gallery"
        ? 720
        : mode === "canvas"
          ? 1100
          : 1200;

    const source = new URL(`/embed/${mode}`, embedOrigin);
    if (window.location.origin !== "null") {
      source.searchParams.set("host", window.location.origin);
      // 宿主页面完整地址：详情页据此拼分享链接（点开回到博客内嵌展示）
      source.searchParams.set("hostUrl", window.location.href);
    }
    source.searchParams.set("scheme", hostColorScheme);

    const frame = document.createElement("iframe");
    frame.src = source.href;
    frame.title =
      config.title ||
      (mode === "gallery"
        ? "Doodlebook gallery"
        : mode === "canvas"
          ? "Doodlebook drawing canvas"
          : "Doodlebook drawing board and guestbook");
    frame.loading = config.loading === "eager" ? "eager" : "lazy";
    frame.allow = "clipboard-write";
    frame.style.display = "block";
    frame.style.width = "100%";
    frame.style.height = `${initialHeight}px`;
    frame.style.border = "0";
    frame.style.background = "transparent";

    const insertAfter = (target) => {
      if (target.parentNode) {
        target.parentNode.insertBefore(frame, target.nextSibling);
      } else {
        document.body.append(frame);
      }
    };

    if (element.tagName === "SCRIPT") {
      insertAfter(element);
    } else {
      element.replaceChildren(frame);
    }

    window.addEventListener("message", (event) => {
      if (
        event.origin !== embedOrigin ||
        event.source !== frame.contentWindow ||
        typeof event.data !== "object" ||
        event.data === null ||
        event.data.type !== "doodlebook:height"
      ) {
        return;
      }

      const height = Number(event.data.height);
      if (!Number.isFinite(height)) {
        return;
      }
      frame.style.height = `${Math.min(20_000, Math.max(320, Math.ceil(height)))}px`;
    });

    frame.addEventListener("load", () => {
      frame.contentWindow?.postMessage(
        { type: "doodlebook:request-height" },
        embedOrigin,
      );
    });
  };

  if (script?.hasAttribute("data-doodlebook")) {
    mountFrame(script, {
      mode: script.dataset.mode,
      height: script.dataset.height,
      title: script.dataset.title,
      loading: script.dataset.loading,
    });
  }

  for (const element of document.querySelectorAll("[data-doodlebook]")) {
    if (element.tagName !== "SCRIPT") {
      mountFrame(element, {
        mode: element.dataset.mode,
        height: element.dataset.height,
        title: element.dataset.title,
        loading: element.dataset.loading,
      });
    }
  }
})();
