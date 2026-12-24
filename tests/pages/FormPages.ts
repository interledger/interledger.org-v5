import type { Locator, Page } from '@playwright/test'
import { type Locale, type UiKey, uiString } from '../utils/siteData'
import { localizedPath } from '../utils/urls'

/** Parts that the contact and subscribe forms share. */
abstract class FormPage {
  readonly page: Page
  readonly locale: Locale
  readonly form: Locator
  readonly email: Locator
  readonly submitButton: Locator
  readonly successStatus: Locator

  protected constructor(
    page: Page,
    locale: Locale,
    keys: { email: UiKey; submit: UiKey; success: UiKey }
  ) {
    this.page = page
    this.locale = locale
    this.form = page.getByRole('main').locator('form')
    this.email = this.form.getByLabel(this.text(keys.email))
    this.submitButton = this.form.getByRole('button', {
      name: this.text(keys.submit)
    })
    this.successStatus = page
      .getByRole('status')
      .filter({ hasText: this.text(keys.success) })
  }

  /** The UI string for `key` in this page's locale. */
  text(key: UiKey): string {
    return uiString(key, this.locale)
  }

  /** The visible alert that shows the UI string for `key`. */
  alert(key: UiKey): Locator {
    return this.page.getByRole('alert').filter({ hasText: this.text(key) })
  }
}

/** Page Object for `/contact/` (Netlify Forms). */
export class ContactFormPage extends FormPage {
  static readonly PATH = '/contact/'
  readonly message: Locator

  constructor(page: Page, locale: Locale = 'en') {
    super(page, locale, {
      email: 'contact.email',
      submit: 'contact.submit',
      success: 'contact.success_message'
    })
    this.message = this.form.getByLabel(this.text('contact.message'))
  }

  get path(): string {
    return localizedPath(ContactFormPage.PATH, this.locale)
  }

  async goto(): Promise<void> {
    await this.page.goto(this.path)
  }
}

/** Page Object for `/subscribe/`, a two-step form posting to HubSpot. */
export class SubscribeFormPage extends FormPage {
  static readonly PATH = '/subscribe/'
  static readonly API_PATH = '/api/subscribe-newsletter'
  readonly country: Locator
  readonly nextButton: Locator
  readonly consentProcessing: Locator

  constructor(page: Page, locale: Locale = 'en') {
    super(page, locale, {
      email: 'subscribe.email',
      submit: 'subscribe.submit',
      success: 'subscribe.success_message'
    })
    this.country = this.form.getByLabel(this.text('subscribe.country'))
    this.nextButton = this.form.getByRole('button', {
      name: this.text('subscribe.next')
    })
    this.consentProcessing = this.form.getByRole('checkbox', {
      name: this.text('subscribe.consent_processing_label')
    })
  }

  interest(key: UiKey): Locator {
    return this.form.getByRole('checkbox', { name: this.text(key) })
  }

  async goto(): Promise<void> {
    await this.page.goto(localizedPath(SubscribeFormPage.PATH, this.locale))
  }

  /** Fills step 1 with valid values and opens step 2. */
  async completeStepOne(email: string): Promise<void> {
    await this.email.fill(email)
    await this.country.fill('Kenya')
    await this.interest('subscribe.interest.grants').check()
    await this.nextButton.click()
  }
}
