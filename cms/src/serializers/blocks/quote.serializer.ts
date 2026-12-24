import {
  getImageUrl,
  hasMediaValue,
  plainTextFieldToMarkdown,
  serializeIntroProp,
  type BlockIntroInput
} from '../../utils'
import { escDouble as esc, escMdxBraces } from '../shared'

type ImageField = { url?: string; alternativeText?: string } | number

export function serialize(block: {
  /** Optional block intro (ADR-009). */
  intro?: BlockIntroInput | null
  quote?: string
  authorName?: string
  authorImage?: ImageField
  authorLink?: string
}): string {
  if (!block.quote?.trim()) {
    throw new Error('Quote block is missing quote text')
  }

  // Escape { and } so MDX doesn't try to parse them as JS expressions.
  // quote is a plain-text field: a <br> in it is what the editor typed, so
  // it is not trimmed. Pasted HTML is still converted, like other text blocks.
  const quote = escMdxBraces(plainTextFieldToMarkdown(block.quote))

  const attrs: string[] = []
  const introAttr = serializeIntroProp(block.intro).trim()
  if (introAttr) attrs.push(introAttr)
  if (block.authorName?.trim()) {
    attrs.push(`authorName="${esc(block.authorName.trim())}"`)
  }

  if (hasMediaValue(block.authorImage)) {
    const image =
      typeof block.authorImage === 'object' ? block.authorImage : undefined
    const src = getImageUrl(image)
    if (src) attrs.push(`authorImage="${esc(src)}"`)
  }

  if (block.authorLink?.trim()) {
    attrs.push(`authorLink="${esc(block.authorLink.trim())}"`)
  }

  const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : ''

  // Blank line is load-bearing: Prettier ignores proseWrap for JSX children
  // flush against tags, but respects it once they're a real paragraph (INTORG-1188).
  return `<Quote${attrStr}>\n\n${quote}\n\n</Quote>`
}
