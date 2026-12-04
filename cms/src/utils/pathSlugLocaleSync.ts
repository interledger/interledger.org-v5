/**
 * One pathSlug for every locale of a document (ADR-004, INTORG-1394).
 *
 * Spanish pages are served at /es/<english path slug>, so the slug has to be
 * the same in both languages. The field stays localized in the schemas (the
 * blog's is a `uid`, which Strapi's i18n always localizes), and this
 * document-service middleware keeps the locales equal instead:
 *
 * - A rename in any locale moves the other locales to the new slug.
 * - A new locale of an existing document starts on that document's slug.
 * - A save that leaves the slug alone pulls a translation that drifted back
 *   to the English slug; an English one pulls its translations along.
 *
 * Strapi's own copy of a non-localized field (`localized: false`) is not
 * used: it is a raw query after the save commits, so it skips every document
 * middleware, slug checks included, and the MDX lifecycles cannot tell which
 * document it changed, which leaves the old files of a Spanish rename behind.
 * Here every other locale is saved through the document service, so its own
 * checks and lifecycles run as for any save.
 */

import { AsyncLocalStorage } from 'node:async_hooks'
import { errors } from '@strapi/utils'
import { defaultLang, localeName } from './locales'
import { isSameSlug } from './relativeLinks'

/** Set while another locale's slug is saved to follow a rename. */
const localeSlugFollowUp = new AsyncLocalStorage<true>()

/**
 * True inside the save that moves another locale to a renamed slug. That save
 * sends `{ pathSlug }` alone, so a check of the whole entry (required blocks,
 * related articles) would read every other field as missing. It changes
 * nothing those checks judge; the slug checks still run.
 */
export function isLocaleSlugFollowUp(): boolean {
  return localeSlugFollowUp.getStore() === true
}

/** Run `save` as such a follow-up save. */
export function runAsLocaleSlugFollowUp<T>(save: () => Promise<T>): Promise<T> {
  return localeSlugFollowUp.run(true, save)
}

/** Set while a translation's rename is saved, before English follows it. */
const englishFollowUpPending = new AsyncLocalStorage<true>()

/**
 * True inside a translation's save that renames the slug, when the English
 * entry will be moved right after it. The English entry still holds the old
 * slug here, so an export would write files under a mix of old and new
 * values: the follow-up writes every locale instead.
 */
export function isEnglishFollowUpPending(): boolean {
  return englishFollowUpPending.getStore() === true
}

function runWithEnglishFollowUpPending<T>(save: () => Promise<T>): Promise<T> {
  return englishFollowUpPending.run(true, save)
}

/** One locale row of a document: its locale and stored slug. */
export interface LocaleSlug {
  locale: string
  pathSlug: string | null
}

/** A slug write to check or apply in one locale of a document. */
export interface LocaleSlugWrite {
  uid: string
  documentId: string
  locale: string
  /** The slug, plus any other field the checks need (`section`). */
  data: Record<string, unknown>
}

/** What the middleware needs from Strapi, injected so it can be tested. */
export interface PathSlugLocaleSyncDeps {
  /** Content types that have a pathSlug. */
  uids: readonly string[]
  /**
   * The scalar fields every locale shares (`localized: false`), such as
   * `section`. The follow-up save carries the ones this save sends: Strapi's
   * i18n copies a shared field from whichever locale it reads first, so a
   * follow-up without them would copy the old value back over this save's.
   */
  sharedFields: (uid: string) => readonly string[]
  /** Every locale row of the document. */
  readLocaleSlugs: (uid: string, documentId: string) => Promise<LocaleSlug[]>
  /** The slug checks a save in `locale` runs, e.g. "already in use". */
  validateInLocale: (
    write: LocaleSlugWrite
  ) => Promise<errors.ValidationError | undefined>
  /** Save the slug in one locale through the document service. */
  updateLocaleSlug: (write: LocaleSlugWrite) => Promise<unknown>
  /** Run the save and the other locales' saves as one database write. */
  transaction: <T>(run: () => Promise<T>) => Promise<T>
}

interface DocumentMiddlewareContext {
  uid: string
  action: string
  params: {
    documentId?: string
    locale?: string
    data?: Record<string, unknown>
  }
}

type DocumentMiddleware = (
  ctx: DocumentMiddlewareContext,
  next: () => Promise<unknown>
) => Promise<unknown>

/** What a save means for the slug of the document's other locales. */
interface SlugPlan {
  /** The slug this save stores, when the middleware sets it. */
  ownSlug?: string
  /** Other locales to move to `slug`. */
  others: string[]
  slug: string
}

function asSlug(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

function differs(stored: string | null, slug: string): boolean {
  return stored === null || !isSameSlug(stored, slug)
}

/**
 * Decide the slug of every locale for a save in `locale` that sends `sent`
 * (`undefined` when the save leaves the field out or blank). `undefined` when
 * there is nothing to do: one locale only, a save that doesn't set the slug,
 * or every locale already holds it.
 */
export function planLocaleSlugs(
  rows: readonly LocaleSlug[],
  locale: string,
  sent: string | undefined
): SlugPlan | undefined {
  const own = rows.find((row) => row.locale === locale)
  const others = rows.filter((row) => row.locale !== locale)
  if (others.length === 0) return undefined

  const english = others.find((row) => row.locale === defaultLang)
  const existing = asSlug(english?.pathSlug ?? others[0].pathSlug)

  // A new locale: the translation's first save. It takes the slug whatever
  // the editor typed, even nothing.
  if (!own) {
    if (!existing || (sent && !differs(sent, existing))) return undefined
    return { ownSlug: existing, others: [], slug: existing }
  }
  // Left out or blank: nothing moves, and a blank is `required`'s to report.
  if (!sent) return undefined

  const renamed = differs(own.pathSlug, sent)
  // A translation that drifted, saved without a rename: English wins.
  const englishSlug = asSlug(english?.pathSlug)
  if (!renamed && englishSlug && differs(sent, englishSlug)) {
    return { ownSlug: englishSlug, others: [], slug: englishSlug }
  }

  const behind = others
    .filter((row) => differs(row.pathSlug, sent))
    .map((row) => row.locale)
  if (behind.length === 0) return undefined
  return { others: behind, slug: sent }
}

function pickFields(
  data: Record<string, unknown>,
  fields: readonly string[]
): Record<string, unknown> {
  return Object.fromEntries(
    fields.filter((field) => field in data).map((field) => [field, data[field]])
  )
}

/**
 * The error a check gave for another locale, saying which one. Field errors
 * stay on `pathSlug`, so the admin highlights the field the editor typed in.
 */
function otherLocaleError(
  locale: string,
  error: errors.ValidationError
): errors.ValidationError {
  const message = `${error.message} The ${localeName(locale)} version shares this path slug, so it can't be used there either.`
  return new errors.ValidationError(message, {
    errors: [{ path: ['pathSlug'], message, name: 'ValidationError' }]
  })
}

/**
 * The middleware. Register it after the link normalization, so it compares
 * canonical slugs, and before the pathSlug checks, so they judge the slug it
 * sets. The other locales move only once this save has passed every check
 * and been written: they are saved after `next()` returns.
 *
 * Only `update`: a `create` is always a new document, and Strapi adds a
 * locale to an existing one through `update`.
 */
export function createPathSlugLocaleSync(
  deps: PathSlugLocaleSyncDeps
): DocumentMiddleware {
  return async (ctx, next) => {
    if (ctx.action !== 'update' || !deps.uids.includes(ctx.uid)) return next()
    const { documentId, data } = ctx.params
    if (!documentId || !data) return next()

    const locale = ctx.params.locale ?? defaultLang
    const rows = await deps.readLocaleSlugs(ctx.uid, documentId)
    const plan = planLocaleSlugs(rows, locale, asSlug(data.pathSlug))
    if (!plan) return next()
    if (plan.ownSlug) data.pathSlug = plan.ownSlug
    if (plan.others.length === 0) return next()

    const followUpData = {
      ...pickFields(data, deps.sharedFields(ctx.uid)),
      pathSlug: plan.slug
    }
    const writes = plan.others.map((other) => ({
      uid: ctx.uid,
      documentId,
      locale: other,
      data: followUpData
    }))
    // Check every other locale with exactly what will be written there,
    // before anything is: a slug free in Spanish can be taken in English, and
    // a refusal after this save's export would roll the database back but
    // leave its files moved.
    for (const write of writes) {
      const refused = await deps.validateInLocale(write)
      if (refused) throw otherLocaleError(write.locale, refused)
    }

    const englishFollows = plan.others.includes(defaultLang)
    return deps.transaction(async () => {
      const saved = await (englishFollows
        ? runWithEnglishFollowUpPending(next)
        : next())
      for (const write of writes) {
        await runAsLocaleSlugFollowUp(() => deps.updateLocaleSlug(write))
      }
      return saved
    })
  }
}
