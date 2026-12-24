import { test, expect } from '@playwright/test'
import { ContentPage } from '../pages/ContentPage'
import { HomePage } from '../pages/HomePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import {
  FOUNDATION_HOME_TITLE,
  firstFoundationSubmenuLink,
  uiString
} from '../utils/siteData'
import { NONEXISTENT_PATH } from '../utils/urls'

test.describe('Interledger Foundation Baseline E2E Tests', () => {
  test('homepage loads successfully', async ({ page }) => {
    const home = new HomePage(page)
    const response = await home.goto()
    expect(response?.status()).toBe(200)
    await expect(page).toHaveURL('/')
    // Exact title. A regex would also match "Interledger Foundation | Page not found".
    await expect(page).toHaveTitle(FOUNDATION_HOME_TITLE)
    await expect(home.mainHeading).toHaveCount(1)
    await expect(home.mainHeading).toBeVisible()
  })

  test('visitor can open a page from the main menu', async ({
    page,
    request
  }) => {
    const link = firstFoundationSubmenuLink()
    // An editor can point a menu link at a redirect source. The server applies
    // the real redirect rules, so ask it where the link ends up.
    const destinationUrl = (await request.get(link.item.href)).url()
    const home = new HomePage(page)
    const destination = new ContentPage(page)
    await home.goto()
    await home.navigation.followSubmenuLink(link)
    await expect(page).toHaveURL(destinationUrl)
    await expect(page).not.toHaveTitle(
      new RegExp(uiString('not_found.meta_title'))
    )
    await expect(destination.mainHeading).toBeVisible()
  })

  test('nonexistent URL displays custom 404 page', async ({ page }) => {
    const notFound = new NotFoundPage(page)
    const response = await notFound.gotoNonexistent()
    expect(response?.status()).toBe(404)
    await expect(page).toHaveURL(new RegExp(`${NONEXISTENT_PATH}$`))
    await expect(notFound.heading).toBeVisible()
    await expect(notFound.returnHomeLink).toBeVisible()
  })
})
