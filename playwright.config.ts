import { defineConfig, devices } from '@playwright/test'

const PORT = 1103
const BASE_URL = `http://localhost:${PORT}`
const isCI = !!process.env.CI

/**
 * Playwright E2E config for the Astro site.
 * Specs: `tests/e2e/` · Page Objects: `tests/pages/` · Helpers: `tests/utils/`
 * The suite runs against the built site in `dist/`. See `tests/README.md`.
 */
export default defineConfig({
  testDir: './tests',
  testMatch: 'e2e/**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: BASE_URL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure'
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } }
  ],

  webServer: {
    command: 'node tests/utils/serveDist.mjs',
    env: { E2E_PORT: String(PORT) },
    url: BASE_URL,
    reuseExistingServer: !isCI,
    timeout: 120 * 1000
  }
})
