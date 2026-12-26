import type { PublicWork } from "@doodlebook/data-model";
import { PROJECT_NAME } from "@doodlebook/shared";
import { failure } from "../http/response.ts";
import {
  getAppOrigin,
  getPublishedWorkById,
  workRowToPublic,
} from "../services/works.ts";
import { getSettings } from "../services/settings.ts";
import type { Env } from "../types.ts";
import { isUuid } from "./public.ts";

const WORK_PAGE_PATTERN = /^\/works\/([^/]+)\/?$/u;

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export const injectWorkMetadata = (
  html: string,
  work: PublicWork,
  workUrl: string,
  projectName = PROJECT_NAME,
): string => {
  const displayTitle = work.nickname;
  const pageTitle = `${displayTitle} — ${projectName}`;
  const description =
    work.description.trim() ||
    work.website ||
    `By ${work.nickname} on ${projectName}`;
  const tags = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(projectName)}" />`,
    `<meta property="og:title" content="${escapeHtml(pageTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:image" content="${escapeHtml(work.imageUrl)}" />`,
    `<meta property="og:image:width" content="${work.canvasWidth}" />`,
    `<meta property="og:image:height" content="${work.canvasHeight}" />`,
    `<meta property="og:url" content="${escapeHtml(workUrl)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(pageTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(work.imageUrl)}" />`,
  ].join("\n    ");

  return html
    .replace(
      /<title>.*?<\/title>/isu,
      `<title>${escapeHtml(pageTitle)}</title>`,
    )
    .replace(
      /<meta\s+name=["']description["'][^>]*>/isu,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    )
    .replace("</head>", `    ${tags}\n  </head>`);
};

const fetchNotFoundPage = async (
  request: Request,
  env: Env,
): Promise<Response> => {
  const pageResponse = await env.ASSETS.fetch(
    new Request(new URL("/404.html", request.url), {
      method: "GET",
      headers: request.headers,
    }),
  );

  if (pageResponse.ok) {
    const html = await pageResponse.text();
    return new Response(html, {
      status: 404,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-cache",
      },
    });
  }

  return failure(404, "WORK_NOT_FOUND", "Work not found.");
};

export const handleWorkPage = async (
  request: Request,
  env: Env,
): Promise<Response | null> => {
  const match = WORK_PAGE_PATTERN.exec(new URL(request.url).pathname);
  if (!match) {
    return null;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return failure(405, "METHOD_NOT_ALLOWED", "Method not allowed.");
  }

  const id = match[1] ?? "";
  if (!isUuid(id)) {
    return fetchNotFoundPage(request, env);
  }

  const workRow = await getPublishedWorkById(env, id);
  if (!workRow) {
    return fetchNotFoundPage(request, env);
  }

  const shellResponse = await env.ASSETS.fetch(
    new Request(new URL("/works/index.html", request.url), {
      method: "GET",
      headers: request.headers,
    }),
  );

  if (!shellResponse.ok) {
    return fetchNotFoundPage(request, env);
  }

  const work = await workRowToPublic(workRow, env, request);
  const settings = await getSettings(env);
  const workUrl = `${getAppOrigin(env, request)}/works/${work.id}`;
  const html = injectWorkMetadata(
    await shellResponse.text(),
    work,
    workUrl,
    settings.pageTitle,
  );

  return new Response(request.method === "HEAD" ? null : html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
};
