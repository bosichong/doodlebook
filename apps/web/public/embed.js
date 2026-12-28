(() => {
  "use strict";

  const script = document.currentScript;
  const scriptUrl = new URL(
    script?.src || "https://draw.suiyan.cc/embed.js",
    window.location.href,
  );
  const embedOrigin = scriptUrl.origin;
  const processed = new WeakSet();

  // 检测 ?doodlebook= 参数：分享链接打开时自动嵌入作品详情
  const doodlebookParam = new URLSearchParams(window.location.search).get(
    "doodlebook",
  );
  if (doodlebookParam) {
    // 隐藏正常嵌入容器，只显示作品详情
    document.querySelectorAll("[data-doodlebook]").forEach((el) => {
      el.style.display = "none";
    });
    const detailUrl = new URL(`/${doodlebookParam}`, embedOrigin);
    if (window.location.origin !== "null") {
      detailUrl.searchParams.set("host", window.location.origin);
      detailUrl.searchParams.set("hostUrl", window.location.href);
    }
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
    document.body.append(frame);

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
