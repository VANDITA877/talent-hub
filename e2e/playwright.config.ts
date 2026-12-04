import { defineConfig, devices } from "@playwright/test";
import { ADMIN_STATE } from "./support/env";

const WEB_PORT = 4174;
const API_URL = process.env.E2E_API_URL ?? "http://localhost:4100";
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests",
  // Tests are written so they can run at the same time (see support/data.ts).
  fullyParallel: true,
  // A forgotten test.only must not silently skip the rest of the suite in CI.
  forbidOnly: isCI,
  // Retries hide flakiness locally, so only in CI; a test that passes on retry is reported as "flaky".
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  expect: { timeout: 7_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${WEB_PORT}`,
    // On failure: a full trace (DOM snapshots, network, console) you can step through.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Use a locally installed Chromium if Playwright's own download isn't available.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  projects: [
    // Runs first: seeds the database and saves logged-in sessions for the other tests.
    { name: "setup", testMatch: /global\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: ADMIN_STATE },
      dependencies: ["setup"],
    },
  ],
  // Builds the web app and serves it, with /api forwarded to the e2e API.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm --dir ../web build && pnpm --dir ../web exec vite preview --port ${WEB_PORT} --strictPort`,
        url: `http://localhost:${WEB_PORT}/login`,
        env: { API_PROXY_TARGET: API_URL },
        reuseExistingServer: !isCI,
        timeout: 120_000,
      },
});
