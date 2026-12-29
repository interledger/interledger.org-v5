import { test, expect } from '@playwright/test'
import { NotFoundPage } from '../pages/NotFoundPage'
import { linkedUrls } from '../utils/pageUrls'

const IMAGE_CDN_PATH = '/.netlify/images'

test.describe('Netlify behavior on the deploy preview', () => {
  test('a missing page returns 404 and the custom page', async ({ page }) => {
    const notFound = new NotFoundPage(page)
    const response = await notFound.gotoNonexistent()
    expect(response?.status()).toBe(404)
    await expect(notFound.heading).toBeVisible()
  })

  test('images load through the Netlify Image CDN', async ({ request }) => {
    const imageUrls = (await linkedUrls(request, ['/'])).filter((url) =>
      url.startsWith(IMAGE_CDN_PATH)
    )
    expect(imageUrls.length, 'the homepage links no CDN image').toBeGreaterThan(
      0
    )

    const response = await request.get(imageUrls[0])
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toMatch(/^image\//)
  })
})
