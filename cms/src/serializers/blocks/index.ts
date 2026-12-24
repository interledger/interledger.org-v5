/**
 * Block serializers for MDX export.
 * Add a new block: create xxx.serializer.ts + register below.
 */

import {
  toValidationError,
  SerializerFieldError,
  trimTrailingNewlinesDeep,
  type FieldError
} from '../../utils'
import { serialize as carousel } from './carousel.serializer'
import { serialize as paragraph } from './paragraph.serializer'
import { serialize as profile } from './profile.serializer'
import { serialize as profileGrid } from './profile-grid.serializer'
import { serialize as blockquote } from './blockquote.serializer'
import { serialize as quote } from './quote.serializer'
import { serialize as calloutText } from './callout-text.serializer'
import { serialize as ctaStrip } from './cta-strip.serializer'
import { serialize as pdfEmbed } from './pdf-embed.serializer'
import { serialize as videoEmbed } from './video-embed.serializer'
import { serialize as imageBlock } from './image-block.serializer'
import { serialize as codeBlock } from './code-block.serializer'
import { serialize as splitLayout } from './split-layout.serializer'
import { serialize as numberTiles } from './number-tiles.serializer'
import {
  serialize as cardGrid,
  sanitizeCardGridsInContent,
  sanitizeCardGridsInDocumentData,
  withCardGridsSanitized
} from './card-grid.serializer'
import { serialize as agenda } from './agenda.serializer'
import { serialize as faq } from './faq.serializer'
import { serialize as reportSection } from './report-section.serializer'
import { serialize as eventCard } from './event-card.serializer'
import { serialize as ctaLink } from './cta-link.serializer'
import { serialize as ctaButtons } from './cta-buttons.serializer'
import { serialize as hackathonAnimation } from './hackathon-animation.serializer'
import { serialize as internalAdvert } from './internal-advert.serializer'
import { serialize as donationCards } from './donation-cards.serializer'
import { serialize as timeline } from './timeline.serializer'

export { sanitizeCardGridsInDocumentData, withCardGridsSanitized }

const SERIALIZERS: Record<string, (block: unknown) => string> = {
  'blocks.carousel': carousel,
  'blocks.number-tiles': numberTiles,
  'blocks.agenda': agenda,
  'blocks.paragraph': paragraph,
  'blocks.profile': profile,
  'blocks.profile-grid': profileGrid,
  'blocks.blockquote': blockquote,
  'blocks.quote': quote,
  'blocks.callout-text': calloutText,
  'blocks.cta-strip': ctaStrip,
  'blocks.pdf-embed': pdfEmbed,
  'blocks.video-embed': videoEmbed,
  'blocks.image-block': imageBlock,
  'blocks.code-block': codeBlock,
  'blocks.split-layout': splitLayout,
  'blocks.card-grid': cardGrid,
  'blocks.faq': faq,
  'blocks.report-section': reportSection,
  'blocks.event-card': eventCard,
  'shared.cta-link': ctaLink,
  'blocks.cta-buttons': ctaButtons,
  'blocks.hackathon-animation': hackathonAnimation,
  'blocks.internal-advert': internalAdvert,
  'blocks.donation-cards': donationCards,
  'blocks.timeline': timeline
}

// Blocks whose fields are exported verbatim. A code sample may end in a
// `<br />` or a blank line on purpose.
const VERBATIM_BLOCKS: ReadonlySet<string> = new Set(['blocks.code-block'])

// A newline an editor left at the end of a block field would render as a
// stray blank line, so no prose serializer sees one. Only newlines: whether a
// trailing `<br>` is a break depends on the field, so the serializers of
// rich-text fields drop it themselves (trimTrailingLineBreaks).
function trimTrailingLineBreaksForExport<T extends { __component: string }>(
  block: T
): T {
  return VERBATIM_BLOCKS.has(block.__component)
    ? block
    : trimTrailingNewlinesDeep(block)
}

/**
 * Serialize every block in a dynamic zone, collecting failures from every
 * block (not just the first) into one combined error — so an editor sees
 * every problem across the whole zone in a single save attempt.
 */
export function serializeContent(
  content: Array<{ __component: string; [key: string]: unknown }> | undefined
): string {
  if (!content || content.length === 0) return ''

  sanitizeCardGridsInContent(content)

  const blocks: string[] = []
  const fieldErrors: FieldError[] = []

  for (const [index, block] of content.entries()) {
    const fn = SERIALIZERS[block.__component]
    if (!fn) {
      console.warn(`Unknown block component: ${block.__component}`)
      continue
    }
    try {
      blocks.push(fn(trimTrailingLineBreaksForExport(block)))
    } catch (err) {
      // Prefix with the zone field + block index so the path matches
      // where the admin form actually renders it (content[index].field).
      if (err instanceof SerializerFieldError) {
        for (const fieldError of err.fieldErrors) {
          fieldErrors.push({
            path: ['content', index, ...fieldError.path],
            message: fieldError.message
          })
        }
      } else {
        fieldErrors.push({
          path: ['content', index],
          message: err instanceof Error ? err.message : String(err)
        })
      }
    }
  }

  if (fieldErrors.length > 0) {
    throw toValidationError(new SerializerFieldError(fieldErrors))
  }

  return blocks.join('\n\n')
}

/**
 * Validate required fields on dynamic-zone content blocks by attempting the
 * real serialization and discarding the output. Delegates to `serializeContent`
 * rather than re-checking each block's required fields separately.
 * Returns a `ValidationError` combining every failing field across every
 * block, `undefined` on success.
 *
 * Write-path coverage for Card Grid rules (Resource ≥ 2 cards, One column
 * only for Navigation, etc. via `validateCardGrid`):
 * - Admin UI / Content API / MDX sync → `strapi.documents` create/update →
 *   `registerDocumentValidation` in `cms/src/index.ts` for every content
 *   type that allows `blocks.card-grid` (foundation, summit, hackathon,
 *   grant-overview) plus other DZ hosts that share this helper.
 * - MDX → Strapi sync also rejects invalid grids in `cardGridHandler` before
 *   the REST write, so bad MDX never reaches Strapi.
 * Schema JSON cannot express these cross-field rules; this path is the
 * edit-time gate so the next MDX export cannot fail on already-saved data.
 */
export function validateContentBlocks(
  content: Array<{ __component: string; [key: string]: unknown }> | undefined
) {
  try {
    serializeContent(content)
    return undefined
  } catch (error) {
    return toValidationError(error)
  }
}
