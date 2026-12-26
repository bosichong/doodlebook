export class LocalD1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
  exec(sql: string): Promise<{ count: number; duration: number }>;
  close(): void;
}

export class LocalR2Bucket {
  constructor(root: string);
  put(
    key: string,
    value: Blob | ArrayBuffer | ArrayBufferView | string,
    options?: R2PutOptions,
  ): Promise<R2Object>;
  get(key: string): Promise<R2ObjectBody | null>;
  head(key: string): Promise<R2Object | null>;
  delete(key: string): Promise<void>;
}

export function createLocalData(
  root: string,
  dataRoot?: string,
): {
  database: LocalD1Database;
  bucket: LocalR2Bucket;
};
