// 回放播放/暂停图标切换的唯一实现，详情页与嵌入回放页共用。
// 两个曾经的坑：
// 1. SVGElement 没有 hidden IDL 属性，直接 `el.hidden = x` 是空操作（不隐藏也不报错），
//    必须走 attribute；用 toggleAttribute 兼容所有浏览器（含 iPhone Safari）。
// 2. ended（播放到头）时即使 playing 短暂为 true（如播放中拖进度条到最右端），
//    图标也要回到 ▶，不能只看 playing。
export const setReplayPlayIcon = (
  playIcon: Element,
  pauseIcon: Element,
  playing: boolean,
  ended: boolean,
): void => {
  const showPlay = !playing || ended;
  playIcon.toggleAttribute("hidden", !showPlay);
  pauseIcon.toggleAttribute("hidden", showPlay);
};
