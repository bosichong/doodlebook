import { base64UrlDecode, base64UrlEncode } from "@doodlebook/shared";

export interface WorkCursor {
  createdAt: number;
  id: string;
}

export const encodeWorkCursor = (cursor: WorkCursor): string =>
  base64UrlEncode(JSON.stringify(cursor));

export const decodeWorkCursor = (
  value: string | null,
): WorkCursor | null | "invalid" => {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(value)) as Partial<WorkCursor>;

    if (
      typeof parsed.createdAt !== "number" ||
      !Number.isFinite(parsed.createdAt) ||
      typeof parsed.id !== "string" ||
      parsed.id.length === 0
    ) {
      return "invalid";
    }

    return {
      createdAt: parsed.createdAt,
      id: parsed.id,
    };
  } catch {
    return "invalid";
  }
};
