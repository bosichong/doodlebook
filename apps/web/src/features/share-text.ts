import type { PublicWork } from "@doodlebook/data-model";

export const buildWorkShareText = (
  work: Pick<PublicWork, "title" | "nickname" | "description">,
  url: string,
): string =>
  [work.title.trim() || work.nickname.trim(), work.description.trim(), url]
    .filter(Boolean)
    .join("\n\n");
