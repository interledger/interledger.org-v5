import { test, expect } from '@playwright/test'
import { ContentPage } from '../pages/ContentPage'
import { MainNavigation } from '../pages/MainNavigation'
import {
  FOUNDATION_NAVIGATION,
  SUMMIT_NAVIGATION,
  firstSubmenuLink,
  renderedSubmenuItems,
  submenuGroups,
  uiString,
  type Locale
} from '../utils/siteData'
import type { NavigationData } from '../../src/types/navigation'

interface SiteMenu {
  name: string
  path: string
  locale: Locale
  landmarkName: string
  navigation: NavigationData
}

const SITE_MENUS: SiteMenu[] = [
  {
    name: 'foundation EN',
    path: '/',
    locale: 'en',
    landmarkName: uiString('nav.main', 'en'),
    navigation: FOUNDATION_NAVIGATION.en
  },
  {
    name: 'foundation ES',
    path: '/es/',
    locale: 'es',
    landmarkName: uiString('nav.main', 'es'),
    navigation: FOUNDATION_NAVIGATION.es
  },
  {
    name: 'summit',
    path: '/summit/',
    locale: 'en',
    landmarkName: uiString('nav.summit', 'en'),
    navigation: SUMMIT_NAVIGATION
  }
]

test.describe('Header navigation', () => {
  for (const site of SITE_MENUS) {
    test(`${site.name} menu shows every link from its config`, async ({
      page
    }) => {
      await page.goto(site.path)
      const nav = new MainNavigation(page, {
        locale: site.locale,
        landmarkName: site.landmarkName
      })

      for (const group of submenuGroups(site.navigation)) {
        const panel = await nav.openSubmenu(group.label)
        for (const item of renderedSubmenuItems(group)) {
          if (!item.href) continue
          // Match on href and label: one panel can hold two links with the
          // same label, such as a page and an external site.
          const link = panel
            .locator(`a[href="${item.href}"]`)
            .filter({ hasText: item.label })
          await expect(link).toHaveCount(1)
          if (item.openInNewTab) {
            await expect(link).toHaveAttribute('target', '_blank')
          }
        }
      }
    })
  }

  test('summit menu link opens its page', async ({ page, request }) => {
    const link = firstSubmenuLink(SUMMIT_NAVIGATION)
    const destinationUrl = (await request.get(link.item.href)).url()
    await page.goto('/summit/')
    await new MainNavigation(page, {
      landmarkName: uiString('nav.summit')
    }).followSubmenuLink(link)
    await expect(page).toHaveURL(destinationUrl)
    await expect(new ContentPage(page).mainHeading).toBeVisible()
  })
})
