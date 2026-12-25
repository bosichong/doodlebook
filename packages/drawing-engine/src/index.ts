export * from "./draft";
export * from "./engine";
export * from "./export";
export * from "./pointer";
export * from "./render";

export const DEFAULT_PEN_COLOR = "#000000";
export const DEFAULT_PEN_SIZE = 3;
export const MIN_PEN_SIZE = 1;
export const MAX_PEN_SIZE = 30;
export const DEFAULT_ERASER_SIZE = 20;
export const MIN_ERASER_SIZE = 5;
export const MAX_ERASER_SIZE = 60;
export const BASE_PEN_COLORS = ["#000000", "#ffffff"] as const;
// An 8 x 7 grid based on Tailwind Color scales: one neutral row followed by
// six light-to-dark shades for red, orange, yellow, green, teal, blue, purple,
// and pink. Black and white stay separate as quick colors.
export const COLOR_PALETTE_COLORS = [
  "#f8fafc",
  "#e2e8f0",
  "#cbd5e1",
  "#94a3b8",
  "#64748b",
  "#475569",
  "#334155",
  "#1e293b",
  "#fecaca",
  "#fed7aa",
  "#fef08a",
  "#bbf7d0",
  "#99f6e4",
  "#bfdbfe",
  "#e9d5ff",
  "#fbcfe8",
  "#fca5a5",
  "#fdba74",
  "#fde047",
  "#86efac",
  "#5eead4",
  "#93c5fd",
  "#d8b4fe",
  "#f9a8d4",
  "#f87171",
  "#fb923c",
  "#facc15",
  "#4ade80",
  "#2dd4bf",
  "#60a5fa",
  "#c084fc",
  "#f472b6",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#a855f7",
  "#ec4899",
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#0d9488",
  "#2563eb",
  "#9333ea",
  "#db2777",
  "#991b1b",
  "#9a3412",
  "#854d0e",
  "#166534",
  "#115e59",
  "#1d4ed8",
  "#6b21a8",
  "#9d174d",
] as const;
export const PENCIL_COLORS = [
  ...BASE_PEN_COLORS,
  ...COLOR_PALETTE_COLORS,
] as const;
