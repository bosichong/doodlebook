import { describe, expect, it } from "vitest";
import {
  MAX_BACKUP_BYTES,
  MAX_EXPORT_OBJECT_BYTES,
  utf8ByteLength,
} from "../../worker/src/services/backup";

describe("backup limits", () => {
  it("leaves room for Base64 and JSON metadata inside the import cap", () => {
    const encodedBytes = Math.ceil(MAX_EXPORT_OBJECT_BYTES / 3) * 4;
    expect(encodedBytes).toBeLessThan(MAX_BACKUP_BYTES);
    expect(MAX_BACKUP_BYTES - encodedBytes).toBeGreaterThanOrEqual(
      10 * 1024 * 1024,
    );
  });

  it("calculates UTF-8 bytes without allocating an encoded copy", () => {
    expect(utf8ByteLength("abc")).toBe(3);
    expect(utf8ByteLength("你好")).toBe(6);
    expect(utf8ByteLength("😀")).toBe(4);
  });
});
