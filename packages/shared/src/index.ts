export const PROJECT_NAME = "Doodlebook";
export const PROJECT_TAGLINE = "Draw a little. Leave a memory.";

export const MESSAGE_LENGTH_LIMIT = {
  min: 10,
  max: 2000,
  default: 500,
} as const;

export const LIMITS = {
  nickname: 20,
  email: 254,
  website: 254,
  title: 40,
  description: MESSAGE_LENGTH_LIMIT.default,
} as const;

export const PAGE_COPY_FIELDS = {
  tagline: { maxLength: 120, multiline: false },
} as const;

export type PageCopyKey = keyof typeof PAGE_COPY_FIELDS;

export interface WorkFields {
  nickname: string;
  email: string;
  website: string;
  title: string;
  description: string;
}

export interface WorkFieldErrors {
  nickname?: string;
  email?: string;
  website?: string;
  title?: string;
  description?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHARACTER_PATTERN =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

export const characterLength = (value: string): number =>
  Array.from(value).length;

const normalizeSingleLine = (value: string): string =>
  value.replace(/\s+/g, " ").trim();

const normalizeDescription = (value: string): string =>
  value.replace(/\r\n?/g, "\n").trim();

const normalizeWebsite = (value: string): string => {
  const normalized = normalizeSingleLine(value);
  if (!normalized) {
    return "";
  }

  const candidate = /^[a-z][a-z0-9+.-]*:/iu.test(normalized)
    ? normalized
    : `https://${normalized}`;

  try {
    return new URL(candidate).href;
  } catch {
    return candidate;
  }
};

export const normalizeWorkFields = (
  input: Partial<Record<keyof WorkFields, unknown>>,
): WorkFields => ({
  nickname:
    typeof input.nickname === "string"
      ? normalizeSingleLine(input.nickname)
      : "",
  email: typeof input.email === "string" ? input.email.trim() : "",
  website:
    typeof input.website === "string" ? normalizeWebsite(input.website) : "",
  title:
    typeof input.title === "string" ? normalizeSingleLine(input.title) : "",
  description:
    typeof input.description === "string"
      ? normalizeDescription(input.description)
      : "",
});

export interface WorkValidationOptions {
  emailRequired?: boolean;
  nicknameMaxLength?: number;
  descriptionMaxLength?: number;
}

export const validateWorkFields = (
  fields: WorkFields,
  options: WorkValidationOptions = {},
): WorkFieldErrors => {
  const errors: WorkFieldErrors = {};
  const emailRequired = options.emailRequired === true;
  const nicknameMaxLength = options.nicknameMaxLength ?? LIMITS.nickname;
  const descriptionMaxLength =
    options.descriptionMaxLength ?? LIMITS.description;

  if (fields.nickname.length === 0) {
    errors.nickname = "Nickname is required.";
  } else if (characterLength(fields.nickname) > nicknameMaxLength) {
    errors.nickname = `Nickname must be at most ${nicknameMaxLength} characters.`;
  }

  if (characterLength(fields.title) > LIMITS.title) {
    errors.title = `Title must be at most ${LIMITS.title} characters.`;
  }

  if (characterLength(fields.description) > descriptionMaxLength) {
    errors.description = `Message must be at most ${descriptionMaxLength} characters.`;
  }

  if (fields.email.length === 0 && emailRequired) {
    errors.email = "Email is required.";
  } else if (fields.email.length > 0) {
    if (
      characterLength(fields.email) > LIMITS.email ||
      !EMAIL_PATTERN.test(fields.email)
    ) {
      errors.email = "Enter a valid email address.";
    }
  }

  if (characterLength(fields.website) > LIMITS.website) {
    errors.website = `Website must be at most ${LIMITS.website} characters.`;
  } else if (fields.website.length > 0) {
    try {
      const url = new URL(fields.website);
      if (
        (url.protocol !== "http:" && url.protocol !== "https:") ||
        !url.hostname ||
        url.username ||
        url.password
      ) {
        errors.website = "Enter a valid http or https website.";
      }
    } catch {
      errors.website = "Enter a valid http or https website.";
    }
  }

  for (const [field, value] of Object.entries(fields)) {
    if (CONTROL_CHARACTER_PATTERN.test(value)) {
      errors[field as keyof WorkFields] = "Control characters are not allowed.";
    }
  }

  return errors;
};

export const base64UrlEncode = (value: string): string => {
  const bytes = new TextEncoder().encode(value);
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
};

export const base64UrlDecode = (value: string): string => {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));

  return new TextDecoder().decode(bytes);
};
