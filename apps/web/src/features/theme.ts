export type ThemeOverride = "light" | "dark";

const normalizeTheme = (value: string | null): ThemeOverride | null =>
  value === "light" || value === "dark" ? value : null;

export const initTheme = (search: string = window.location.search): void => {
  const theme = normalizeTheme(new URLSearchParams(search).get("theme"));
  if (theme) {
    document.documentElement.dataset.theme = theme;
  }
};
