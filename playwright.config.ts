import { defineConfig, devices } from "playwright/test";

const overrideBaseUrl = process.env.E2E_BASE_URL;
const baseURL = `${overrideBaseUrl ?? "http://127.0.0.1:8787"}`.replace(
  /\/?$/,
  "/",
);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  ...(overrideBaseUrl
    ? {}
    : {
        webServer: {
          command: "pnpm dev",
          url: "http://127.0.0.1:8787/api/health",
          reuseExistingServer: !process.env.CI,
        },
      }),
});
