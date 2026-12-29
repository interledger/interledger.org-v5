import type { Locator, Page } from '@playwright/test'
import { uiString, type Locale } from '../utils/siteData'
import { MainNavigation } from './MainNavigation'

/**
 * Page Object for the language switch. Labels are in the language of the
 * current page. Where the switch is depends on the page and the width:
 * - the EN/ES pill list (`LanguageSwitcher.astro`) in the header, or
 * - inside the menu drawer, either the pill list or one "Switch to ES" link
 *   (`FoundationHeader.astro`).
 */
export class LanguageSwitcher {
  readonly page: Page
  readonly pageLocale: Locale
  readonly list: Locator

  constructor(page: Page, pageLocale: Locale) {
    this.page = page
    this.pageLocale = pageLocale
    this.list = page
      .getByRole('list', {
        name: uiString('nav.language_switcher', pageLocale)
      })
      .filter({ visible: true })
  }

  link(locale: Locale): Locator {
    return this.list.getByRole('link', {
      name: uiString(`nav.locale_name.${locale}`, this.pageLocale),
      exact: true
    })
  }

  /** The drawer's single link to the other language. */
  drawerLink(locale: Locale): Locator {
    return this.page.getByRole('link', {
      name: uiString('nav.switch_language', this.pageLocale, {
        locale: locale.toUpperCase()
      }),
      exact: true
    })
  }

  async switchTo(locale: Locale): Promise<void> {
    if ((await this.list.count()) === 0) {
      await new MainNavigation(this.page, {
        locale: this.pageLocale
      }).openDrawerIfClosed()
    }
    const target = this.link(locale)
      .or(this.drawerLink(locale).filter({ visible: true }))
      .first()
    await target.click()
  }
}
