import { describe, expect, it } from "vitest";
import { validateProductionConfig } from "../../scripts/check-production-config.mjs";

const validConfig = {
  d1_databases: [
    {
      binding: "DB",
      database_id: "11111111-2222-4333-8444-555555555555",
    },
  ],
  env: {
    production: {
      name: "doodlebook-production",
      routes: [
        {
          pattern: "draw.suiyan.cc",
          custom_domain: true,
        },
      ],
      d1_databases: [
        {
          binding: "DB",
          database_id: "11111111-2222-4333-8444-555555555555",
        },
      ],
      vars: {
        PUBLIC_APP_URL: "https://draw.suiyan.cc",
        ALLOW_DEV_ADMIN: "false",
        ADMIN_USERNAME: "owner",
      },
    },
  },
};

describe("production deployment preflight", () => {
  it("accepts a complete production resource configuration", () => {
    expect(validateProductionConfig(validConfig)).toEqual([]);
  });

  it("accepts an *.workers.dev deployment without a custom domain route", () => {
    const workersDev = structuredClone(validConfig);
    delete (workersDev.env.production as { routes?: unknown }).routes;
    workersDev.env.production.vars.PUBLIC_APP_URL =
      "https://doodlebook-production.example.workers.dev";
    expect(validateProductionConfig(workersDev)).toEqual([]);
  });

  it("rejects placeholder D1 ids and mismatched public domains", () => {
    const invalid = structuredClone(validConfig);
    invalid.d1_databases[0]!.database_id =
      "00000000-0000-4000-8000-000000000001";
    invalid.env.production.d1_databases[0]!.database_id =
      "00000000-0000-4000-8000-000000000001";
    invalid.env.production.routes[0]!.pattern = "other.example";
    const errors = validateProductionConfig(invalid);
    expect(errors.some((error) => error.includes("real resource UUID"))).toBe(
      true,
    );
    expect(errors.some((error) => error.includes("does not match"))).toBe(true);
  });
});
