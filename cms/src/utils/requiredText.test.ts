import { describe, it, expect } from 'vitest'
import {
  BLANK_REQUIRED_TEXT_MESSAGE,
  validateRequiredTextInDocumentData
} from '@/utils'
import { getSchemaModel as getModel } from '../testing/schemaModels'

const BLOG = 'api::foundation-blog-post.foundation-blog-post'
const PAGE = 'api::foundation-page.foundation-page'

function validate(uid: string, data: Record<string, unknown>) {
  return validateRequiredTextInDocumentData(data, getModel(uid), getModel)
}

async function errorPaths(uid: string, data: Record<string, unknown>) {
  const err = await validate(uid, data)
  return (
    err?.details as { errors?: { path: string[] }[] } | undefined
  )?.errors?.map((e) => e.path.join('.'))
}

describe('validateRequiredTextInDocumentData', () => {
  it('rejects a required plain field that holds only a line break', async () => {
    const err = await validate(BLOG, { title: 'Post', description: '\n' })

    expect(err?.message).toBe(BLANK_REQUIRED_TEXT_MESSAGE)
    expect(
      await errorPaths(BLOG, { title: 'Post', description: '\n' })
    ).toEqual(['description'])
  })

  it('rejects spaces only in a required plain field', async () => {
    expect(await errorPaths(BLOG, { title: '   ' })).toEqual(['title'])
  })

  it('rejects CKEditor HTML that exports empty', async () => {
    expect(
      await errorPaths(PAGE, {
        content: [{ __component: 'blocks.paragraph', content: '<p><br></p>' }]
      })
    ).toEqual(['content.0.content'])
  })

  it('accepts text, and an optional field that is blank', async () => {
    expect(
      await validate(PAGE, {
        title: 'Page',
        description: 'About us.\n',
        hero: { title: 'Hero', description: '\n' }
      })
    ).toBeUndefined()
  })

  it('keeps a <br> in a plain field as text', async () => {
    expect(
      await validate(BLOG, { title: '<br>', description: 'Text.' })
    ).toBeUndefined()
  })

  it('rejects a required rich-text field that holds only <br> tags, at any depth', async () => {
    expect(
      await errorPaths(PAGE, {
        content: [
          { __component: 'blocks.paragraph', content: 'Kept.' },
          { __component: 'blocks.paragraph', content: '<br />\n<br>' },
          {
            __component: 'blocks.faq',
            items: [{ question: 'Who?', answer: '<br />' }]
          }
        ]
      })
    ).toEqual(['content.1.content', 'content.2.items.0.answer'])
  })

  it('accepts an escaped \\<br /> in rich text, which is literal text', async () => {
    expect(
      await validate(PAGE, {
        content: [{ __component: 'blocks.paragraph', content: '\\<br />' }]
      })
    ).toBeUndefined()
  })

  it('leaves a field shown under a condition to its block', async () => {
    // A Disclaimer hides textContent; a stale value there must not block the save.
    expect(
      await validate('api::report.report', {
        content: [
          {
            __component: 'blocks.report-section',
            heading: 'Notes',
            reportText: [
              {
                textType: 'Disclaimer',
                textContent: '\n',
                textDisclaimer: 'For information only.'
              }
            ]
          }
        ]
      })
    ).toBeUndefined()
  })

  it('leaves everything inside a conditional component to its block', async () => {
    const reportWith = (textType: string) => ({
      content: [
        {
          __component: 'blocks.report-section',
          heading: 'Downloads',
          reportText: [
            {
              textType,
              textContent: 'Kept.',
              buttonCta: { text: '\n', link: '/reports/full.pdf' }
            }
          ]
        }
      ]
    })
    // buttonCta shows only for a Button item, and its text has no condition
    // of its own. Hidden, the export ignores it; shown, the report serializer
    // rejects a blank button text (validateButtonCta).
    expect(
      await validate('api::report.report', reportWith('Paragraph'))
    ).toBeUndefined()
    expect(
      await validate('api::report.report', reportWith('Button'))
    ).toBeUndefined()
  })

  it('keeps a code block exactly as entered, whitespace included', async () => {
    expect(
      await errorPaths(PAGE, {
        content: [
          { __component: 'blocks.code-block', code: '\n', language: 'html' },
          { __component: 'blocks.paragraph', content: '\n' }
        ]
      })
    ).toEqual(['content.1.content'])
  })

  it('checks only the fields the data carries', async () => {
    expect(await validate(BLOG, { featured: true })).toBeUndefined()
  })

  it('skips data without a schema', async () => {
    expect(
      await validateRequiredTextInDocumentData(
        { description: '\n' },
        undefined,
        getModel
      )
    ).toBeUndefined()
  })
})
