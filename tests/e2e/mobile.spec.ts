import { test, expect, type Page } from '@playwright/test'
import { ContentPage } from '../pages/ContentPage'
import { HomePage } from '../pages/HomePage'
import { horizontalOverflow, textOutsideGutter } from '../utils/layout'
import { firstFoundationSubmenuLink } from '../utils/siteData'
import { NONEXISTENT_PATH } from '../utils/urls'

interface LayoutCase {
  path: string
  status: number
}

/**
 * One page per main template. Paths are routes from code, not content.
 * The status check makes sure a layout test measures the template it names,
 * not the 404 page.
 */
const LAYOUT_CASES: LayoutCase[] = [
  { path: '/', status: 200 },
  { path: '/about-us/', status: 200 },
  { path: '/blog/', status: 200 },
  { path: '/grant/grantee-directory/', status: 200 },
  { path: '/contact/', status: 200 },
  { path: '/summit/', status: 200 },
  { path: '/hackathon/overview/', status: 200 },
  { path: '/es/', status: 200 },
  { path: NONEXISTENT_PATH, status: 404 }
]

/** Opens `path`, checks its status and heading, then checks the layout. */
async function expectPageFitsScreen(
  page: Page,
  { path, status }: LayoutCase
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
    const link = firstFoundationSubmenuLink()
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

  for (const layoutCase of LAYOUT_CASES) {
    test(`${layoutCase.path} fits the screen and keeps text off the edges`, async ({
      page
    }) => {
      await expectPageFitsScreen(page, layoutCase)
    })
  }

  test('a blog post fits the screen and keeps text off the edges', async ({
    page,
    request
  }) => {
    const index = await request.get('/blog-search-index.json')
    const posts: { postPath: string }[] = await index.json()
    expect(posts.length).toBeGreaterThan(0)

    await expectPageFitsScreen(page, { path: posts[0].postPath, status: 200 })
  })
})
