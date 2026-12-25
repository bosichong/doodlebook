import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createLocalData } from "../worker/dev-data.mjs";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dataRoot = resolve(projectRoot, ".wrangler/dev");

rmSync(dataRoot, { recursive: true, force: true });
const localData = createLocalData(projectRoot);
localData.database.close();

console.log(`Local database and R2 were regenerated at ${dataRoot}.`);
