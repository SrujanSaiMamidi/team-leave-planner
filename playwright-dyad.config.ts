import { defineConfig } from "@playwright/test";

// Load the git-ignored local settings (database URLs and sign-in test values).
try {
  process.loadEnvFile(".env.local");
} catch {
  // Handled below if required env vars are missing.
}

const databaseUrl = process.env.DATABASE_URL?.trim();
const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set in .env.local.");
}
if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL is not set in .env.local.");
}
if (testDatabaseUrl === databaseUrl) {
  throw new Error("TEST_DATABASE_URL must be different from DATABASE_URL.");
}

// Uses Playwright's bundled Chromium (not Microsoft Edge) and starts its own
// dev server on a dedicated test port pinned strictly to TEST_DATABASE_URL
// with --strictPort and reuseExistingServer: false.
const testPort = process.env.DYAD_TEST_PORT || "32105";
const testBaseUrl = process.env.DYAD_TEST_BASE_URL || `http://127.0.0.1:${testPort}`;

export default defineConfig({
  testDir: "./e2e-tests",
  // Run serially against the single dev server.
  workers: 1,
  fullyParallel: false,
  reporter: [["json", { outputFile: "test-results/results.json" }]],
  use: {
    browserName: "chromium",
    baseURL: testBaseUrl,
    // Slow motion: Dyad sets DYAD_TEST_SLOW_MO (milliseconds between
    // actions) while the Tests panel's slow-motion toggle is on, so a run is
    // easy to follow. Unset means full speed.
    launchOptions: { slowMo: Number(process.env.DYAD_TEST_SLOW_MO) || 0 },
    // Off for a preview run: tracing expects browser-global CDP access, which
    // the preview-only automation broker deliberately rejects. The fixture
    // shim attaches a screenshot of the selected page instead.
    screenshot: process.env.DYAD_PREVIEW_CDP_ENDPOINT
      ? "off"
      : "only-on-failure",
    trace: process.env.DYAD_PREVIEW_CDP_ENDPOINT ? "off" : "retain-on-failure",
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${testPort} --strictPort`,
    url: `http://127.0.0.1:${testPort}`,
    reuseExistingServer: false,
    env: {
      USE_TEST_DATABASE: "1",
      TEST_DATABASE_URL: testDatabaseUrl,
      BOLT_DATABASE_URL: testDatabaseUrl,
      DATABASE_URL: databaseUrl,
    },
  },
});
