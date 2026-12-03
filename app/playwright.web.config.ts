import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./web-e2e",
  outputDir: "./test-results/web",
  reporter: process.env.GITHUB_ACTIONS ? [["line"], ["github"]] : "list",
  use: {
    baseURL: "http://127.0.0.1:8787",
    channel: process.env.PROMETHEUS_BROWSER_CHANNEL || undefined,
  },
  webServer: {
    command: "npm run build:web && node scripts/prepare-web-e2e.mjs && npm run preview:web -- --port 8787 --assets .wrangler/web-e2e-dist",
    url: "http://127.0.0.1:8787/content/index.json",
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
    env: { WRANGLER_SEND_METRICS: "false" },
  },
});
