import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PLACEHOLDER_DATABASE_ID = "00000000-0000-4000-8000-000000000001";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

const stripJsonc = (source) => {
  let result = "";
  let inString = false;
  let escaped = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    const next = source[index + 1];

    if (inString) {
      result += character;
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === '"') {
        inString = false;
      }
      continue;
    }

    if (character === '"') {
      inString = true;
      result += character;
      continue;
    }
    if (character === "/" && next === "/") {
      while (index < source.length && source[index] !== "\n") {
        index += 1;
      }
      result += "\n";
      continue;
    }
    if (character === "/" && next === "*") {
      index += 2;
      while (
        index < source.length &&
        !(source[index] === "*" && source[index + 1] === "/")
      ) {
        result += source[index] === "\n" ? "\n" : " ";
        index += 1;
      }
      index += 1;
      continue;
    }
    result += character;
  }

  return result.replace(/,\s*([}\]])/gu, "$1");
};

export const validateProductionConfig = (config) => {
  const errors = [];
  const production = config?.env?.production;
  if (!production || typeof production !== "object") {
    return ["wrangler.jsonc is missing env.production."];
  }

  if (!production.name) {
    errors.push("env.production.name is required.");
  }
  if (!production.vars?.ADMIN_USERNAME?.trim()) {
    errors.push("env.production.vars.ADMIN_USERNAME is required.");
  }
  if (production.vars?.ALLOW_DEV_ADMIN !== "false") {
    errors.push("env.production.vars.ALLOW_DEV_ADMIN must be false.");
  }

  const databaseIds = new Set();
  for (const database of [
    ...(config.d1_databases ?? []),
    ...(production.d1_databases ?? []),
  ]) {
    if (database?.binding === "DB") {
      databaseIds.add(database.database_id);
    }
  }
  if (databaseIds.size === 0) {
    errors.push("A D1 binding named DB is required.");
  }
  for (const id of databaseIds) {
    if (
      typeof id !== "string" ||
      id === PLACEHOLDER_DATABASE_ID ||
      !UUID_PATTERN.test(id)
    ) {
      errors.push(
        `D1 database_id must be replaced with the real resource UUID (found ${String(id)}).`,
      );
    }
  }

  let publicUrl = null;
  try {
    publicUrl = new URL(production.vars?.PUBLIC_APP_URL ?? "");
    if (publicUrl.protocol !== "https:") {
      errors.push("env.production.vars.PUBLIC_APP_URL must use https.");
    }
  } catch {
    errors.push("env.production.vars.PUBLIC_APP_URL must be a valid URL.");
  }

  const customDomain = production.routes?.find(
    (route) => route?.custom_domain === true,
  )?.pattern;
  const usesWorkersDev = publicUrl
    ? publicUrl.hostname.endsWith(".workers.dev")
    : false;
  if (!customDomain) {
    if (!usesWorkersDev) {
      errors.push(
        "env.production.routes must define a custom_domain route, or set PUBLIC_APP_URL to an *.workers.dev address.",
      );
    }
  } else if (publicUrl) {
    const routeHost = String(customDomain)
      .replace(/^https?:\/\//iu, "")
      .split("/", 1)[0];
    if (routeHost !== publicUrl.hostname) {
      errors.push(
        `PUBLIC_APP_URL host ${publicUrl.hostname} does not match custom domain ${routeHost}.`,
      );
    }
  }

  return errors;
};

const main = () => {
  const configPath = resolve(projectRoot, "wrangler.jsonc");
  const config = JSON.parse(stripJsonc(readFileSync(configPath, "utf8")));
  const errors = validateProductionConfig(config);
  if (!existsSync(resolve(projectRoot, "pnpm-lock.yaml"))) {
    errors.push("pnpm-lock.yaml is required for a reproducible deployment.");
  }
  if (errors.length > 0) {
    console.error("Production deployment configuration is incomplete:");
    for (const error of errors) {
      console.error(`- ${error}`);
    }
    process.exit(1);
  }

  if (!config.env.production.vars.TURNSTILE_SITE_KEY) {
    console.log(
      "Turnstile is not configured; built-in fixed-window request limits remain enabled.",
    );
  }
  console.log("Production deployment configuration checks passed.");
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main();
}
