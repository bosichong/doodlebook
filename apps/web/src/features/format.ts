import { getLocale, t } from "./i18n";

export const formatDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  return new Intl.DateTimeFormat(getLocale(), {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
};

export const formatDateTime = (timestamp: number): string =>
  new Intl.DateTimeFormat(getLocale(), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));

export const formatReplayTime = (milliseconds: number): string => {
  const safe = Math.max(0, milliseconds);
  const totalSeconds = safe / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((safe % 1000) / 100);
  return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths}`;
};

export const formatDuration = (milliseconds: number): string => {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  if (seconds < 60) {
    return t("duration.seconds", { seconds });
  }
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return t("duration.minutes", { minutes, seconds: remainder });
};

export const getWorkIdFromPath = (pathname = location.pathname): string => {
  const match = /\/works\/([^/]+)\/?$/u.exec(pathname);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
};
