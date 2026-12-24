import type { Locator, Page, Response } from '@playwright/test'
import { NONEXISTENT_PATH } from '../utils/urls'

/**
 * Page Object for the custom 404 experience (`src/pages/404.astro`).
 * A missing URL keeps the requested path, renders this page and answers with
 * HTTP 404, as on Netlify.
 */
export class NotFoundPage {
  readonly page: Page
  readonly heading: Locator
  readonly returnHomeLink: Locator

  constructor(page: Page) {
    this.page = page
    // Copy uses a unicode ellipsis (`…`), not three ASCII dots.
    this.heading = page.getByRole('heading', {
      level: 1,
      name: /page not found/i
    })
    this.returnHomeLink = page.getByRole('link', {
      name: /return to homepage/i
    })
  }

  async gotoNonexistent(
    path: string = NONEXISTENT_PATH
  ): Promise<Response | null> {
    return this.page.goto(path)
  }
}
