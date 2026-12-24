/**
 * Content validation for Strapi lifecycle hooks.
 *
 * Runs in beforeCreate/beforeUpdate to reject invalid content
 * before it reaches the database.
 */

import { errors } from '@strapi/utils'
import type { NavigationData } from './navigationLifecycle'
import type { PageData } from './pageLifecycle'
import {
  CARD_GRID_VARIANTS,
  formatCardGridVariantList,
  getAllowedCardGridVariants,
  isCardGridVariantAllowed
} from './cardGrid'
import { hasConflictingCtaFlags } from './ctaButtons'
import { isCtaStripColor } from './ctaStrip'
import { hasMediaValue, type MediaValue } from './mdx'
import { relatedArticleSlugError } from './relatedArticleSlug'
import {
  PATH_SLUG_REQUIRED_MESSAGE,
  pathSlugFormatError,
  type PathSlugRules
} from './relativeLinks'

export interface FieldError {
  path: Array<string | number>
  message: string
}

/**
 * Thrown by block serializers when one or more fields fail validation.
 * Lets `toValidationError` surface every failure in one `details.errors`
 * array instead of one error per save attempt.
 */
export class SerializerFieldError extends Error {
  fieldErrors: FieldError[]

  constructor(fieldErrors: FieldError[]) {
    super(fieldErrors[0]?.message ?? 'Serializer validation failed')
    this.name = 'SerializerFieldError'
    this.fieldErrors = fieldErrors
  }
}

/**
 * Wrap a caught error as a Strapi `ValidationError`, preserving its message
 * and, for a `SerializerFieldError`, every failing field's path — so the
 * admin UI can highlight all of them.
 */
export function toValidationError(error: unknown): errors.ValidationError {
  if (error instanceof errors.ValidationError) return error
  if (error instanceof SerializerFieldError) {
    return new errors.ValidationError(error.message, {
      errors: error.fieldErrors.map(({ path, message }) => ({
        path: path.map(String),
        message,
        name: 'ValidationError'
      }))
    })
  }
  return new errors.ValidationError(
    error instanceof Error ? error.message : String(error)
  )
}

/**
 * Combine every field-level failure found by a single validator into one
 * `ValidationError`, shaped like Strapi's own Yup validation errors
 * (`details.errors: [{ path, message }]`). The admin's
 * `_unstableFormatValidationErrors` iterates that array and highlights every
 * offending field — so collecting all failures here (rather than stopping at
 * the first) lets an editor fix everything in one pass instead of one save
 * attempt per mistake.
 *
 * Returns `undefined` when `fieldErrors` is empty (nothing to report).
 */
function combineFieldErrors(
  fieldErrors: FieldError[]
): errors.ValidationError | undefined {
  if (fieldErrors.length === 0) return undefined
  return new errors.ValidationError(fieldErrors[0]!.message, {
    errors: fieldErrors.map(({ path, message }) => ({
      path: path.map(String),
      message,
      name: 'ValidationError'
    }))
  })
}

/**
 * Merge the `details.errors` of multiple validators (e.g. one content type's
 * primaryCta check and its FAQ section check) into a single `ValidationError`,
 * so a save reports every failing field across every validator in one
 * response instead of only the first validator that found something.
 */
export function mergeValidationErrors(
  ...validationErrors: Array<errors.ValidationError | undefined>
): errors.ValidationError | undefined {
  const present = validationErrors.filter(
    (err): err is errors.ValidationError => err != null
  )
  if (present.length === 0) return undefined
  if (present.length === 1) return present[0]
  const allFieldErrors = present.flatMap(
    (err) => (err.details as { errors?: unknown[] } | undefined)?.errors ?? []
  )
  return new errors.ValidationError(present[0]!.message, {
    errors: allFieldErrors
  })
}

/**
 * Reject a pathSlug that is not lowercase kebab segments (INTORG-574). The
 * save hook has already corrected spaces, underscores and capitals, so what
 * reaches here has characters only the editor can decide about.
 */
export function validatePathSlugFormat(
  data: Record<string, unknown>,
  rules: PathSlugRules = {}
): errors.ValidationError | undefined {
  const { pathSlug } = data
  if (typeof pathSlug !== 'string') return undefined
  const message = pathSlugFormatError(pathSlug, rules)
  return message
    ? combineFieldErrors([{ path: ['pathSlug'], message }])
    : undefined
}

export interface PathSlugSaveRules extends PathSlugRules {
  /** A create, which must bring a pathSlug. An update may leave it out. */
  isNew: boolean
}

/**
 * {@link validatePathSlugFormat}, plus the `required` rule: a create needs a
 * pathSlug, and an update that sends one can't blank it. This is the rule
 * for the blog, whose uid field can't carry Strapi's `required` (the admin
 * would pre-fill it with `/foundation-blog-post/` before there is a title).
 * It also catches `''`, which Strapi's `required` lets through. Without a
 * slug the save's MDX export has no filename and fails with a 500.
 */
export function validatePathSlugOnSave(
  data: Record<string, unknown>,
  { isNew, ...rules }: PathSlugSaveRules
): errors.ValidationError | undefined {
  const { pathSlug } = data
  const sent = pathSlug !== undefined
  const blank = typeof pathSlug !== 'string' || !pathSlug.trim()
  if ((isNew || sent) && blank) {
    return combineFieldErrors([
      { path: ['pathSlug'], message: PATH_SLUG_REQUIRED_MESSAGE }
    ])
  }
  return validatePathSlugFormat(data, rules)
}

/**
 * Strip backtick-delimited code so JSX/HTML tags written as literal code aren't
 * mistaken for bare JSX. Covers inline spans (`…`, ``…``) and fenced
 * (```…```) blocks alike — a fenced block is just a 3-backtick span, so this
 * single pass over balanced backtick runs handles both. The developers blog
 * routinely shows tags like `<wallet-address />` inline, so the merged blog
 * must accept the same (INTORG-793).
 */
function stripInlineCode(text: string): string {
  return text.replace(/(`+)[\s\S]*?\1/g, '')
}

export interface FaqCtaFields {
  ctaText?: unknown
  ctaLink?: unknown
  ctaExternal?: unknown
  ctaDocument?: unknown
}

/**
 * The button rules both FAQs share: the grant page's FAQ section and the
 * custom-page FAQ block (INTORG-1477). The button is optional, but half of
 * one is not: a label with no link is dead and a link with no label is
 * unreadable, so flag the gap rather than silently dropping the button at
 * render time (same rule as ctaStrip's secondary button in validateCtaStrip).
 * `label` starts each message; `path` leads to the fields.
 */
export function validateFaqCtaFields(
  fields: FaqCtaFields,
  { label, path }: { label: string; path: Array<string | number> }
): FieldError[] {
  const hasText = isNonEmptyString(fields.ctaText)
  const hasLink = isNonEmptyString(fields.ctaLink)
  const fieldErrors: FieldError[] = []
  if (hasText && !hasLink)
    fieldErrors.push({
      message: `${label}: Button Link is required when Button Text is set`,
      path: [...path, 'ctaLink']
    })
  if (hasLink && !hasText)
    fieldErrors.push({
      message: `${label}: Button Text is required when Button Link is set`,
      path: [...path, 'ctaText']
    })
  if (
    hasConflictingCtaFlags({
      external: Boolean(fields.ctaExternal),
      document: Boolean(fields.ctaDocument)
    })
  )
    fieldErrors.push({
      message: `${label}: Pick either External Link or Document Download, not both`,
      path: [...path, 'ctaDocument']
    })
  return fieldErrors
}

/**
 * Validate the optional faqSection component on a grant page.
 *
 * When `faqSection` is absent the section is simply not rendered — that is valid.
 * When it is present, `title` and `description` are required and `items` must
 * have at least 2 entries; `subtitle` is optional; `ctaText`/`ctaLink` are
 * optional but all-or-nothing (like ctaStrip's secondary button).
 *
 * Returns a `ValidationError` combining every failing field, `undefined` on success.
 */
export function validateGrantPageFaqSection(
  body: unknown
): errors.ValidationError | undefined {
  const faq = (body as Record<string, unknown>)?.faqSection
  if (!faq || typeof faq !== 'object') return undefined

  const {
    title,
    description,
    ctaText,
    ctaLink,
    ctaExternal,
    ctaDocument,
    items
  } = faq as Record<string, unknown>
  const fieldErrors: FieldError[] = []

  if (!title || typeof title !== 'string' || (title as string).trim() === '') {
    fieldErrors.push({
      message: 'FAQ Section: Title is required',
      path: ['faqSection', 'title']
    })
  }
  if (
    !description ||
    typeof description !== 'string' ||
    (description as string).trim() === ''
  ) {
    fieldErrors.push({
      message: 'FAQ Section: Description is required',
      path: ['faqSection', 'description']
    })
  }

  fieldErrors.push(
    ...validateFaqCtaFields(
      { ctaText, ctaLink, ctaExternal, ctaDocument },
      { label: 'FAQ Section', path: ['faqSection'] }
    )
  )

  if (!Array.isArray(items) || items.length < 2) {
    fieldErrors.push({
      message: 'FAQ Section: At least 2 FAQ items are required',
      path: ['faqSection', 'items']
    })
  }
  for (const [i, item] of (Array.isArray(items) ? items : []).entries()) {
    const { question, answer } = item as Record<string, unknown>
    if (
      !question ||
      typeof question !== 'string' ||
      (question as string).trim() === ''
    ) {
      fieldErrors.push({
        message: `FAQ Section: Item ${i + 1} is missing a question`,
        path: ['faqSection', 'items', i, 'question']
      })
    }
    if (
      !answer ||
      typeof answer !== 'string' ||
      (answer as string).trim() === ''
    ) {
      fieldErrors.push({
        message: `FAQ Section: Item ${i + 1} is missing an answer`,
        path: ['faqSection', 'items', i, 'answer']
      })
    }
  }
  return combineFieldErrors(fieldErrors)
}

/**
 * Validate the required `faqSections` repeatable component on the faq
 * content type.
 *
 * Unlike `validateGrantPageFaqSection` above, `faqSections` is always
 * required — an absent or empty list is itself an error, not a valid
 * "not rendered" state. Every section requires a non-empty `heading` and at
 * least one item; every item requires a non-empty `question` and `answer`.
 *
 * Returns a `ValidationError` combining every failing field, `undefined` on success.
 */
export function validateFaqSections(
  body: unknown
): errors.ValidationError | undefined {
  const sections = (body as Record<string, unknown>)?.faqSections
  const fieldErrors: FieldError[] = []

  if (!Array.isArray(sections) || sections.length === 0) {
    fieldErrors.push({
      message: 'FAQ Sections: At least 1 section is required',
      path: ['faqSections']
    })
    return combineFieldErrors(fieldErrors)
  }

  for (const [sectionIndex, section] of sections.entries()) {
    const { heading, items } = (section ?? {}) as Record<string, unknown>

    if (!heading || typeof heading !== 'string' || heading.trim() === '') {
      fieldErrors.push({
        message: `FAQ Sections: Section ${sectionIndex + 1} is missing a heading`,
        path: ['faqSections', sectionIndex, 'heading']
      })
    }

    if (!Array.isArray(items) || items.length === 0) {
      fieldErrors.push({
        message: `FAQ Sections: Section ${sectionIndex + 1} requires at least 1 question`,
        path: ['faqSections', sectionIndex, 'items']
      })
      continue
    }

    for (const [itemIndex, item] of items.entries()) {
      const { question, answer } = (item ?? {}) as Record<string, unknown>
      if (!question || typeof question !== 'string' || question.trim() === '') {
        fieldErrors.push({
          message: `FAQ Sections: Section ${sectionIndex + 1}, item ${itemIndex + 1} is missing a question`,
          path: ['faqSections', sectionIndex, 'items', itemIndex, 'question']
        })
      }
      if (!answer || typeof answer !== 'string' || answer.trim() === '') {
        fieldErrors.push({
          message: `FAQ Sections: Section ${sectionIndex + 1}, item ${itemIndex + 1} is missing an answer`,
          path: ['faqSections', sectionIndex, 'items', itemIndex, 'answer']
        })
      }
    }
  }

  return combineFieldErrors(fieldErrors)
}

/**
 * Validate an optional `shared.cta-link`-shaped component (or the
 * `shared.primary-cta-link` variant, which is the same shape minus `style`):
 * when absent it simply isn't rendered — that is valid. When present, both
 * `text` and `link` are required; Strapi's partial update validator skips
 * required-field checks on PUT, so this fills the gap.
 */
function validateCtaLinkField(
  body: unknown,
  fieldName: string,
  label: string
): errors.ValidationError | undefined {
  const cta = (body as Record<string, unknown>)?.[fieldName]
  if (!cta || typeof cta !== 'object') return undefined

  const { text, link, external, document } = cta as Record<string, unknown>
  const fieldErrors: FieldError[] = []
  if (!text || typeof text !== 'string' || text.trim() === '') {
    fieldErrors.push({
      message: `${label}: Text is required`,
      path: [fieldName, 'text']
    })
  }
  if (!link || typeof link !== 'string' || link.trim() === '') {
    fieldErrors.push({
      message: `${label}: Link is required`,
      path: [fieldName, 'link']
    })
  }
  if (
    hasConflictingCtaFlags({
      external: Boolean(external),
      document: Boolean(document)
    })
  ) {
    fieldErrors.push({
      message: `${label}: Pick either External Link or Document Download, not both`,
      path: [fieldName, 'document']
    })
  }
  return combineFieldErrors(fieldErrors)
}

/**
 * Validate the optional primaryCta component on a grant page.
 * See {@link validateCtaLinkField}.
 */
export function validateGrantPagePrimaryCta(
  body: unknown
): errors.ValidationError | undefined {
  return validateCtaLinkField(body, 'primaryCta', 'Primary Call to Action')
}

/**
 * Validate the optional cta component on a profile page.
 * See {@link validateCtaLinkField}.
 */
export function validateProfileCta(
  body: unknown
): errors.ValidationError | undefined {
  return validateCtaLinkField(body, 'cta', 'Call to Action')
}

/**
 * Validate the required ctaStrip component on grant-page and
 * grant-overview-page (`blocks.cta-strip`).
 *
 * Unlike primaryCta/faqSection above, ctaStrip itself is `required: true` on
 * both content types, so an absent ctaStrip is an error, not a valid
 * "not rendered" state.
 *
 * Returns a `ValidationError` combining every failing field, `undefined` on success.
 */
export function validateCtaStrip(
  body: unknown
): errors.ValidationError | undefined {
  const ctaStrip = (body as Record<string, unknown>)?.ctaStrip
  if (!ctaStrip || typeof ctaStrip !== 'object') {
    return combineFieldErrors([
      { message: 'CTA Strip is required', path: ['ctaStrip'] }
    ])
  }

  const {
    primaryButtonText,
    primaryButtonLink,
    primaryButtonExternal,
    primaryButtonDocument,
    secondaryButtonText,
    secondaryButtonLink,
    secondaryButtonExternal,
    secondaryButtonDocument,
    color
  } = ctaStrip as Record<string, unknown>
  const fieldErrors: FieldError[] = []

  if (
    !primaryButtonText ||
    typeof primaryButtonText !== 'string' ||
    primaryButtonText.trim() === ''
  ) {
    fieldErrors.push({
      message: 'CTA Strip: Primary Button Text is required',
      path: ['ctaStrip', 'primaryButtonText']
    })
  }
  if (
    !primaryButtonLink ||
    typeof primaryButtonLink !== 'string' ||
    primaryButtonLink.trim() === ''
  ) {
    fieldErrors.push({
      message: 'CTA Strip: Primary Button Link is required',
      path: ['ctaStrip', 'primaryButtonLink']
    })
  }

  // Absent means purple, the schema default. A value outside the enum is a
  // bad write, not a silent fallback.
  if (color != null && color !== '' && !isCtaStripColor(color)) {
    fieldErrors.push({
      message: 'CTA Strip: Color must be purple or green',
      path: ['ctaStrip', 'color']
    })
  }

  // The secondary CTA is optional, but half of one is not: a label with no
  // href is dead and an href with no label is unreadable, so flag the gap
  // rather than silently dropping the button at render time.
  const isFilled = (value: unknown) =>
    typeof value === 'string' && value.trim() !== ''
  if (isFilled(secondaryButtonText) && !isFilled(secondaryButtonLink)) {
    fieldErrors.push({
      message:
        'CTA Strip: Secondary Button Link is required when Secondary Button Text is set',
      path: ['ctaStrip', 'secondaryButtonLink']
    })
  }
  if (isFilled(secondaryButtonLink) && !isFilled(secondaryButtonText)) {
    fieldErrors.push({
      message:
        'CTA Strip: Secondary Button Text is required when Secondary Button Link is set',
      path: ['ctaStrip', 'secondaryButtonText']
    })
  }

  // Each button carries its own pair of flags, so check them separately and
  // point at the button that is wrong.
  for (const [label, field, flags] of [
    [
      'Primary',
      'primaryButtonDocument',
      {
        external: Boolean(primaryButtonExternal),
        document: Boolean(primaryButtonDocument)
      }
    ],
    [
      'Secondary',
      'secondaryButtonDocument',
      {
        external: Boolean(secondaryButtonExternal),
        document: Boolean(secondaryButtonDocument)
      }
    ]
  ] as const) {
    if (hasConflictingCtaFlags(flags)) {
      fieldErrors.push({
        message: `CTA Strip: ${label} button cannot be both External Link and Document Download`,
        path: ['ctaStrip', field]
      })
    }
  }

  return combineFieldErrors(fieldErrors)
}

/**
 * Validate the optional infoCards component on a grant page.
 *
 * When `infoCards` is absent the section is simply not rendered — that is
 * valid. When it is present, all three cards and their heading/body fields
 * are required; Strapi's partial update validator skips required-field
 * checks on PUT, so this fills the gap.
 *
 * Returns a `ValidationError` combining every failing field, `undefined` on success.
 */
export function validateGrantInfoCards(
  body: unknown
): errors.ValidationError | undefined {
  const infoCards = (body as Record<string, unknown>)?.infoCards
  if (!infoCards || typeof infoCards !== 'object') return undefined

  const fieldErrors: FieldError[] = []

  for (const key of ['card1', 'card2', 'card3'] as const) {
    const card = (infoCards as Record<string, unknown>)[key] as
      Record<string, unknown> | undefined
    if (!card || typeof card !== 'object') {
      fieldErrors.push({
        message: `Information Cards: ${key} is required`,
        path: ['infoCards', key]
      })
      continue
    }
    if (
      !card.heading ||
      typeof card.heading !== 'string' ||
      card.heading.trim() === ''
    ) {
      fieldErrors.push({
        message: `Information Cards: ${key} heading is required`,
        path: ['infoCards', key, 'heading']
      })
    }
    if (
      !card.body ||
      typeof card.body !== 'string' ||
      card.body.trim() === ''
    ) {
      fieldErrors.push({
        message: `Information Cards: ${key} body is required`,
        path: ['infoCards', key, 'body']
      })
    }
  }
  return combineFieldErrors(fieldErrors)
}

/**
 * Validate the optional `date` component on a report.
 *
 * When `date` is absent, no dates render on the page — that is valid. When it
 * is present, `publishDate` is required; Strapi's partial update validator
 * skips required-field checks on PUT, so this fills the gap. `lastUpdated`
 * has no separate check: it only ever exists alongside a `date` component,
 * whose presence already requires `publishDate`.
 *
 * Returns a `ValidationError` on failure, `undefined` on success.
 */
export function validateReportDate(
  body: unknown
): errors.ValidationError | undefined {
  const date = (body as Record<string, unknown>)?.date
  if (!date || typeof date !== 'object') return undefined

  const { publishDate } = date as Record<string, unknown>
  if (!publishDate || typeof publishDate !== 'string') {
    return new errors.ValidationError('Date: Publish Date is required')
  }
  return undefined
}

/**
 * Validate the required `content` dynamic zone on the report content type.
 * Strapi's own `required`/`min: 1` constraint is skipped on PUT, so this
 * fills the gap. Per-block field validation (heading, reportText, etc.) is
 * handled separately by `validateContentBlocks`.
 *
 * Returns a `ValidationError` on failure, `undefined` on success.
 */
export function validateReportContent(
  body: unknown
): errors.ValidationError | undefined {
  const content = (body as Record<string, unknown>)?.content
  if (Array.isArray(content) && content.length > 0) return undefined
  return new errors.ValidationError(
    'Report Sections: at least one section is required'
  )
}

/**
 * Validate the Hero component on page-like content types (foundation-page,
 * summit-page, hackathon-page): title is required, and each CTA needs both
 * text and link.
 *
 * Returns a `ValidationError` combining every failing field, `undefined` when hero is absent or valid.
 */
export function validateHeroFields(
  page: Pick<PageData, 'hero'>
): errors.ValidationError | undefined {
  const hero = page.hero
  if (!hero) return undefined

  const fieldErrors: FieldError[] = []
  if (!hero.title?.trim()) {
    fieldErrors.push({
      message: 'Hero is missing required title',
      path: ['hero', 'title']
    })
  }
  const cta = hero.hero_call_to_action
  if (cta) {
    if (!cta.text) {
      fieldErrors.push({
        message: 'Hero CTA is missing required text',
        path: ['hero', 'hero_call_to_action', 'text']
      })
    }
    if (!cta.link) {
      fieldErrors.push({
        message: 'Hero CTA is missing required link',
        path: ['hero', 'hero_call_to_action', 'link']
      })
    }
    if (
      hasConflictingCtaFlags({
        external: Boolean(cta.external),
        document: Boolean(cta.document)
      })
    ) {
      fieldErrors.push({
        message:
          'Hero CTA: Pick either External Link or Document Download, not both',
        path: ['hero', 'hero_call_to_action', 'document']
      })
    }
  }
  return combineFieldErrors(fieldErrors)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * Validate podcast-page required components: hero, titleCards, podcasts (min 1),
 * and ctaStrip. Strapi marks these required on create but skips the same checks
 * on partial PUT updates — this fills that gap (same reason as other validators).
 *
 * Returns a `ValidationError` combining every failing field, `undefined` on success.
 */
export function validatePodcastPageFields(
  body: unknown
): errors.ValidationError | undefined {
  const data = (body ?? {}) as Record<string, unknown>
  const fieldErrors: FieldError[] = []

  // Hero is required on podcast-page (unlike foundation-page where absence is ok).
  let heroValidation: errors.ValidationError | undefined
  if (!data.hero || typeof data.hero !== 'object') {
    fieldErrors.push({ message: 'Hero is required', path: ['hero'] })
  } else {
    heroValidation = validateHeroFields({
      hero: data.hero as Parameters<typeof validateHeroFields>[0]['hero']
    })
  }

  const titleCards = data.titleCards
  if (!titleCards || typeof titleCards !== 'object') {
    fieldErrors.push({
      message: 'Title Cards are required',
      path: ['titleCards']
    })
  } else {
    const grid = titleCards as Record<string, unknown>
    if (!isNonEmptyString(grid.ariaLabel)) {
      fieldErrors.push({
        message: 'Title Cards: Aria Label is required',
        path: ['titleCards', 'ariaLabel']
      })
    }
    const cards = grid.titleCards
    if (!Array.isArray(cards) || cards.length === 0) {
      fieldErrors.push({
        message: 'Title Cards: at least one card is required',
        path: ['titleCards', 'titleCards']
      })
    } else {
      for (const [i, raw] of cards.entries()) {
        const card = (raw ?? {}) as Record<string, unknown>
        if (!isNonEmptyString(card.heading)) {
          fieldErrors.push({
            message: `Title Cards: Card ${i + 1} heading is required`,
            path: ['titleCards', 'titleCards', i, 'heading']
          })
        }
        if (!isNonEmptyString(card.description)) {
          fieldErrors.push({
            message: `Title Cards: Card ${i + 1} description is required`,
            path: ['titleCards', 'titleCards', i, 'description']
          })
        }
        const cta = card.secondaryCta as Record<string, unknown> | undefined
        if (!cta || typeof cta !== 'object') {
          fieldErrors.push({
            message: `Title Cards: Card ${i + 1} CTA is required`,
            path: ['titleCards', 'titleCards', i, 'secondaryCta']
          })
        } else {
          if (!isNonEmptyString(cta.text)) {
            fieldErrors.push({
              message: `Title Cards: Card ${i + 1} CTA text is required`,
              path: ['titleCards', 'titleCards', i, 'secondaryCta', 'text']
            })
          }
          if (!isNonEmptyString(cta.link)) {
            fieldErrors.push({
              message: `Title Cards: Card ${i + 1} CTA link is required`,
              path: ['titleCards', 'titleCards', i, 'secondaryCta', 'link']
            })
          }
        }
      }
    }
  }

  const podcasts = data.podcasts
  if (!Array.isArray(podcasts) || podcasts.length === 0) {
    fieldErrors.push({
      message: 'At least one podcast episode is required',
      path: ['podcasts']
    })
  } else {
    for (const [i, raw] of podcasts.entries()) {
      const item = (raw ?? {}) as Record<string, unknown>
      if (!isNonEmptyString(item.title)) {
        fieldErrors.push({
          message: `Podcast ${i + 1}: Title is required`,
          path: ['podcasts', i, 'title']
        })
      }
      if (!isNonEmptyString(item.description)) {
        fieldErrors.push({
          message: `Podcast ${i + 1}: Description is required`,
          path: ['podcasts', i, 'description']
        })
      }
      if (!isNonEmptyString(item.url)) {
        fieldErrors.push({
          message: `Podcast ${i + 1}: URL is required`,
          path: ['podcasts', i, 'url']
        })
      }
      if (!isNonEmptyString(item.series)) {
        fieldErrors.push({
          message: `Podcast ${i + 1}: Series is required`,
          path: ['podcasts', i, 'series']
        })
      }
    }
  }

  return mergeValidationErrors(
    combineFieldErrors(fieldErrors),
    heroValidation,
    validateCtaStrip(body)
  )
}

/** Validate that every bio in a repeatable `shared.article-bio` field has an author. */
function validateBioAuthors(
  bios: { author: string | null }[] | undefined,
  fieldName: string
): FieldError[] {
  const fieldErrors: FieldError[] = []
  for (const [i, bio] of (bios ?? []).entries()) {
    if (!bio.author?.trim()) {
      fieldErrors.push({
        message: 'Author Bio: Name is required',
        path: [fieldName, i, 'author']
      })
    }
  }
  return fieldErrors
}

/**
 * Validate a repeatable `shared.article-bio` field (e.g. `articleBio` on
 * blog, `author_bio` on report): every bio present must have an author.
 *
 * Returns a `ValidationError` on failure, `undefined` on success.
 */
export function validateAuthorBio(
  body: unknown,
  fieldName: string
): errors.ValidationError | undefined {
  const bios = (body as Record<string, unknown>)?.[fieldName]
  return combineFieldErrors(
    validateBioAuthors(Array.isArray(bios) ? bios : undefined, fieldName)
  )
}

/** The fields of a blog post write that the feature image check reads. */
interface BlogFeatureImageFields {
  featureMedia?: { image?: MediaValue } | null
  legacy?: boolean | null
}

/**
 * Require the desktop feature image on every blog post except legacy ones, as
 * defense in depth (#805). The admin form already blocks a save without one,
 * but `featureMedia` and its `image` are only `required` in the schemas, and
 * Strapi's server enforces just the component: an API write whose
 * `featureMedia` has no `image` is saved on create and update alike.
 *
 * Legacy posts are the migrated developer blog posts, which have no feature
 * image. The admin never sends `legacy` (the field is hidden), but those posts
 * already carry the fallback image the MDX sync gives them, so they pass. An
 * API write with `legacy: true` skips the check on purpose: that is how the
 * sync writes migrated posts, and editors can't set the field.
 */
function validateBlogFeatureImage(post: BlogFeatureImageFields): FieldError[] {
  if (post.legacy === true) return []
  if (hasMediaValue(post.featureMedia?.image)) return []
  return [
    {
      message: 'Feature Image (Desktop): Image is required',
      path: post.featureMedia ? ['featureMedia', 'image'] : ['featureMedia']
    }
  ]
}

/**
 * Validate a blog post's feature image and Related Articles component (Article
 * Bio itself is validated via {@link validateAuthorBio}). `relatedArticles` is
 * `required` with `min`/`max` of 3 in the content-type schema, so Strapi
 * enforces the count on create; this fills the same partial-update gap as the
 * other validators here (see `validateFaqSections` for the same pattern).
 *
 * Returns a `ValidationError` combining every missing field found, `undefined` otherwise.
 */
export function validateBlogFields(
  post: BlogFeatureImageFields & {
    articleBio?: { author: string | null }[]
    relatedArticles?: { slug: string }[]
  }
): errors.ValidationError | undefined {
  const fieldErrors: FieldError[] = []
  const related = post.relatedArticles

  if (!Array.isArray(related) || related.length !== 3) {
    fieldErrors.push({
      message: 'Related Articles: Exactly 3 related articles are required',
      path: ['relatedArticles']
    })
  } else {
    for (const [i, item] of related.entries()) {
      const message = relatedArticleSlugError(item.slug ?? '')
      if (message) {
        fieldErrors.push({ message, path: ['relatedArticles', i, 'slug'] })
      }
    }
  }
  fieldErrors.push(...validateBlogFeatureImage(post))

  return mergeValidationErrors(
    validateAuthorBio(post, 'articleBio'),
    combineFieldErrors(fieldErrors)
  )
}

/**
 * Validate that no Paragraph block contains bare JSX-like tags.
 *
 * Returns a Strapi `ValidationError` when a `<CapitalLetter...` pattern is
 * found outside code (fenced blocks or inline spans) in any blocks.paragraph
 * content field; returns `undefined` otherwise. The Strapi middleware that
 * calls this narrows on the return and translates a returned error into a 400
 * response.
 */
export function validateNoNestedJsx(
  content: unknown
): errors.ValidationError | undefined {
  if (!Array.isArray(content)) return undefined

  for (const block of content) {
    if (
      block?.__component !== 'blocks.paragraph' ||
      typeof block.content !== 'string'
    ) {
      continue
    }

    const stripped = stripInlineCode(block.content)
    const match = stripped.match(/<([A-Z][a-zA-Z]*)/)
    if (match) {
      return new errors.ValidationError(
        `Paragraph block contains JSX-like tag <${match[1]}>. ` +
          `Move it to its own top-level block, or wrap it in code ` +
          `(inline \`backticks\` or a \`\`\` fenced block) if it's meant to be ` +
          `displayed as text.`
      )
    }
  }

  return undefined
}

/**
 * Validate that every Main Menu group/item/sub-group and the CTA button
 * carry a non-empty label.
 *
 * Returns a `ValidationError` combining every missing label found, `undefined` otherwise.
 */
export function validateNavigationLabels(
  data: NavigationData
): errors.ValidationError | undefined {
  const fieldErrors: FieldError[] = []

  for (const [groupIndex, group] of (data.mainMenu ?? []).entries()) {
    if (!group.label?.trim()) {
      fieldErrors.push({
        message: `Main Menu: Item ${groupIndex + 1} is missing a required label`,
        path: ['mainMenu', groupIndex, 'label']
      })
    }
    for (const [itemIndex, item] of (group.items ?? []).entries()) {
      if (!item.label?.trim()) {
        fieldErrors.push({
          message: `"${group.label}": Item ${itemIndex + 1} is missing a required label`,
          path: ['mainMenu', groupIndex, 'items', itemIndex, 'label']
        })
      }
    }
    for (const [subGroupIndex, subGroup] of (group.subGroups ?? []).entries()) {
      if (!subGroup.label?.trim()) {
        fieldErrors.push({
          message: `"${group.label}": Sub-group ${subGroupIndex + 1} is missing a required label`,
          path: ['mainMenu', groupIndex, 'subGroups', subGroupIndex, 'label']
        })
      }
      for (const [itemIndex, item] of (subGroup.items ?? []).entries()) {
        if (!item.label?.trim()) {
          fieldErrors.push({
            message: `"${group.label}" / "${subGroup.label}": Item ${itemIndex + 1} is missing a required label`,
            path: [
              'mainMenu',
              groupIndex,
              'subGroups',
              subGroupIndex,
              'items',
              itemIndex,
              'label'
            ]
          })
        }
      }
    }
  }

  if (data.ctaButton && !data.ctaButton.label?.trim()) {
    fieldErrors.push({
      message: 'CTA Button: Label is required',
      path: ['ctaButton', 'label']
    })
  }

  return combineFieldErrors(fieldErrors)
}

/**
 * Restrict Card Grid variants by content type (grant pages → Info only,
 * grant overview → Title only). Foundation/summit/hackathon allow every
 * variant, so this is a no-op for those UIDs.
 *
 * Same `blocks.card-grid` component everywhere; this is the save-time gate
 * that matches the admin picker filter.
 */
export function validateCardGridVariantsForContentType(
  body: unknown,
  contentTypeUid: string
): errors.ValidationError | undefined {
  const allowed = getAllowedCardGridVariants(contentTypeUid)
  if (allowed.length === CARD_GRID_VARIANTS.length) return undefined

  const content = (body as { content?: unknown })?.content
  if (!Array.isArray(content)) return undefined

  const fieldErrors: FieldError[] = []
  const allowedLabel = formatCardGridVariantList(allowed)

  for (const [index, block] of content.entries()) {
    if (
      !block ||
      typeof block !== 'object' ||
      (block as { __component?: string }).__component !== 'blocks.card-grid'
    ) {
      continue
    }
    const variant = (block as { variant?: unknown }).variant
    if (typeof variant !== 'string' || !variant.trim()) continue
    if (!isCardGridVariantAllowed(variant, contentTypeUid)) {
      fieldErrors.push({
        message: `Card grid variant must be ${allowedLabel} on this content type. Received "${variant}".`,
        path: ['content', index, 'variant']
      })
    }
  }

  return combineFieldErrors(fieldErrors)
}
