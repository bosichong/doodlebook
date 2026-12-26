import type { IncomingMessage } from "node:http";
import type { Env } from "./src/types.ts";

export const MAX_STANDARD_REQUEST_BYTES: number;
export const MAX_BACKUP_REQUEST_BYTES: number;

export function createLocalAssetFetcher(distDirectory: string): {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
};

export function createLocalWorkerEnv(
  projectRoot: string,
  options?: {
    dataRoot?: string;
    distDirectory?: string;
    environment?: string;
  },
): {
  localData: {
    database: { close(): void };
    bucket: unknown;
  };
  dataRoot: string;
  env: Env;
};

export function readRequestBody(
  request: IncomingMessage,
  maximumBytes?: number,
): Promise<Buffer | undefined | "too-large">;

export function createLocalRequest(
  incomingRequest: IncomingMessage,
  body: Buffer | Uint8Array | undefined,
  port: number,
  options?: { trustProxy?: boolean },
): { host: string; request: Request };
