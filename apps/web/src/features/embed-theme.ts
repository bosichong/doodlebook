export type HostTheme = "dark" | "light";

export const normalizeEmbedTheme = (value: unknown): HostTheme | null =>
  value === "dark" || value === "light" ? value : null;

// 后台设置还没读到时先用系统深浅兜底。
export const systemHostTheme = (): HostTheme =>
  window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
