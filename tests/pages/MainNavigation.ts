import type { Locator, Page } from '@playwright/test'
import { uiString, type SubmenuLink } from '../utils/siteData'

/**
 * Page Object for the foundation header navigation.
 * Below the `nav-bar` breakpoint the menu sits in a drawer behind the
 * "Toggle menu" button. `followSubmenuLink` opens the drawer when it is closed,
 * so the same test runs at every viewport width.
 */
export class MainNavigation {
  readonly page: Page
  readonly landmark: Locator
  readonly menuToggle: Locator

  constructor(page: Page) {
    this.page = page
    this.landmark = page.getByRole('navigation', {
      name: uiString('nav.main')
    })
    this.menuToggle = page.getByRole('button', {
      name: uiString('nav.toggle_menu'),
      exact: true
    })
  }

  submenuButton(groupLabel: string): Locator {
    return this.landmark.getByRole('button', {
      name: uiString('nav.submenu_toggle', 'en', { label: groupLabel }),
      exact: true
    })
  }

  async followSubmenuLink({ groupLabel, item }: SubmenuLink): Promise<void> {
    if (await this.menuToggle.isVisible()) await this.menuToggle.click()

    const button = this.submenuButton(groupLabel)
    await button.click()

    const panelId = await button.getAttribute('aria-controls')
    if (!panelId) throw new Error(`Submenu "${groupLabel}" has no panel`)

    await this.page
      .locator(`#${panelId}`)
      .getByRole('link', { name: item.label, exact: true })
      .click()
  }
}
