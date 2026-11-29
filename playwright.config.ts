import { defineConfig, devices } from '@playwright/test'

/** The port the suite serves the production build on; Playwright starts the server and stops it itself. */
const PREVIEW_PORT = 8821

/** Where the production build is served during the suite. */
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}`

// End-to-end tests against the production build (`pnpm test:e2e` builds first), in Chromium only.
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  forbidOnly: true,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL: PREVIEW_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm preview --host 127.0.0.1 --port ${PREVIEW_PORT}`,
    url: PREVIEW_URL,
    reuseExistingServer: false,
  },
})
