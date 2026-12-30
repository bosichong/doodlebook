import { describe, expect, it } from "vitest";
import { setReplayPlayIcon } from "../../apps/web/src/features/replay-icons";

// toggleAttribute 是 Element 上的标准方法，浏览器保证其语义；
// 这里验证 helper 传参是否正确（force = true 表示加上属性）。
const createIcon = (): {
  toggleAttribute: (name: string, force?: boolean) => void;
  toggles: { name: string; force: boolean | undefined }[];
} => {
  const toggles: { name: string; force: boolean | undefined }[] = [];
  return {
    toggles,
    toggleAttribute(name: string, force?: boolean): void {
      toggles.push({ name, force });
    },
  };
};

const element = (icon: ReturnType<typeof createIcon>): Element =>
  icon as unknown as Element;

describe("setReplayPlayIcon", () => {
  it("未播放：显示 ▶，隐藏 ⏸", () => {
    const playIcon = createIcon();
    const pauseIcon = createIcon();
    setReplayPlayIcon(element(playIcon), element(pauseIcon), false, false);
    expect(playIcon.toggles).toEqual([{ name: "hidden", force: false }]);
    expect(pauseIcon.toggles).toEqual([{ name: "hidden", force: true }]);
  });

  it("播放中：显示 ⏸，隐藏 ▶", () => {
    const playIcon = createIcon();
    const pauseIcon = createIcon();
    setReplayPlayIcon(element(playIcon), element(pauseIcon), true, false);
    expect(playIcon.toggles).toEqual([{ name: "hidden", force: true }]);
    expect(pauseIcon.toggles).toEqual([{ name: "hidden", force: false }]);
  });

  it("ended（播放到头）：回到 ▶，即使 playing 仍为 true（播放中拖进度条到最右端）", () => {
    const playIcon = createIcon();
    const pauseIcon = createIcon();
    setReplayPlayIcon(element(playIcon), element(pauseIcon), true, true);
    expect(playIcon.toggles).toEqual([{ name: "hidden", force: false }]);
    expect(pauseIcon.toggles).toEqual([{ name: "hidden", force: true }]);
  });

  it("ended 且未播放：显示 ▶", () => {
    const playIcon = createIcon();
    const pauseIcon = createIcon();
    setReplayPlayIcon(element(playIcon), element(pauseIcon), false, true);
    expect(playIcon.toggles).toEqual([{ name: "hidden", force: false }]);
    expect(pauseIcon.toggles).toEqual([{ name: "hidden", force: true }]);
  });
});
