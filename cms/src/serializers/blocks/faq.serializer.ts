import { escDouble as esc, escMdxBraces } from '../shared'
import {
  SerializerFieldError,
  ckeditorFieldToCompiledMarkdown,
  hasConflictingCtaFlags,
  normalizeBlockIntroForMdx,
  serializeIntroProp,
  type BlockIntroInput,
  type FieldError
} from '../../utils'

interface FaqItem {
  question?: string
  answer?: string
}

interface FaqBlock {
  intro?: BlockIntroInput | null
  ctaText?: string | null
  ctaLink?: string | null
  ctaExternal?: boolean | null
  ctaDocument?: boolean | null
  items?: FaqItem[]
}

function trimmedOrNull(value: string | null | undefined): string | null {
  return value?.trim() || null
}

/**
 * The block renders as the FAQ split (INTORG-1477), whose left column is the
 * intro: it needs a heading and a description, like the grant page's FAQ.
 */
function validateFaqIntro(intro: BlockIntroInput | null | undefined) {
  // Check what the export writes, not the raw value: an emptied CKEditor
  // description (`<br>`, `&nbsp;`, an empty paragraph) is non-blank text
  // that normalizes to nothing and would otherwise pass.
  const normalized = normalizeBlockIntroForMdx(intro)
  const fieldErrors: FieldError[] = []
  if (!normalized?.heading)
    fieldErrors.push({
      message: 'FAQ block is missing its intro heading',
      path: ['intro', 'heading']
    })
  if (!normalized?.description)
    fieldErrors.push({
      message: 'FAQ block is missing its intro description',
      path: ['intro', 'description']
    })
  return fieldErrors
}

/**
 * The button is optional, but half of one is not: a label with no link is
 * dead and a link with no label is unreadable. Same rules as the grant
 * page's FAQ section (`validateGrantPageFaqSection`).
 */
function validateFaqCta(block: FaqBlock): FieldError[] {
  const text = trimmedOrNull(block.ctaText)
  const link = trimmedOrNull(block.ctaLink)
  const fieldErrors: FieldError[] = []
  if (text && !link)
    fieldErrors.push({
      message: 'FAQ block: Button Link is required when Button Text is set',
      path: ['ctaLink']
    })
  if (link && !text)
    fieldErrors.push({
      message: 'FAQ block: Button Text is required when Button Link is set',
      path: ['ctaText']
    })
  if (
    hasConflictingCtaFlags({
      external: Boolean(block.ctaExternal),
      document: Boolean(block.ctaDocument)
    })
  )
    fieldErrors.push({
      message:
        'FAQ block: Pick either External Link or Document Download, not both',
      path: ['ctaDocument']
    })
  return fieldErrors
}

/**
 * Validate a single question. Returns every failing field for this item so an
 * editor sees all of them at once, not just the first.
 */
function validateFaqItem(item: FaqItem, index: number): FieldError[] {
  const position = index + 1
  const fieldErrors: FieldError[] = []

  if (!item.question || !item.question.trim())
    fieldErrors.push({
      message: `Question ${position} is missing its question text`,
      path: ['items', index, 'question']
    })
  if (!item.answer || !item.answer.trim())
    fieldErrors.push({
      message: `Question ${position} is missing an answer`,
      path: ['items', index, 'answer']
    })

  return fieldErrors
}

/**
 * Validate the whole block. Returns every failing field across the intro,
 * the button and all of the questions, so an editor can fix everything in
 * one pass.
 */
function validateFaq(block: FaqBlock): FieldError[] {
  // Strapi's `required`/`min` constraints aren't enforced at save time
  const itemErrors =
    !Array.isArray(block.items) || block.items.length === 0
      ? [
          {
            message: 'FAQ block requires at least one question',
            path: ['items']
          }
        ]
      : block.items.flatMap(validateFaqItem)

  return [
    ...validateFaqIntro(block.intro),
    ...validateFaqCta(block),
    ...itemErrors
  ]
}

/** ` ctaText="…" ctaLink="…"` plus the flags, or nothing without a button. */
function serializeCtaProps(block: FaqBlock): string {
  const text = trimmedOrNull(block.ctaText)
  const link = trimmedOrNull(block.ctaLink)
  if (!text || !link) return ''
  return [
    ` ctaText="${esc(text)}"`,
    ` ctaLink="${esc(link)}"`,
    block.ctaExternal ? ' ctaExternal={true}' : '',
    block.ctaDocument ? ' ctaDocument={true}' : ''
  ].join('')
}

export function serialize(block: FaqBlock): string {
  const fieldErrors = validateFaq(block)
  if (fieldErrors.length > 0) throw new SerializerFieldError(fieldErrors)

  // Validation above guarantees items and their fields are present from here on.
  const introAttr = serializeIntroProp(block.intro)
  const ctaAttrs = serializeCtaProps(block)

  const items = block.items.map((item) => {
    // `answer` is a CKEditor field: usually already markdown, but convert
    // defensively if Strapi hands back HTML (matches callout-text).
    const answer = escMdxBraces(ckeditorFieldToCompiledMarkdown(item.answer))

    // Blank lines around the answer, and the closing tag at column 0. An
    // answer ending in a list needs both: MDX reads an indented line after a
    // list item as a continuation of that item, so `\n  </FaqItem>` gets
    // swallowed into the list and the page fails to build with "Expected the
    // closing tag </FaqItem> ... after the end of listItem". The blank line
    // terminates the list. Matches blocks.paragraph's shape.
    return `<FaqItem question="${esc(item.question.trim())}">\n\n${answer}\n\n</FaqItem>`
  })

  return `<Faq${introAttr}${ctaAttrs}>\n\n${items.join('\n\n')}\n\n</Faq>`
}
