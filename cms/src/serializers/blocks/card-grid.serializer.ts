import { escDouble as esc, escMdxBraces } from '../shared'
import {
  SerializerFieldError,
  getImageUrl,
  hasMediaValue,
  isBlankRichText,
  serializeIntroProp,
  trimTrailingLineBreaks,
  type BlockIntroInput,
  type FieldError
} from '../../utils'
import {
  CARD_GRID_COLUMNS,
  CARD_GRID_VARIANTS,
  CARD_GRID_VARIANT_COMPONENTS,
  CARD_GRID_VARIANT_FIELDS,
  CARD_GRID_VARIANT_LIST_LABEL,
  type CardGridCard,
  type CardGridCardsField,
  type CardGridColumns,
  type CardGridSecondaryCta,
  type CardGridVariant
} from '../../utils/cardGrid'

export interface CardGridSerializeInput extends Partial<
  Record<CardGridCardsField, CardGridCard[]>
> {
  ariaLabel?: string
  intro?: BlockIntroInput | null
  variant?: string
  columns?: string
  /** @deprecated Prefer variant-specific fields; kept for tests and legacy. */
  cards?: CardGridCard[]
}

function isVariant(value: string | undefined): value is CardGridVariant {
  return !!value && CARD_GRID_VARIANTS.includes(value as CardGridVariant)
}

function isColumns(value: string | undefined): value is CardGridColumns {
  return !!value && CARD_GRID_COLUMNS.includes(value as CardGridColumns)
}

/** Resolve the active cards list for a variant (variant field first, then legacy `cards`). */
export function resolveCardGridCards(
  block: CardGridSerializeInput,
  variant: CardGridVariant
): CardGridCard[] {
  const field = CARD_GRID_VARIANT_FIELDS[variant]
  const fromField = block[field]
  if (Array.isArray(fromField) && fromField.length > 0) return fromField
  if (Array.isArray(block.cards) && block.cards.length > 0) return block.cards
  return fromField ?? block.cards ?? []
}

function validateSecondaryCta(
  cta: CardGridSecondaryCta | undefined,
  label: string,
  pathPrefix: (string | number)[],
  fieldName = 'secondaryCta',
  required = true
): FieldError[] {
  const fieldErrors: FieldError[] = []
  if (!cta) {
    if (required) {
      fieldErrors.push({
        message: `${label} is missing secondary call to action`,
        path: [...pathPrefix, fieldName]
      })
    }
    return fieldErrors
  }
  if (!cta.link?.trim()) {
    fieldErrors.push({
      message: `${label} ${fieldName === 'secondSecondaryCta' ? 'second ' : ''}secondary CTA is missing link`,
      path: [...pathPrefix, fieldName, 'link']
    })
  }
  if (!cta.text?.trim()) {
    fieldErrors.push({
      message: `${label} ${fieldName === 'secondSecondaryCta' ? 'second ' : ''}secondary CTA is missing text`,
      path: [...pathPrefix, fieldName, 'text']
    })
  }
  if (cta.external && cta.document) {
    fieldErrors.push({
      message: `${label} ${fieldName === 'secondSecondaryCta' ? 'second ' : ''}secondary CTA cannot be both external and document`,
      path: [...pathPrefix, fieldName]
    })
  }
  return fieldErrors
}

function validateCard(
  card: CardGridCard,
  index: number,
  variant: CardGridVariant,
  fieldName: string
): FieldError[] {
  const position = index + 1
  const label = `${variant} card ${position}`
  const pathPrefix: (string | number)[] = [fieldName, index]
  const fieldErrors: FieldError[] = []
  const expected = CARD_GRID_VARIANT_COMPONENTS[variant]

  if (card.__component && card.__component !== expected) {
    fieldErrors.push({
      message: `${label} must be ${expected} for variant ${variant} (got ${card.__component})`,
      path: [...pathPrefix, '__component']
    })
  }

  if (!card.heading?.trim()) {
    fieldErrors.push({
      message: `${label} is missing heading`,
      path: [...pathPrefix, 'heading']
    })
  }

  if (variant === 'Info') {
    const hasImage =
      Boolean(card.imageSrc?.trim()) || hasMediaValue(card.image as never)
    const body = trimTrailingLineBreaks((card.body ?? '').trim())
    if (hasImage && body) {
      fieldErrors.push({
        message: `${label} cannot have both a cover image and body text. Use one or the other.`,
        path: [...pathPrefix, 'body']
      })
    } else if (!hasImage && !body) {
      fieldErrors.push({
        message: `${label} needs a body, or an image`,
        path: [...pathPrefix, 'body']
      })
    }
  }

  if (variant === 'Title' || variant === 'Resource') {
    if (isBlankRichText(card.description ?? '')) {
      fieldErrors.push({
        message: `${label} is missing description`,
        path: [...pathPrefix, 'description']
      })
    }
  }

  if (
    variant === 'Title' ||
    variant === 'Resource' ||
    variant === 'Navigation'
  ) {
    fieldErrors.push(
      ...validateSecondaryCta(card.secondaryCta, label, pathPrefix)
    )
  }

  if (variant === 'Title') {
    fieldErrors.push(
      ...validateSecondaryCta(
        card.secondSecondaryCta,
        label,
        pathPrefix,
        'secondSecondaryCta',
        false
      )
    )
  }

  return fieldErrors
}

const ALL_CARD_FIELDS = Object.values(
  CARD_GRID_VARIANT_FIELDS
) as CardGridCardsField[]

const FIELD_TO_VARIANT = Object.fromEntries(
  Object.entries(CARD_GRID_VARIANT_FIELDS).map(([variant, field]) => [
    field,
    variant
  ])
) as Record<CardGridCardsField, CardGridVariant>

function cardArrayLength(value: unknown): number {
  return Array.isArray(value) ? value.length : 0
}

/**
 * Align card-grid repeatables before validate/save:
 * - If the selected variant's field has cards, clear the other three.
 * - If the selected variant's field is empty but cards live in other
 *   sections, do not rewrite `variant` — that would re-validate under a
 *   different variant (e.g. Title + columns One + stale navigationCards
 *   silently becoming Navigation and passing). Surface a field error.
 * - Only when `variant` is missing/invalid and exactly one section has
 *   cards, adopt that section's variant (incomplete legacy / MDX data).
 */
export function sanitizeCardGridBlock(
  block: Record<string, unknown>
): Record<string, unknown> {
  const populated = ALL_CARD_FIELDS.filter(
    (field) => cardArrayLength(block[field]) > 0
  )
  const rawVariant =
    typeof block.variant === 'string' ? block.variant : undefined
  const variant = isVariant(rawVariant) ? rawVariant : undefined

  if (
    variant &&
    cardArrayLength(block[CARD_GRID_VARIANT_FIELDS[variant]]) > 0
  ) {
    const active = CARD_GRID_VARIANT_FIELDS[variant]
    for (const field of ALL_CARD_FIELDS) {
      if (field !== active) block[field] = []
    }
    return block
  }

  // Explicit variant with an empty active section but cards elsewhere —
  // keep the editor's variant selection and reject the mismatch.
  if (variant && populated.length > 0) {
    const active = CARD_GRID_VARIANT_FIELDS[variant]
    const otherLabels = populated
      .filter((field) => field !== active)
      .map((field) => FIELD_TO_VARIANT[field])
    throw new SerializerFieldError([
      {
        message:
          otherLabels.length > 0
            ? `Card grid variant is "${variant}" but that section has no cards. Cards were found under ${otherLabels.join(', ')}. Switch the variant to match those cards, or add cards to the ${variant} section.`
            : `Card grid variant is "${variant}" but that section has no cards.`,
        path: ['variant']
      }
    ])
  }

  // No usable variant selected — recover only when a single section is
  // unambiguously populated (legacy / incomplete payloads).
  if (!variant && populated.length === 1) {
    const field = populated[0]!
    block.variant = FIELD_TO_VARIANT[field]
    for (const other of ALL_CARD_FIELDS) {
      if (other !== field) block[other] = []
    }
    return block
  }

  if (!variant && populated.length > 1) {
    const variantLabels = populated.map((field) => FIELD_TO_VARIANT[field])
    throw new SerializerFieldError([
      {
        message: `Card grid has cards in multiple sections (${variantLabels.join(', ')}) but no matching variant is selected. Set "variant" to the section you want to keep, or remove the cards from the others.`,
        path: ['variant']
      }
    ])
  }

  return block
}

/** Mutate dynamic-zone content in place, clearing inactive card-grid fields. */
export function sanitizeCardGridsInContent(content: unknown): void {
  if (!Array.isArray(content)) return
  for (const block of content) {
    if (
      block &&
      typeof block === 'object' &&
      (block as { __component?: string }).__component === 'blocks.card-grid'
    ) {
      sanitizeCardGridBlock(block as Record<string, unknown>)
    }
  }
}

export function sanitizeCardGridsInDocumentData(
  data: Record<string, unknown> | undefined
): void {
  if (!data) return
  sanitizeCardGridsInContent(data.content)
  sanitizeCardGridsInContent(data.followUpContent)
}

/**
 * A copy of `data` with inactive card-grid variants dropped, for a check that
 * must judge the document as it will be exported without changing what is
 * written. Returns `data` itself when the grids can't be sanitized: that case
 * is reported by the create/update path, not by such a check.
 */
export function withCardGridsSanitized<T extends Record<string, unknown>>(
  data: T | undefined
): T | undefined {
  if (!data) return data
  const copy = structuredClone(data)
  try {
    sanitizeCardGridsInDocumentData(copy)
    return copy
  } catch {
    return data
  }
}

export function validateCardGrid(block: CardGridSerializeInput): FieldError[] {
  const fieldErrors: FieldError[] = []

  if (!block.ariaLabel?.trim()) {
    fieldErrors.push({
      message: 'Card grid is missing accessibility label',
      path: ['ariaLabel']
    })
  }

  if (!isVariant(block.variant)) {
    fieldErrors.push({
      message: `Card grid variant must be one of ${CARD_GRID_VARIANT_LIST_LABEL}. Received "${block.variant}".`,
      path: ['variant']
    })
    return fieldErrors
  }

  const variant = block.variant
  // Only the active variant's cards are validated — inactive fields may be empty.
  const fieldName = CARD_GRID_VARIANT_FIELDS[variant]

  if (!isColumns(block.columns)) {
    fieldErrors.push({
      message: `Card grid columns must be one of ${CARD_GRID_COLUMNS.join(', ')}. Received "${block.columns}".`,
      path: ['columns']
    })
  } else if (block.columns === 'One' && variant !== 'Navigation') {
    fieldErrors.push({
      message: 'Only Navigation card grids may use a single column',
      path: ['columns']
    })
  }

  const cards = resolveCardGridCards(block, variant)

  if (cards.length === 0) {
    fieldErrors.push({
      message: 'Card grid requires at least one card',
      path: [fieldName]
    })
    return fieldErrors
  }

  if (variant === 'Resource' && cards.length < 2) {
    fieldErrors.push({
      message: 'Resource card grids require at least two cards',
      path: [fieldName]
    })
  }

  cards.forEach((card, index) => {
    fieldErrors.push(...validateCard(card, index, variant, fieldName))
  })

  return fieldErrors
}

function serializeCtaAttrs(
  cta: CardGridSecondaryCta,
  prefix: 'button' | 'secondButton' = 'button'
): string {
  let attrs = ` ${prefix}Url="${esc(cta.link ?? '')}" ${prefix}Text="${esc(cta.text ?? '')}"`
  // Omit the flag when unset so resolveCtaLink can infer from an absolute URL.
  // Explicit false must still serialize — it is a same-tab override.
  if (cta.external !== undefined) {
    attrs += ` ${prefix}External={${cta.external}}`
  }
  if (cta.document) attrs += ` ${prefix}Document={true}`
  return attrs
}

function getSecondaryCta(
  card: CardGridCard,
  variant: CardGridVariant
): CardGridSecondaryCta {
  if (!card.secondaryCta) {
    throw new Error(
      `${variant} card "${card.heading ?? 'Untitled'}" is missing secondaryCta after validation.`
    )
  }
  return card.secondaryCta
}

function infoCardImageSrc(card: CardGridCard): string {
  if (card.imageSrc?.trim()) return card.imageSrc.trim()
  if (hasMediaValue(card.image as never)) {
    if (typeof card.image === 'string' || typeof card.image === 'number') {
      return ''
    }
    return getImageUrl(card.image as { url?: string }) ?? ''
  }
  return ''
}

function infoCardImageAlt(card: CardGridCard): string {
  return (card.imageAlt ?? '').trim()
}

function serializeCard(card: CardGridCard, variant: CardGridVariant): string {
  const headingAttr = ` heading="${esc(card.heading ?? '')}"`

  if (variant === 'Info') {
    const src = infoCardImageSrc(card)
    const alt = infoCardImageAlt(card)
    let attrs = headingAttr
    if (src) attrs += ` imageSrc="${esc(src)}"`
    if (alt) attrs += ` imageAlt="${esc(alt)}"`
    // body and description are CKEditor fields: a trailing <br> is a break.
    const body = trimTrailingLineBreaks((card.body ?? '').trim())
    if (src) return `<InfoCard${attrs} />`
    return `<InfoCard${attrs}>\n\n${escMdxBraces(body)}\n\n</InfoCard>`
  }

  if (variant === 'Navigation') {
    return `<NavigationCard${headingAttr}${serializeCtaAttrs(getSecondaryCta(card, variant))} />`
  }

  if (variant === 'Resource') {
    const description = escMdxBraces(
      trimTrailingLineBreaks(card.description ?? '')
    )
    return `<ResourceCard${headingAttr}${serializeCtaAttrs(getSecondaryCta(card, variant))}>\n\n${description}\n\n</ResourceCard>`
  }

  const subheadingAttr = card.subHeading
    ? ` subheading="${esc(card.subHeading)}"`
    : ''
  const description = escMdxBraces(
    trimTrailingLineBreaks(card.description ?? '')
  )
  const secondCtaAttrs = card.secondSecondaryCta
    ? serializeCtaAttrs(card.secondSecondaryCta, 'secondButton')
    : ''
  return `<TitleCard${headingAttr}${subheadingAttr}${serializeCtaAttrs(getSecondaryCta(card, variant))}${secondCtaAttrs}>\n\n${description}\n\n</TitleCard>`
}

export function serialize(block: CardGridSerializeInput): string {
  sanitizeCardGridBlock(block as Record<string, unknown>)
  const fieldErrors = validateCardGrid(block)
  if (fieldErrors.length > 0) throw new SerializerFieldError(fieldErrors)

  const variant = block.variant as CardGridVariant
  const cards = resolveCardGridCards(block, variant)
  const introAttr = serializeIntroProp(block.intro)
  const gridAttrs = `${introAttr} ariaLabel="${esc(block.ariaLabel)}" variant="${esc(block.variant)}" columns="${esc(block.columns)}"`
  const cardMdx = cards.map((card) => serializeCard(card, variant))

  return `<CardGrid${gridAttrs}>\n${cardMdx.join('\n')}\n</CardGrid>`
}
