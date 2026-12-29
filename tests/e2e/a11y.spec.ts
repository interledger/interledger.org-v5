import AxeBuilder from '@axe-core/playwright'
import { test, expect, type Page } from '@playwright/test'
import { ContentPage } from '../pages/ContentPage'
import { fetchBlogIndex } from '../utils/blogIndex'
import { TEMPLATE_PAGES, type TemplatePage } from '../utils/urls'

/** The WCAG levels the site must meet: 2.0, 2.1 and 2.2, A and AA. */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** Impacts that fail the test. Minor and moderate findings do not. */
const BLOCKING_IMPACTS = new Set(['serious', 'critical'])

/** One line per blocking rule: its id, impact and the elements it found. */
async function blockingViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  return results.violations
    .filter(({ impact }) => impact && BLOCKING_IMPACTS.has(impact))
    .map(
      ({ id, impact, nodes }) =>
        `${id} (${impact}): ${nodes.map(({ target }) => target.join(' ')).join(', ')}`
    )
}

/** Opens `path`, checks its status and heading, then runs axe on it. */
async function expectNoBlockingViolations(
  page: Page,
  { path, status }: TemplatePage
): Promise<void> {
  const response = await page.goto(path)
  expect(response?.status()).toBe(status)
  await expect(new ContentPage(page).mainHeading.first()).toBeVisible()
  expect(await blockingViolations(page)).toEqual([])
}

test.describe('Accessibility (axe, WCAG A and AA)', () => {
  for (const templatePage of TEMPLATE_PAGES) {
    test(`${templatePage.path} has no serious or critical violations`, async ({
      page
    }) => {
      await expectNoBlockingViolations(page, templatePage)
    })
  }

  test('a blog post has no serious or critical violations', async ({
    page,
    request
  }) => {
    const posts = await fetchBlogIndex(request)
    expect(posts.length).toBeGreaterThan(0)

    await expectNoBlockingViolations(page, {
      path: posts[0].postPath,
      status: 200
    })
  })
})
