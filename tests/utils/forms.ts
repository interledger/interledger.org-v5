import type { Locator, Page } from '@playwright/test'

/** Token that the fake reCAPTCHA field holds. */
export const FAKE_RECAPTCHA_TOKEN = 'e2e-fake-recaptcha-token'

/** reCAPTCHA script and frame hosts. */
const RECAPTCHA_URL = /(google\.com|gstatic\.com|recaptcha\.net)\/recaptcha\//

/**
 * Stops the page from loading reCAPTCHA. Netlify adds the widget only on a
 * deploy, so locally this is a guard against a real request.
 */
export async function blockRecaptcha(page: Page): Promise<void> {
  await page.route(RECAPTCHA_URL, (route) => route.abort())
}

/**
 * Adds the field that a solved reCAPTCHA writes, so the form script sees a
 * token. The forms read `textarea[name="g-recaptcha-response"]`.
 */
export async function fakeRecaptchaToken(form: Locator): Promise<void> {
  await form.evaluate((formElement, token) => {
    const field = document.createElement('textarea')
    field.name = 'g-recaptcha-response'
    field.hidden = true
    field.value = token
    formElement.append(field)
  }, FAKE_RECAPTCHA_TOKEN)
}

/** A RegExp that matches `text` literally, anywhere in a string. */
export function containing(text: string): RegExp {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
}
