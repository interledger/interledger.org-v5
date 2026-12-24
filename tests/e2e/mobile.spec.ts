import { test, expect, type Page } from '@playwright/test'
import { ContentPage } from '../pages/ContentPage'
import { HomePage } from '../pages/HomePage'
import { fetchBlogIndex } from '../utils/blogIndex'
import { horizontalOverflow, textOutsideGutter } from '../utils/layout'
import { firstSubmenuLink } from '../utils/siteData'
import { TEMPLATE_PAGES, type TemplatePage } from '../utils/urls'

/** Opens `path`, checks its status and heading, then checks the layout. */
async function expectPageFitsScreen(
  page: Page,
  { path, status }: TemplatePage
): Promise<void> {
  const response = await page.goto(path)
  expect(response?.status()).toBe(status)
  await expect(new ContentPage(page).mainHeading.first()).toBeVisible()
  expect(await horizontalOverflow(page)).toBe(0)
  expect(await textOutsideGutter(page)).toEqual([])
}

// Desktop projects ignore this file (`MOBILE_ONLY_SPECS` in playwright.config.ts).
test.describe('Mobile layout and navigation', () => {
  test('menu drawer opens and a submenu link navigates', async ({
    page,
    request
  }) => {
    const link = firstSubmenuLink()
    // The link can be a redirect source. Ask the server where it ends up.
    const destinationUrl = (await request.get(link.item.href)).url()
    const home = new HomePage(page)
    const destination = new ContentPage(page)
    await home.goto()

    const { menuToggle } = home.navigation
    await expect(menuToggle).toBeVisible()
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'false')

    await home.navigation.followSubmenuLink(link)
    await expect(page).toHaveURL(destinationUrl)
    await expect(destination.mainHeading).toBeVisible()
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'false')
  })

  for (const templatePage of TEMPLATE_PAGES) {
    test(`${templatePage.path} fits the screen and keeps text off the edges`, async ({
      page
    }) => {
      await expectPageFitsScreen(page, templatePage)
    })
  }

  test('a blog post fits the screen and keeps text off the edges', async ({
    page,
    request
  }) => {
    const posts = await fetchBlogIndex(request)
    expect(posts.length).toBeGreaterThan(0)

    await expectPageFitsScreen(page, { path: posts[0].postPath, status: 200 })
  })
})
