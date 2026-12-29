import type { Locator, Page, Response } from '@playwright/test'
import type { Locale } from '../utils/siteData'
import { MainNavigation } from './MainNavigation'

/**
 * Page Object for the foundation homepage (`/` and `/es/`).
 * Keep selectors and visitor flows here so specs stay readable.
 */
export class HomePage {
  readonly page: Page
  readonly mainHeading: Locator
  readonly navigation: MainNavigation

  readonly locale: Locale

  constructor(page: Page, locale: Locale = 'en') {
    this.page = page
    this.locale = locale
    this.mainHeading = page.getByRole('main').getByRole('heading', { level: 1 })
    this.navigation = new MainNavigation(page, { locale })
  }

  static pathFor(locale: Locale): string {
    return locale === 'en' ? '/' : `/${locale}/`
  }

  async goto(): Promise<Response | null> {
    return this.page.goto(HomePage.pathFor(this.locale))
  }
}
