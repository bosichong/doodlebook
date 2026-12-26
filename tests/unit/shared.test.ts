import { describe, expect, it } from "vitest";
import {
  PROJECT_NAME,
  PROJECT_TAGLINE,
  base64UrlDecode,
  base64UrlEncode,
  normalizeWorkFields,
  validateWorkFields,
} from "../../packages/shared/src";

describe("shared project constants", () => {
  it("exposes the product identity", () => {
    expect(PROJECT_NAME).toBe("Doodlebook");
    expect(PROJECT_TAGLINE).toBe("Draw a little. Leave a memory.");
  });

  it("normalizes and validates public work fields", () => {
    const fields = normalizeWorkFields({
      nickname: "  林  ",
      title: "  A   title ",
      description: "line 1\r\nline 2",
      email: "author@example.com",
      website: "example.com",
    });
    expect(fields).toEqual({
      nickname: "林",
      title: "A title",
      description: "line 1\nline 2",
      email: "author@example.com",
      website: "https://example.com/",
    });
    expect(validateWorkFields(fields)).toEqual({});
  });

  it("rejects missing nickname and invalid email", () => {
    const errors = validateWorkFields({
      nickname: "",
      title: "",
      description: "",
      email: "not-an-email",
      website: "javascript:alert(1)",
    });
    expect(errors.nickname).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.website).toBeTruthy();
  });

  it("treats email as optional by default and allows an empty website", () => {
    const noEmail = validateWorkFields({
      nickname: "Author",
      email: "",
      website: "",
      title: "",
      description: "",
    });
    expect(noEmail).toEqual({});

    const requiredEmail = validateWorkFields(
      {
        nickname: "Author",
        email: "",
        website: "",
        title: "",
        description: "",
      },
      { emailRequired: true },
    );
    expect(requiredEmail.email).toBe("Email is required.");
    expect(requiredEmail.website).toBeUndefined();

    const valid = validateWorkFields({
      nickname: "Author",
      email: "author@example.com",
      website: "",
      title: "",
      description: "",
    });
    expect(valid).toEqual({});
  });

  it("enforces the fixed nickname length and configurable description limit", () => {
    const longNickname = validateWorkFields({
      nickname: "a".repeat(21),
      email: "",
      website: "",
      title: "",
      description: "",
    });
    expect(longNickname.nickname).toBe(
      "Nickname must be at most 20 characters.",
    );

    const defaultDescription = validateWorkFields({
      nickname: "Author",
      email: "",
      website: "",
      title: "",
      description: "b".repeat(501),
    });
    expect(defaultDescription.description).toBe(
      "Message must be at most 500 characters.",
    );

    const customDescription = validateWorkFields(
      {
        nickname: "Author",
        email: "",
        website: "",
        title: "",
        description: "b".repeat(51),
      },
      { descriptionMaxLength: 50 },
    );
    expect(customDescription.description).toBe(
      "Message must be at most 50 characters.",
    );
  });

  it("round-trips opaque pagination cursors", () => {
    const value = JSON.stringify({ createdAt: 123, id: "abc/中文" });
    expect(base64UrlDecode(base64UrlEncode(value))).toBe(value);
  });
});
