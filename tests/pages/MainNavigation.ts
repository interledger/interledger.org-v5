import { expect, type Locator, type Page } from '@playwright/test'
import { uiString, type Locale, type SubmenuLink } from '../utils/siteData'

/** How long one click waits for the drawer before it clicks again. */
const DRAWER_OPEN_TIMEOUT_MS = 1000

/**
 * Page Object for a site's header navigation (foundation or summit).
 * Below the `nav-bar` breakpoint the menu sits in a drawer behind the
 * "Toggle menu" button. `openDrawerIfClosed` opens it, so the same test runs
 * at every viewport width.
 */
export class MainNavigation {
  readonly page: Page
  readonly locale: Locale
  readonly landmark: Locator
  readonly menuToggle: Locator

  constructor(
    page: Page,
    {
      locale = 'en',
      landmarkName = uiString('nav.main', locale)
    }: { locale?: Locale; landmarkName?: string } = {}
  ) {
    this.page = page
    this.locale = locale
    this.landmark = page.getByRole('navigation', { name: landmarkName })
    this.menuToggle = page.getByRole('button', {
      name: uiString('nav.toggle_menu', locale),
      exact: true
    })
  }

  /**
   * Opens the drawer when the toggle is visible. Retries the click: right
   * after a navigation the toggle can be on screen before its script runs,
   * and that first click does nothing.
   */
  async openDrawerIfClosed(): Promise<void> {
    if (!(await this.menuToggle.isVisible())) return
    await expect(async () => {
      if ((await this.menuToggle.getAttribute('aria-expanded')) !== 'true') {
        await this.menuToggle.click()
      }
      await expect(this.menuToggle).toHaveAttribute('aria-expanded', 'true', {
        timeout: DRAWER_OPEN_TIMEOUT_MS
      })
    }).toPass()
  }

  submenuButton(groupLabel: string): Locator {
    return this.landmark.getByRole('button', {
      name: uiString('nav.submenu_toggle', this.locale, { label: groupLabel }),
      exact: true
    })
  }

  /** Opens a submenu and returns its panel. */
  async openSubmenu(groupLabel: string): Promise<Locator> {
    await this.openDrawerIfClosed()
    const button = this.submenuButton(groupLabel)
    if ((await button.getAttribute('aria-expanded')) !== 'true') {
      await button.click()
    }
    const panelId = await button.getAttribute('aria-controls')
    if (!panelId) throw new Error(`Submenu "${groupLabel}" has no panel`)
    return this.page.locator(`#${panelId}`)
  }

  async followSubmenuLink({ groupLabel, item }: SubmenuLink): Promise<void> {
    const panel = await this.openSubmenu(groupLabel)
    await panel.getByRole('link', { name: item.label, exact: true }).click()
  }
}
