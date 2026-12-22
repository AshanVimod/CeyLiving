import { defineConfig, devices } from "@playwright/test";

// B15: the end-to-end journey (e2e/). Never run by `npm test`; run it with
//   npm run e2e:local      a local production stack (scripts/e2e-local.mjs starts it and sets BASE_URL)
//   npm run e2e:staging    staging: BASE_URL, CF_ACCESS_CLIENT_ID/SECRET, E2E_ADMIN_*, MAILPIT_URL (README, "End-to-end")
// One browser, one worker: the journey is one story whose steps depend on each other.
const baseURL = process.env.BASE_URL;
if (!baseURL) throw new Error("BASE_URL is not set: use npm run e2e:local, or set it for staging (README).");

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  // The whole journey is one test; a staging run waits on PayHere's sandbox and the worker.
  timeout: 10 * 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results/playwright",
  use: {
    baseURL,
    ...devices["Desktop Chrome"],
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    // Kept only when the journey fails. They hold the run's own made-up people, nothing else.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
});
