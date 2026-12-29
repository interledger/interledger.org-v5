import { test, expect, type Page, type Route } from '@playwright/test'
import { ContactFormPage, SubscribeFormPage } from '../pages/FormPages'
import {
  FAKE_RECAPTCHA_TOKEN,
  blockRecaptcha,
  containing,
  fakeRecaptchaToken
} from '../utils/forms'
import type { Locale } from '../utils/siteData'

const LOCALES: Locale[] = ['en', 'es']
const VALID_EMAIL = 'e2e@example.com'
const HTTP_OK = 200
const HTTP_SERVER_ERROR = 500

// No test sends a real submission. Each one intercepts the form request, and
// reCAPTCHA is blocked and replaced by a fake token.
test.beforeEach(async ({ page }) => {
  await blockRecaptcha(page)
})

/**
 * Answers the contact form POST with `status` and returns its body. Netlify
 * Forms takes the POST at the form's action. The GET that follows a success
 * goes to the server.
 */
async function interceptContactPost(
  page: Page,
  path: string,
  status: number
): Promise<() => URLSearchParams | undefined> {
  let body: URLSearchParams | undefined
  await page.route(
    (url) => url.pathname === path,
    async (route: Route) => {
      if (route.request().method() !== 'POST') return route.continue()
      body = new URLSearchParams(route.request().postData() ?? '')
      await route.fulfill({ status })
    }
  )
  return () => body
}

for (const locale of LOCALES) {
  test.describe(`Contact form (${locale})`, () => {
    test('an empty submit shows the required-field errors', async ({
      page
    }) => {
      const contact = new ContactFormPage(page, locale)
      await contact.goto()
      await contact.submitButton.click()

      const emailError = contact.text('contact.error.email_required')
      await expect(contact.alert('contact.error.email_required')).toBeVisible()
      await expect(contact.email).toHaveAttribute('aria-invalid', 'true')
      await expect(contact.email).toHaveAccessibleDescription(
        containing(emailError)
      )
      await expect(contact.email).toBeFocused()

      await expect(
        contact.alert('contact.error.message_required')
      ).toBeVisible()
      await expect(contact.message).toHaveAttribute('aria-invalid', 'true')
      await expect(contact.message).toHaveAccessibleDescription(
        containing(contact.text('contact.error.message_required'))
      )
    })

    test('an invalid email shows the format error', async ({ page }) => {
      const contact = new ContactFormPage(page, locale)
      await contact.goto()
      await contact.email.fill('not-an-email')
      await contact.message.fill('Hello')
      await contact.submitButton.click()

      await expect(contact.alert('contact.error.email_invalid')).toBeVisible()
      await expect(contact.email).toHaveAttribute('aria-invalid', 'true')
      await expect(contact.message).toHaveAttribute('aria-invalid', 'false')
    })

    test('a submit without reCAPTCHA shows the captcha error', async ({
      page
    }) => {
      const contact = new ContactFormPage(page, locale)
      const postBody = await interceptContactPost(page, contact.path, HTTP_OK)
      await contact.goto()
      await contact.email.fill(VALID_EMAIL)
      await contact.message.fill('Hello')
      await contact.submitButton.click()

      await expect(contact.alert('contact.error.captcha')).toBeFocused()
      expect(postBody()).toBeUndefined()
    })

    test('a valid submit shows the success message', async ({ page }) => {
      const contact = new ContactFormPage(page, locale)
      const postBody = await interceptContactPost(page, contact.path, HTTP_OK)
      await contact.goto()
      await contact.email.fill(VALID_EMAIL)
      await contact.message.fill('Hello')
      await fakeRecaptchaToken(contact.form)
      await contact.submitButton.click()

      await expect(contact.successStatus).toBeFocused()
      await expect(contact.form).toBeHidden()
      expect(postBody()?.get('form-name')).toBe('contact')
      expect(postBody()?.get('email')).toBe(VALID_EMAIL)
    })

    test('a failed submit shows the error message', async ({ page }) => {
      const contact = new ContactFormPage(page, locale)
      await interceptContactPost(page, contact.path, HTTP_SERVER_ERROR)
      await contact.goto()
      await contact.email.fill(VALID_EMAIL)
      await contact.message.fill('Hello')
      await fakeRecaptchaToken(contact.form)
      await contact.submitButton.click()

      await expect(contact.alert('contact.error.submit')).toBeFocused()
      await expect(contact.submitButton).toBeEnabled()
      await expect(contact.successStatus).toBeHidden()
    })
  })

  test.describe(`Subscribe form (${locale})`, () => {
    /** Answers the subscribe API with `status` and returns its JSON body. */
    async function interceptSubscribeApi(
      page: Page,
      status: number
    ): Promise<() => unknown> {
      let payload: unknown
      await page.route(`**${SubscribeFormPage.API_PATH}`, async (route) => {
        payload = route.request().postDataJSON()
        await route.fulfill({ status, json: {} })
      })
      return () => payload
    }

    test('an empty email shows the required-field error', async ({ page }) => {
      const subscribe = new SubscribeFormPage(page, locale)
      await subscribe.goto()
      await subscribe.nextButton.click()

      await expect(
        subscribe.alert('subscribe.error.email_required')
      ).toBeVisible()
      await expect(subscribe.email).toHaveAttribute('aria-invalid', 'true')
      await expect(subscribe.email).toHaveAccessibleDescription(
        containing(subscribe.text('subscribe.error.email_required'))
      )
      await expect(subscribe.email).toBeFocused()
    })

    test('no chosen interest shows the interest error', async ({ page }) => {
      const subscribe = new SubscribeFormPage(page, locale)
      await subscribe.goto()
      await subscribe.email.fill(VALID_EMAIL)
      await subscribe.country.fill('Kenya')
      await subscribe.nextButton.click()

      await expect(subscribe.alert('subscribe.error.interest')).toBeFocused()
      await expect(subscribe.consentProcessing).toBeHidden()
    })

    test('a submit without reCAPTCHA shows the captcha error', async ({
      page
    }) => {
      const subscribe = new SubscribeFormPage(page, locale)
      const payload = await interceptSubscribeApi(page, HTTP_OK)
      await subscribe.goto()
      await subscribe.completeStepOne(VALID_EMAIL)
      await subscribe.consentProcessing.check()
      await subscribe.submitButton.click()

      await expect(subscribe.alert('subscribe.error.captcha')).toBeFocused()
      expect(payload()).toBeUndefined()
    })

    test('a valid submit shows the success message', async ({ page }) => {
      const subscribe = new SubscribeFormPage(page, locale)
      const payload = await interceptSubscribeApi(page, HTTP_OK)
      await subscribe.goto()
      await subscribe.completeStepOne(VALID_EMAIL)
      await subscribe.consentProcessing.check()
      await fakeRecaptchaToken(subscribe.form)
      await subscribe.submitButton.click()

      await expect(subscribe.successStatus).toBeFocused()
      await expect(subscribe.form).toBeHidden()
      expect(payload()).toMatchObject({
        recaptchaToken: FAKE_RECAPTCHA_TOKEN,
        fields: expect.arrayContaining([{ name: 'email', value: VALID_EMAIL }]),
        legalConsentOptions: { consent: { consentToProcess: true } }
      })
    })

    test('a failed submit shows the error message', async ({ page }) => {
      const subscribe = new SubscribeFormPage(page, locale)
      await interceptSubscribeApi(page, HTTP_SERVER_ERROR)
      await subscribe.goto()
      await subscribe.completeStepOne(VALID_EMAIL)
      await subscribe.consentProcessing.check()
      await fakeRecaptchaToken(subscribe.form)
      await subscribe.submitButton.click()

      await expect(subscribe.alert('subscribe.error.submit')).toBeFocused()
      await expect(subscribe.submitButton).toBeEnabled()
      await expect(subscribe.successStatus).toBeHidden()
    })
  })
}
