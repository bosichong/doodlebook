import type { PublicWork } from "@doodlebook/data-model";

/**
 * Gravatar-compatible service used to resolve avatars from the email hash.
 * cravatar.cn mirrors Gravatar and is reachable from mainland China; any
 * failure falls back to the nickname initial.
 */
const AVATAR_SERVICE_URL = "https://cravatar.cn/avatar/";

const AVATAR_COLORS = [
  "#5b7fa6",
  "#7a9e7e",
  "#b07c9a",
  "#a8875a",
  "#7586c2",
  "#5f9ea0",
  "#b2705f",
  "#8b7bb5",
];

export type AvatarWork = Pick<PublicWork, "nickname"> & {
  avatarHash?: string | null;
};

const colorFor = (seed: string): string => {
  let hash = 0;
  for (const character of seed) {
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? AVATAR_COLORS[0]!;
};

export const getAvatarInitial = (nickname: string): string =>
  (Array.from(nickname.trim())[0] ?? "?").toLocaleUpperCase();

const createInitialAvatar = (nickname: string): HTMLElement => {
  const initial = document.createElement("span");
  initial.className = "avatar-initial";
  initial.textContent = getAvatarInitial(nickname);
  initial.style.backgroundColor = colorFor(nickname);
  return initial;
};

export const createAvatar = (work: AvatarWork): HTMLElement => {
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  avatar.setAttribute("aria-hidden", "true");

  if (!work.avatarHash) {
    avatar.append(createInitialAvatar(work.nickname));
    return avatar;
  }

  const image = document.createElement("img");
  image.className = "avatar-image";
  image.alt = "";
  image.width = 64;
  image.height = 64;
  image.loading = "lazy";
  image.decoding = "async";
  image.referrerPolicy = "no-referrer";
  image.src = `${AVATAR_SERVICE_URL}${work.avatarHash}?s=80&d=404`;
  image.addEventListener(
    "error",
    () => {
      image.replaceWith(createInitialAvatar(work.nickname));
    },
    { once: true },
  );
  avatar.append(image);
  return avatar;
};
