import type { Locator, Page, Response } from '@playwright/test'
import { uiString } from '../utils/siteData'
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
    this.heading = page.getByRole('heading', {
      level: 1,
      name: uiString('not_found.title'),
      exact: true
    })
    this.returnHomeLink = page.getByRole('link', {
      name: uiString('not_found.cta_home'),
      exact: true
    })
  }

  async gotoNonexistent(
    path: string = NONEXISTENT_PATH
  ): Promise<Response | null> {
    return this.page.goto(path)
  }
}
