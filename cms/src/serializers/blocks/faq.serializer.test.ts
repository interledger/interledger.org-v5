import { describe, it, expect } from 'vitest'
import { serialize } from './faq.serializer'
import { SerializerFieldError } from '@/utils'

const validItem = {
  question: 'What is the Interledger Foundation?',
  answer: 'A private operating foundation.'
}

const validIntro = { heading: 'FAQs', description: 'Common questions.' }

function fieldErrorsOf(run: () => unknown): SerializerFieldError | undefined {
  try {
    run()
  } catch (error) {
    return error as SerializerFieldError
  }
  return undefined
}

describe('faq serializer', () => {
  it('serializes a block with an intro and a single question', () => {
    const result = serialize({
      intro: {
        heading: 'About us',
        subheading: 'The basics',
        description: 'Read on.'
      },
      items: [validItem]
    })

    expect(result).toContain(
      '<Faq intro={{"heading":"About us","subheading":"The basics","description":"Read on."}}>'
    )
    expect(result).toContain(
      '<FaqItem question="What is the Interledger Foundation?">'
    )
    expect(result).toContain('A private operating foundation.')
    expect(result).toContain('</FaqItem>')
    expect(result).toContain('</Faq>')
  })

  it('requires the intro heading and description', () => {
    for (const intro of [undefined, null, { heading: '   ' }, {}]) {
      const caught = fieldErrorsOf(() =>
        serialize({ intro, items: [validItem] })
      )
      expect(caught).toBeInstanceOf(SerializerFieldError)
      expect(caught?.fieldErrors.map((e) => e.path)).toEqual([
        ['intro', 'heading'],
        ['intro', 'description']
      ])
    }
  })

  it('requires the description even when the heading is set', () => {
    const caught = fieldErrorsOf(() =>
      serialize({ intro: { heading: 'FAQs' }, items: [validItem] })
    )
    expect(caught?.fieldErrors.map((e) => e.path)).toEqual([
      ['intro', 'description']
    ])
  })

  it('treats an emptied CKEditor description as missing', () => {
    for (const description of ['<p>&nbsp;</p>', '<br>', '<p></p>']) {
      const caught = fieldErrorsOf(() =>
        serialize({
          intro: { heading: 'FAQs', description },
          items: [validItem]
        })
      )
      expect(caught?.fieldErrors.map((e) => e.path)).toEqual([
        ['intro', 'description']
      ])
    }
  })

  it('omits the CTA attributes when no button is set', () => {
    const result = serialize({ intro: validIntro, items: [validItem] })

    expect(result).toContain(
      '<Faq intro={{"heading":"FAQs","description":"Common questions."}}>'
    )
    expect(result).not.toMatch(/cta\w+=/)
  })

  it('serializes a trimmed button with its flags', () => {
    const result = serialize({
      intro: validIntro,
      ctaText: '  Apply "now"  ',
      ctaLink: ' https://example.com/apply ',
      ctaExternal: true,
      ctaDocument: false,
      items: [validItem]
    })

    expect(result).toContain(
      ' ctaText="Apply &quot;now&quot;" ctaLink="https://example.com/apply" ctaExternal={true}>'
    )
    expect(result).not.toContain('ctaDocument')
  })

  it('serializes the document flag', () => {
    const result = serialize({
      intro: validIntro,
      ctaText: 'Guide',
      ctaLink: '/uploads/guide.pdf',
      ctaDocument: true,
      items: [validItem]
    })

    expect(result).toContain(
      ' ctaText="Guide" ctaLink="/uploads/guide.pdf" ctaDocument={true}>'
    )
  })

  it('rejects half a button and conflicting flags', () => {
    expect(
      fieldErrorsOf(() =>
        serialize({ intro: validIntro, ctaText: 'Go', items: [validItem] })
      )?.fieldErrors.map((e) => e.path)
    ).toEqual([['ctaLink']])
    expect(
      fieldErrorsOf(() =>
        serialize({ intro: validIntro, ctaLink: '/x/', items: [validItem] })
      )?.fieldErrors.map((e) => e.path)
    ).toEqual([['ctaText']])
    expect(
      fieldErrorsOf(() =>
        serialize({
          intro: validIntro,
          ctaText: 'Go',
          ctaLink: '/x/',
          ctaExternal: true,
          ctaDocument: true,
          items: [validItem]
        })
      )?.fieldErrors.map((e) => e.path)
    ).toEqual([['ctaDocument']])
  })

  it('treats a whitespace-only button as no button', () => {
    const result = serialize({
      intro: validIntro,
      ctaText: '   ',
      ctaLink: '  ',
      items: [validItem]
    })

    expect(result).not.toMatch(/cta\w+=/)
  })

  it('serializes multiple questions in order', () => {
    const result = serialize({
      intro: validIntro,
      items: [
        { ...validItem, question: 'First' },
        { ...validItem, question: 'Second' }
      ]
    })

    expect(result.indexOf('First')).toBeLessThan(result.indexOf('Second'))
  })

  it('escapes only the quote that would break a JSX attribute', () => {
    const result = serialize({
      intro: { heading: 'A & B', description: 'C' },
      items: [{ ...validItem, question: 'Is it "free" & <open>?' }]
    })

    expect(result).toContain('intro={{"heading":"A & B","description":"C"}}')
    expect(result).toContain('question="Is it &quot;free&quot; & <open>?"')
  })

  it('escapes MDX braces in the answer', () => {
    const result = serialize({
      intro: validIntro,
      items: [{ ...validItem, answer: 'Use {tokens} wisely.' }]
    })

    expect(result).toContain('\\{tokens\\}')
  })

  it('converts an HTML answer to markdown', () => {
    const result = serialize({
      intro: validIntro,
      items: [{ ...validItem, answer: '<p>Hello <strong>world</strong></p>' }]
    })

    expect(result).toContain('**world**')
    expect(result).not.toContain('<strong>')
  })

  it('throws when there are no questions', () => {
    expect(() => serialize({ intro: validIntro, items: [] })).toThrow(
      SerializerFieldError
    )
    expect(() => serialize({ intro: validIntro })).toThrow(SerializerFieldError)
  })

  it('reports every missing field across the block at once', () => {
    const caught = fieldErrorsOf(() =>
      serialize({
        ctaText: 'Go',
        items: [
          { question: '  ', answer: '' },
          { question: 'Fine', answer: '   ' }
        ]
      })
    )

    expect(caught).toBeInstanceOf(SerializerFieldError)
    expect(caught?.fieldErrors).toEqual([
      expect.objectContaining({ path: ['intro', 'heading'] }),
      expect.objectContaining({ path: ['intro', 'description'] }),
      expect.objectContaining({ path: ['ctaLink'] }),
      expect.objectContaining({ path: ['items', 0, 'question'] }),
      expect.objectContaining({ path: ['items', 0, 'answer'] }),
      expect.objectContaining({ path: ['items', 1, 'answer'] })
    ])
  })
})
