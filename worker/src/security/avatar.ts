import type { Env } from "../types.ts";
import { decryptEmail, md5Hex } from "./crypto.ts";

/** Normalize an email the same way Gravatar-compatible services expect. */
export const normalizeAvatarEmail = (email: string): string =>
  email.trim().toLowerCase();

export const avatarHashFromEmail = (email: string): string =>
  md5Hex(normalizeAvatarEmail(email));

/** Decrypt the stored email and return its avatar hash, or null when absent. */
export const resolveAvatarHash = async (
  emailEncrypted: string | null | undefined,
  env: Env,
): Promise<string | null> => {
  const secret = env.EMAIL_ENCRYPTION_KEY?.trim();
  if (!emailEncrypted || !secret) {
    return null;
  }

  try {
    const email = await decryptEmail(emailEncrypted, secret);
    return email.trim() ? avatarHashFromEmail(email) : null;
  } catch {
    return null;
  }
};
