import type { Locator, Page, Response } from '@playwright/test'
import { MainNavigation } from './MainNavigation'

/**
 * Page Object for the foundation homepage (`/`).
 * Keep selectors and visitor flows here so specs stay readable.
 */
export class HomePage {
  readonly page: Page
  readonly mainHeading: Locator
  readonly navigation: MainNavigation

  constructor(page: Page) {
    this.page = page
    this.mainHeading = page.getByRole('main').getByRole('heading', { level: 1 })
    this.navigation = new MainNavigation(page)
  }

  async goto(): Promise<Response | null> {
    return this.page.goto('/')
  }
}
