// 首帧就判断是否在宿主 iframe 里打开作品详情：尽早挂上 data-embed-detail，
// 避免先按站点主题画一帧、再切换成嵌入主题（深色宿主里会闪一下）。
// CSP 是 script-src 'self'，所以用独立文件而不是内联脚本。
if (window.self !== window.top && location.pathname.indexOf("/works") === 0) {
  document.documentElement.dataset.embedDetail = "true";
}

// 宿主通过 ?scheme= 传入它实际使用的 color-scheme，首帧就对齐，
// 避免子 iframe 的 color-scheme 与宿主不一致被画成不透明底色（iOS Safari 白底）。
if (window.self !== window.top) {
  const scheme = new URLSearchParams(location.search).get("scheme");
  if (scheme === "dark" || scheme === "light") {
    document.documentElement.dataset.embedScheme = scheme;
  }
}
