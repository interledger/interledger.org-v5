import type { Locator, Page } from '@playwright/test'

/**
 * Page Object for any content page. It knows only what every template
 * renders: a `main` landmark with one level-1 heading.
 */
export class ContentPage {
  readonly page: Page
  readonly mainHeading: Locator

  constructor(page: Page) {
    this.page = page
    this.mainHeading = page.getByRole('main').getByRole('heading', { level: 1 })
  }
}
