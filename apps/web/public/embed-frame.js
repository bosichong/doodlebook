// 首帧就判断是否在宿主 iframe 里打开作品详情：尽早挂上 data-embed-detail，
// 避免先按站点主题画一帧、再切换成嵌入主题（深色宿主里会闪一下）。
// CSP 是 script-src 'self'，所以用独立文件而不是内联脚本。
if (window.self !== window.top && location.pathname.indexOf("/works") === 0) {
  document.documentElement.dataset.embedDetail = "true";
}
