import { describe, it, expect } from 'vitest'
import { parseMdxToBlocks, type ParserContext } from './mdxBlockParser'
import { serialize } from '../../src/serializers/blocks/faq.serializer'

// Side-effect import: registers Faq handler
import './faqHandler'

const enCtx: ParserContext = { locale: 'en' }
const esCtx: ParserContext = { locale: 'es' }
const INTRO = { heading: 'Questions', description: 'Before you apply.' }

describe('Faq round-trip (serialize → parse)', () => {
  it('round-trips a block with an intro and one question (en)', async () => {
    const original = {
      intro: {
        heading: 'About the Interledger Foundation',
        description: 'The basics.'
      },
      items: [
        {
          question: 'What is the Interledger Foundation?',
          answer: 'A private operating foundation.'
        }
      ]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })

  it('round-trips a block with an intro and one question (es)', async () => {
    const original = {
      intro: {
        heading: 'Sobre la Fundación Interledger',
        description: 'Lo básico.'
      },
      items: [
        {
          question: '¿Qué es la Fundación Interledger?',
          answer: 'Una fundación operativa privada.'
        }
      ]
    }

    const blocks = await parseMdxToBlocks(serialize(original), esCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })

  it('round-trips a button with both flags unset', async () => {
    const original = {
      intro: INTRO,
      ctaText: 'Read the guide',
      ctaLink: '/grant/guide/',
      items: [{ question: 'Do I need a team?', answer: 'No.' }]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
    expect(blocks[0]).not.toHaveProperty('ctaExternal')
  })

  it('round-trips the external and document flags', async () => {
    for (const flags of [{ ctaExternal: true }, { ctaDocument: true }]) {
      const original = {
        intro: INTRO,
        ctaText: 'Go "there"',
        ctaLink: 'https://example.com/a?b=1&c=2',
        ...flags,
        items: [{ question: 'Do I need a team?', answer: 'No.' }]
      }

      const blocks = await parseMdxToBlocks(serialize(original), enCtx)

      expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
    }
  })

  it('round-trips a full intro', async () => {
    const original = {
      intro: {
        heading: 'Questions',
        subheading: 'Before you apply',
        description: 'Read the [rules](/rules/) first.'
      },
      items: [{ question: 'Do I need a team?', answer: 'No.' }]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })

  it('round-trips multiple questions, preserving order', async () => {
    const original = {
      intro: { heading: 'Attending', description: 'Plan your visit.' },
      items: [
        { question: 'Who should attend?', answer: 'Anyone building payments.' },
        { question: 'Are stipends available?', answer: 'A limited number.' },
        { question: 'Is it recorded?', answer: 'Yes.' }
      ]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })

  it('preserves brace-escaped content through a round-trip', async () => {
    const original = {
      intro: INTRO,
      items: [{ question: 'Templating?', answer: 'Use {tokens} wisely.' }]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)
    const [first] = (blocks[0] as { items: Array<{ answer: string }> }).items

    expect(first.answer).toContain('{tokens}')
  })

  it('round-trips attribute values with quotes, ampersands and angle brackets', async () => {
    const original = {
      intro: { heading: 'A & B', description: 'C & D' },
      items: [
        {
          question: 'Is it "free" & <open>?',
          answer: 'Yes.'
        }
      ]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })

  it('round-trips a markdown link in the answer', async () => {
    const original = {
      intro: INTRO,
      items: [
        {
          question: 'Where do I apply?',
          answer: 'See the [grant overview](/grant).'
        }
      ]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })

  // An answer ending in a list is the case that broke the build: MDX reads an
  // indented line after a list item as a continuation of that item, so an
  // indented `</FaqItem>` gets swallowed and the page fails with "Expected the
  // closing tag </FaqItem> ... after the end of listItem". parseMdxToBlocks
  // uses the same remark-mdx machinery as the build, so it catches it here.
  it('round-trips an answer ending in a list', async () => {
    const original = {
      intro: INTRO,
      items: [
        {
          question: 'What is the Interledger Foundation?',
          answer:
            'We are not a financial institution.\n\n- bullet one\n- bullet two'
        },
        { question: 'Who can apply?', answer: 'Anyone worldwide.' }
      ]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })

  it('round-trips an answer that is nothing but a list', async () => {
    const original = {
      intro: INTRO,
      items: [
        { question: 'Which programmes?', answer: '- Education\n- Innovation' }
      ]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })

  it('round-trips an answer ending in a numbered list', async () => {
    const original = {
      intro: INTRO,
      items: [
        {
          question: 'What are the steps?',
          answer: 'Steps:\n\n1. First\n2. Second'
        }
      ]
    }

    const blocks = await parseMdxToBlocks(serialize(original), enCtx)

    expect(blocks).toEqual([{ __component: 'blocks.faq', ...original }])
  })
})
