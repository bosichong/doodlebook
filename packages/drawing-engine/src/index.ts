export * from "./draft";
export * from "./engine";
export * from "./export";
export * from "./pointer";
export * from "./render";

export const DEFAULT_PEN_COLOR = "#171717";
export const DEFAULT_PEN_SIZE = 3;
export const MIN_PEN_SIZE = 1;
export const MAX_PEN_SIZE = 30;
export const DEFAULT_ERASER_SIZE = 20;
export const MIN_ERASER_SIZE = 5;
export const MAX_ERASER_SIZE = 60;
export const PENCIL_COLORS = [
  "#171717",
  "#e4572e",
  "#f3b61f",
  "#2a9d8f",
  "#3a86ff",
  "#8338ec",
] as const;
