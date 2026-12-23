import { test, expect } from '@playwright/test'
import { ContentPage } from '../pages/ContentPage'
import { HomePage } from '../pages/HomePage'
import { horizontalOverflow, textOutsideGutter } from '../utils/layout'
import { firstFoundationSubmenuLink } from '../utils/siteData'
import { NONEXISTENT_PATH } from '../utils/urls'

/** One page per main template. Paths are routes from code, not content. */
const LAYOUT_PATHS = [
  '/',
  '/about-us/',
  '/blog/',
  '/grant/grantee-directory/',
  '/contact/',
  '/summit/',
  '/hackathon/overview/',
  '/es/',
  NONEXISTENT_PATH
]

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

  for (const path of LAYOUT_PATHS) {
    test(`${path} fits the screen and keeps text off the edges`, async ({
      page
    }) => {
      await page.goto(path)
      expect(await horizontalOverflow(page)).toBe(0)
      expect(await textOutsideGutter(page)).toEqual([])
    })
  }

  test('a blog post fits the screen and keeps text off the edges', async ({
    page,
    request
  }) => {
    const index = await request.get('/blog-search-index.json')
    const posts: { postPath: string }[] = await index.json()
    expect(posts.length).toBeGreaterThan(0)

    await page.goto(posts[0].postPath)
    expect(await horizontalOverflow(page)).toBe(0)
    expect(await textOutsideGutter(page)).toEqual([])
  })
})
