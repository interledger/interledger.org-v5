import { test, expect } from '@playwright/test'
import { ContentPage } from '../pages/ContentPage'
import { HomePage } from '../pages/HomePage'
import { LanguageSwitcher } from '../pages/LanguageSwitcher'
import { firstSubmenuLink, uiString, type Locale } from '../utils/siteData'

const LOCALES: Locale[] = ['en', 'es']

/** Pathname of the page's `hreflang` alternate for `locale`. */
async function alternatePath(
  page: import('@playwright/test').Page,
  locale: Locale
): Promise<string> {
  const href = await page
    .locator(`link[rel="alternate"][hreflang="${locale}"]`)
    .getAttribute('href')
  if (!href) throw new Error(`No hreflang="${locale}" alternate`)
  return new URL(href).pathname
}

test.describe('Languages', () => {
  for (const locale of LOCALES) {
    test(`${locale.toUpperCase()} homepage loads in its language`, async ({
      page
    }) => {
      const home = new HomePage(page, locale)
      const response = await home.goto()
      expect(response?.status()).toBe(200)
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await expect(page).toHaveTitle(uiString('site.title.foundation', locale))
      await expect(home.mainHeading).toBeVisible()
      for (const other of LOCALES) {
        expect(await alternatePath(page, other)).toBe(HomePage.pathFor(other))
      }
    })
  }

  test('language switcher moves between EN and ES homepages', async ({
    page
  }) => {
    await new HomePage(page, 'en').goto()
    await new LanguageSwitcher(page, 'en').switchTo('es')
    await expect(page).toHaveURL(HomePage.pathFor('es'))
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')

    await new LanguageSwitcher(page, 'es').switchTo('en')
    await expect(page).toHaveURL(HomePage.pathFor('en'))
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })

  test('language switcher opens the translation of a content page', async ({
    page
  }) => {
    const link = firstSubmenuLink()
    await page.goto(link.item.href)
    const spanishPath = await alternatePath(page, 'es')

    await new LanguageSwitcher(page, 'en').switchTo('es')
    await expect(page).toHaveURL(spanishPath)
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    await expect(new ContentPage(page).mainHeading).toBeVisible()
  })
})
