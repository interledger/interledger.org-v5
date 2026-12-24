import { describe, it, expect } from 'vitest'
import matter from 'gray-matter'
import {
  MATTER_STRINGIFY_OPTIONS,
  ckeditorFieldToCompiledMarkdown,
  ckeditorFieldToParsedMarkdown,
  formatBlockquote,
  formatMdx,
  hasMediaValue,
  looksLikeHtmlField,
  trimTrailingLineBreaks,
  trimTrailingNewlines,
  trimTrailingNewlinesDeep,
  isBlankRichText,
  plainTextFieldToMarkdown,
  yamlSingleQuoteScalar
} from './mdx'
import { serialize as serializeCtaStrip } from '../serializers/blocks/cta-strip.serializer'
import { serialize as serializeQuote } from '../serializers/blocks/quote.serializer'
import { serialize as serializeCalloutText } from '../serializers/blocks/callout-text.serializer'
import { serialize as serializeSplitLayout } from '../serializers/blocks/split-layout.serializer'
import { serialize as serializeBlockquote } from '../serializers/blocks/blockquote.serializer'

describe('looksLikeHtmlField', () => {
  it('is false for markdown that only carries an intentional <br/>', () => {
    // Regression: this string is a valid GFM table whose only HTML is one
    // intentional <br/> (e.g. a table-cell line break from
    // cms/src/admin/app.tsx). A plain isHtml() check would see that <br/>,
    // conclude the whole string is HTML, and send it through htmlToMarkdown
    // — which parses it as HTML and treats the `| a | b |` pipes as literal
    // text instead of a table, corrupting it.
    expect(
      looksLikeHtmlField('| a<br/>b | c |\n| --- | --- |\n| d | e |')
    ).toBe(false)
  })

  it('is true for a genuine HTML blob that also contains other tags', () => {
    expect(looksLikeHtmlField('<p>hello<br/>world</p>')).toBe(true)
  })
})

describe('ckeditorFieldToCompiledMarkdown', () => {
  it('leaves a table with an intentional <br/> untouched, trimmed', () => {
    const markdown = ' | a<br/>b | c |\n| --- | --- |\n| d | e | '
    expect(ckeditorFieldToCompiledMarkdown(markdown)).toBe(
      '| a<br/>b | c |\n| --- | --- |\n| d | e |'
    )
  })

  it('still converts a genuine HTML field', () => {
    expect(ckeditorFieldToCompiledMarkdown('<p>hello<br/>world</p>')).toBe(
      'hello  \nworld'
    )
  })

  it('drops a trailing <br/> from a CKEditor field and keeps an inner one', () => {
    expect(ckeditorFieldToCompiledMarkdown('one<br/>two<br />\n')).toBe(
      'one<br/>two'
    )
  })
})

describe('ckeditorFieldToParsedMarkdown', () => {
  it('promotes a stray <br/> to a paragraph break', () => {
    expect(ckeditorFieldToParsedMarkdown('line one<br/>line two')).toBe(
      'line one\n\nline two'
    )
  })

  it('promotes a <br/> inside a table row too — table line breaks are not supported here', () => {
    const markdown = '| a<br/>b | c |\n| --- | --- |\n| d | e |'
    expect(ckeditorFieldToParsedMarkdown(markdown)).toBe(
      '| a\n\nb | c |\n| --- | --- |\n| d | e |'
    )
  })

  it('still converts a genuine HTML field, with no literal <br/> left to promote', () => {
    expect(ckeditorFieldToParsedMarkdown('<p>hello<br/>world</p>')).toBe(
      'hello  \nworld'
    )
  })
})

describe('formatBlockquote', () => {
  it('returns plain text without wrapping curly quotes', () => {
    expect(formatBlockquote('Money should move like data.')).toBe(
      'Money should move like data.'
    )
  })

  it('strips surrounding straight and curly quotes', () => {
    expect(formatBlockquote('"quoted"')).toBe('quoted')
    expect(formatBlockquote('“curly”')).toBe('curly')
    expect(formatBlockquote('‘single’')).toBe('single')
  })

  it('trims whitespace', () => {
    expect(formatBlockquote('  spaced  ')).toBe('spaced')
  })
})

describe('formatMdx', () => {
  it('preserves indentation inside a CodeBlock code attribute', async () => {
    const content = [
      '---',
      "title: 'test'",
      '---',
      '',
      '<CodeBlock language="javascript" code={`function fetchTags() {',
      '  if (true) {',
      '    return []',
      '  }',
      '}',
      '`} />',
      ''
    ].join('\n')

    const result = await formatMdx(content)

    expect(result).toContain('  if (true) {')
    expect(result).toContain('    return []')
  })

  it('preserves blank lines inside a CodeBlock code attribute', async () => {
    const content = [
      '---',
      "title: 'test'",
      '---',
      '',
      '<CodeBlock language="javascript" code={`const a = 1',
      '',
      'const b = 2',
      '`} />',
      ''
    ].join('\n')

    const result = await formatMdx(content)

    expect(result).toContain('const a = 1\n\nconst b = 2')
  })

  it('still formats the surrounding MDX normally', async () => {
    const content = [
      '---',
      "title: 'test'",
      '---',
      '',
      '<CodeBlock language="javascript" code={`const a = 1',
      '`} />',
      '',
      '<Paragraph>',
      '',
      'Hello world.',
      '',
      '</Paragraph>',
      ''
    ].join('\n')

    const result = await formatMdx(content)

    expect(result).toContain('Hello world.')
  })

  it('does not wrap a CtaStrip description (INTORG-1188)', async () => {
    // Regression: Prettier's MDX printer wraps JSX children text at
    // printWidth and ignores proseWrap entirely when that text sits flush
    // against the tags. cta-strip.serializer.ts separates the description
    // from <CtaStrip> with a blank line so Prettier treats it as a real
    // paragraph instead, where proseWrap is honored.
    const description =
      'Interledger brings together people across technology, policy, ' +
      'research, education, and advocacy to make financial systems open, ' +
      'connected, and accessible to all.'
    const ctaStrip = serializeCtaStrip({
      heading: 'The People Behind the Work',
      primaryButtonText: 'Meet the Team',
      primaryButtonLink: '/team',
      description
    })
    const content = ['---', "title: 'test'", '---', '', ctaStrip, ''].join('\n')

    const result = await formatMdx(content)

    expect(result).toContain(description)
  })

  it('does not wrap prose for any tag-adjacent JSX-children serializer (INTORG-1188)', async () => {
    // Regression (INTORG-1188): Prettier wraps JSX children text flush
    // against tags regardless of proseWrap. Checked per serializer, not
    // just once, since each has a different shape and could regress independently.
    const prose =
      'Interledger brings together people across technology, policy, ' +
      'research, education, and advocacy to make financial systems open, ' +
      'connected, and accessible to all.'

    const cases: Array<[string, () => string]> = [
      [
        'CtaStrip',
        () =>
          serializeCtaStrip({
            heading: 'The People Behind the Work',
            primaryButtonText: 'Meet the Team',
            primaryButtonLink: '/team',
            description: prose
          })
      ],
      ['Quote', () => serializeQuote({ quote: prose })],
      ['CalloutText', () => serializeCalloutText({ content: prose })],
      [
        'SplitLayout',
        () =>
          serializeSplitLayout({
            media: { image: { url: '/uploads/education_grant.jpg' } },
            content: prose
          })
      ],
      ['Blockquote', () => serializeBlockquote({ quote: prose })]
    ]

    for (const [name, serialize] of cases) {
      const content = ['---', "title: 'test'", '---', '', serialize(), ''].join(
        '\n'
      )

      const result = await formatMdx(content)

      expect(result, `${name} wrapped its prose`).toContain(prose)
    }
  })
})

describe('MATTER_STRINGIFY_OPTIONS', () => {
  it('single-quotes every string value', () => {
    const out = matter.stringify(
      '',
      { title: "It's here", tag: 'x' },
      MATTER_STRINGIFY_OPTIONS
    )
    expect(out).toContain("title: 'It''s here'\ntag: 'x'\n")
  })

  it('single-quotes whitespace-only values', () => {
    const out = matter.stringify(
      '',
      { one: ' ', three: '   ' },
      MATTER_STRINGIFY_OPTIONS
    )
    expect(out).toContain("one: ' '\nthree: '   '\n")
  })

  it('parses yes, no, on and off as strings', () => {
    const { data } = matter(
      '---\na: yes\nb: No\nc: on\nd: off\n---\n',
      MATTER_STRINGIFY_OPTIONS
    )
    expect(data).toEqual({ a: 'yes', b: 'No', c: 'on', d: 'off' })
  })

  it('drops trailing newlines from every string value, nested too', () => {
    const out = matter.stringify(
      '',
      {
        heroDescription: 'Apply now.\n',
        description: 'Explore their work.\n\n',
        faqs: [{ question: 'Who?\n' }]
      },
      MATTER_STRINGIFY_OPTIONS
    )
    expect(out).toContain(
      "heroDescription: 'Apply now.'\ndescription: 'Explore their work.'\n"
    )
    expect(out).toContain("- question: 'Who?'\n")
  })

  it('keeps a trailing <br> in a plain value', () => {
    const out = matter.stringify(
      '',
      { title: 'Use of <br>\n' },
      MATTER_STRINGIFY_OPTIONS
    )
    expect(out).toContain("title: 'Use of <br>'\n")
  })

  it('parses dates as Date objects', () => {
    const { data } = matter(
      '---\ndate: 2023-09-12\n---\n',
      MATTER_STRINGIFY_OPTIONS
    )
    expect(data.date).toBeInstanceOf(Date)
  })
})

describe('yamlSingleQuoteScalar', () => {
  it.each([
    ['gig workers.\n', "'gig workers.'"],
    ['gig workers.\r\n\n', "'gig workers.'"],
    ['Use of <br>\n', "'Use of <br>'"],
    ['a\nb', "'a b'"],
    ['a\r\nb', "'a b'"],
    ['a\rb', "'a b'"],
    ['a\n\nb', "'a b'"],
    ['a\vb', "'a b'"],
    ['a\tb', "'a\tb'"],
    ["It's", "'It''s'"],
    [null, 'null'],
    [undefined, 'null']
  ])('serializes %j as %j', (value, expected) => {
    expect(yamlSingleQuoteScalar(value)).toBe(expected)
  })
})

describe('trimTrailingLineBreaks', () => {
  it.each([
    ['text\n', 'text'],
    ['text\r\n', 'text'],
    ['text\n\n\n', 'text'],
    ['text \n ', 'text'],
    ['text<br>', 'text'],
    ['text<br/>', 'text'],
    ['text<BR />', 'text'],
    ['text<br />\n<br/>\n', 'text'],
    ['one\ntwo<br/>three\n', 'one\ntwo<br/>three'],
    ['  leading kept\n', '  leading kept'],
    ['trailing space kept ', 'trailing space kept '],
    ['Use \\<br />', 'Use \\<br />'],
    ['Use \\<br />\n', 'Use \\<br />'],
    ['Use \\<br /><br />', 'Use \\<br />'],
    ['path\\\\<br />', 'path\\\\'],
    ['   ', '   '],
    ['\n<br/>\n', ''],
    ['', '']
  ])('trims %j to %j', (value, expected) => {
    expect(trimTrailingLineBreaks(value)).toBe(expected)
  })
})

describe('trimTrailingLineBreaks on long runs', () => {
  it('removes thousands of trailing tags quickly', () => {
    const value = `text${'<br />'.repeat(20_000)}`
    const started = performance.now()
    expect(trimTrailingLineBreaks(value)).toBe('text')
    expect(performance.now() - started).toBeLessThan(200)
  })
})

describe('trimTrailingNewlines', () => {
  it.each([
    ['text\n', 'text'],
    ['text\r\n', 'text'],
    ['text \n\n ', 'text'],
    ['one\ntwo\n', 'one\ntwo'],
    ['Use of <br>', 'Use of <br>'],
    ['Use of <br>\n', 'Use of <br>'],
    ['trailing space kept ', 'trailing space kept '],
    ['\n\n', ''],
    ['', '']
  ])('trims %j to %j', (value, expected) => {
    expect(trimTrailingNewlines(value)).toBe(expected)
  })
})

describe('isBlankRichText', () => {
  it.each([
    ['', true],
    [' \n ', true],
    ['<br />\n<br>', true],
    ['\\<br />', false],
    ['text<br />', false],
    ['<p><br></p>', true],
    ['<p>&nbsp;</p>', true],
    ['<p>text</p>', false]
  ])('%j → %s', (value, expected) => {
    expect(isBlankRichText(value)).toBe(expected)
  })
})

describe('plainTextFieldToMarkdown', () => {
  it('keeps a trailing <br> as text and trims', () => {
    expect(plainTextFieldToMarkdown(' Use of <br>\n')).toBe('Use of <br>')
  })

  it('converts pasted HTML', () => {
    expect(plainTextFieldToMarkdown('<p>hello</p>')).toBe('hello')
  })
})

describe('trimTrailingNewlinesDeep', () => {
  it('trims strings in nested objects and arrays, and keeps <br> tags', () => {
    expect(
      trimTrailingNewlinesDeep({
        title: 'Title\n',
        cards: [{ body: 'Body<br/>' }, 'Item\n']
      })
    ).toEqual({ title: 'Title', cards: [{ body: 'Body<br/>' }, 'Item'] })
  })

  it('keeps non-string values as they are', () => {
    const date = new Date('2026-01-01')
    expect(
      trimTrailingNewlinesDeep({ n: 1, flag: true, empty: null, date })
    ).toEqual({ n: 1, flag: true, empty: null, date })
    expect(trimTrailingNewlinesDeep({ date }).date).toBe(date)
  })

  it('does not change its input', () => {
    const input = { description: 'Text\n', items: ['a\n'] }
    trimTrailingNewlinesDeep(input)
    expect(input).toEqual({ description: 'Text\n', items: ['a\n'] })
  })
})

describe('hasMediaValue', () => {
  // Every shape a media relation takes in a Strapi write (raw id, id-only
  // reference, upload object) or after population on read.
  it.each([
    ['an upload id', 378],
    ['a string id', '378'],
    ['an id-only reference', { id: 378 }],
    ['an upload object', { id: 378, url: '/uploads/feature.jpg' }],
    ['a populated file without an id', { url: '/uploads/feature.jpg' }]
  ])('is true for %s', (_case, media) => {
    expect(hasMediaValue(media)).toBe(true)
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty object', {}],
    ['an object with an empty url', { url: '' }]
  ])('is false for %s', (_case, media) => {
    expect(hasMediaValue(media)).toBe(false)
  })
})
