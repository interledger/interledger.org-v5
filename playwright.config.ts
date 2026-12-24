import { defineConfig, devices } from '@playwright/test'

// Not 1103: `pnpm start` runs astro dev there, and a local run would reuse it
// and test src/ instead of dist/.
const PORT = 1104
const BASE_URL = `http://localhost:${PORT}`
const isCI = !!process.env.CI
/** Specs that test mobile layout. Desktop projects skip them. */
const MOBILE_ONLY_SPECS = '**/mobile.spec.ts'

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
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: MOBILE_ONLY_SPECS
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testIgnore: MOBILE_ONLY_SPECS
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: MOBILE_ONLY_SPECS
    },
    // The site is mobile-first. iPhone 15 runs in WebKit, like Safari on iOS.
    { name: 'mobile-safari', use: { ...devices['iPhone 15'] } }
  ],

  webServer: {
    command: 'node tests/utils/serveDist.mjs',
    env: { E2E_PORT: String(PORT) },
    url: BASE_URL,
    reuseExistingServer: !isCI,
    timeout: 120 * 1000
  }
})
