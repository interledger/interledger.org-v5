/**
 * Faq + FaqItem component handler for the MDX block parser.
 *
 * Handles:
 * - <Faq intro={{"heading":"...","description":"..."}}
 *        ctaText="..." ctaLink="..." ctaExternal={true} ctaDocument={true}>
 *     <FaqItem question="...">
 *       answer markdown
 *     </FaqItem>
 *     ...
 *   </Faq>
 *
 * Maps to Strapi blocks.faq.
 * Each <FaqItem> becomes one `items` entry. The intro and the button
 * props are passed through as written: the save-time check (the block's
 * serializer) requires the intro heading and description and rejects half
 * a button, so the editor and the sync see the same rules.
 */

import type { ParsedBlock, FaqItem, FaqBlock } from './types.blocks'
import { childrenToMarkdown } from './mdastSerialize'
import {
  getBooleanAttr,
  getStringAttr,
  getChildElements,
  getIntroAttr
} from './jsxExtract'
import {
  registerComponentHandler,
  type JsxBlockNode,
  type ParserContext
} from './mdxBlockParser'
import {
  MdxParserError,
  ParserErrorCode,
  tryCatchParserError
} from './parserErrors'

function parseFaqItem(node: JsxBlockNode): FaqItem {
  const question = getStringAttr(node, 'question', { required: true })

  const answer =
    node.children.length > 0 ? childrenToMarkdown(node.children) : ''
  if (!answer) {
    throw new MdxParserError({
      code: ParserErrorCode.INVALID_PROP_VALUE,
      message:
        'FaqItem requires non-empty children content for the answer field.',
      component: 'FaqItem',
      prop: 'children',
      line: node.position?.start.line,
      column: node.position?.start.column
    })
  }

  return { question, answer }
}

/** The optional button props, leaving out the ones the MDX doesn't set. */
function parseFaqCta(
  node: JsxBlockNode
): Pick<FaqBlock, 'ctaText' | 'ctaLink' | 'ctaExternal' | 'ctaDocument'> {
  const ctaText = getStringAttr(node, 'ctaText')
  const ctaLink = getStringAttr(node, 'ctaLink')
  const ctaExternal = getBooleanAttr(node, 'ctaExternal')
  const ctaDocument = getBooleanAttr(node, 'ctaDocument')
  return {
    ...(ctaText !== undefined ? { ctaText } : {}),
    ...(ctaLink !== undefined ? { ctaLink } : {}),
    ...(ctaExternal !== undefined ? { ctaExternal } : {}),
    ...(ctaDocument !== undefined ? { ctaDocument } : {})
  }
}

async function handleFaq(
  node: JsxBlockNode,
  _ctx: ParserContext
): Promise<ParsedBlock[] | MdxParserError> {
  return tryCatchParserError(() => {
    const intro = getIntroAttr(node)

    const itemNodes = getChildElements(node, 'FaqItem')
    if (itemNodes.length === 0) {
      throw new MdxParserError({
        code: ParserErrorCode.MISSING_REQUIRED_PROP,
        message: 'Faq requires at least one <FaqItem> child.',
        component: 'Faq',
        line: node.position?.start.line,
        column: node.position?.start.column
      })
    }

    const block: FaqBlock = {
      __component: 'blocks.faq',
      ...(intro ? { intro } : {}),
      ...parseFaqCta(node),
      items: itemNodes.map(parseFaqItem)
    }

    return [block]
  })
}

registerComponentHandler('Faq', handleFaq)
