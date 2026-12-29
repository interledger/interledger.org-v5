import { defineConfig, devices } from '@playwright/test'

/**
 * Smoke suite for a Netlify deploy preview. It checks what only Netlify does:
 * redirects, the 404 status, the Image CDN and response headers. The main
 * suite (`playwright.config.ts`) tests the static build.
 *
 * Set PREVIEW_URL to the preview's address, for example
 * https://deploy-preview-123--interledger-org-v5.netlify.app
 */
const previewUrl = process.env.PREVIEW_URL
if (!previewUrl) {
  throw new Error('Set PREVIEW_URL to the deploy preview URL')
}
const isCI = !!process.env.CI

export default defineConfig({
  testDir: './tests',
  testMatch: 'preview/**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: previewUrl,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  // Netlify behaves the same for every browser.
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }]
})
