/**
 * Shared MDX utilities for Strapi lifecycle hooks.
 * Serializers and helpers used across page and summit-page.
 */

import fs from 'fs'
import prettier from 'prettier'
import * as yaml from 'js-yaml'
import matter from 'gray-matter'
import isHtml from 'is-html'
import TurndownService from 'turndown'
import type { Hero, HeroCta, MediaFile } from '../../types/shared/types'
import { generateBlurPlaceholder } from './imageBlurPlaceholder'

export type { Hero, HeroCta }

type MediaLike = {
  id?: number | string | null
  url?: string
  formats?: MediaFile['formats']
}

/** A media relation as a Strapi write or read can carry it. See {@link hasMediaValue}. */
export type MediaValue = MediaLike | number | string | undefined | null

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
  emDelimiter: '*'
})

// Preserve <u> (underline) - Turndown strips unknown tags by default
turndown.addRule('underline', {
  filter: 'u',
  replacement: (content) => `<u>${content}</u>`
})

// ── Constants ────────────────────────────────────────────────────────────────

// Locales live in their own module so that the content filename check can
// import them without this file's prettier, sharp and turndown chain.
// Re-exported here because most callers already read them from `./mdx`.
export { defaultLang, LOCALES } from './locales'

// ── Utility functions ────────────────────────────────────────────────────────

/** Derive log label from Strapi UID: 'api::foundation-page.foundation-page' -> 'foundation-page' */
export function uidToLogLabel(uid: string): string {
  const parts = uid.split('.')
  return parts[parts.length - 1] ?? uid
}

/**
 * Options for gray-matter stringify to output single-quoted YAML strings.
 * Uses a custom YAML engine with js-yaml's forceQuotes (gray-matter's
 * bundled js-yaml 3.x does not support this option).
 *
 * js-yaml 5 double-quotes whitespace-only strings. Dropping that rule keeps
 * them single-quoted, as js-yaml 4 wrote them, so exported files do not change.
 */
const YAML_QUOTE_OPTS: yaml.DumpOptions = {
  forceQuotes: true,
  quoteStyle: 'single',
  scalarStyleRules: Object.entries(yaml.DEFAULT_SCALAR_STYLE_RULES)
    .filter(([name]) => name !== 'doubleQuoteWhitespaceOnly')
    .map(([, rule]) => rule)
}

/**
 * js-yaml 4's default schema: the core schema plus timestamps, merge keys and
 * the binary, omap, pairs and set tags. Dates load as Date objects, and `yes`,
 * `no`, `on` and `off` stay strings (YAML11_SCHEMA would make them booleans).
 */
const YAML_PARSE_SCHEMA = yaml.CORE_SCHEMA.withTags(
  yaml.timestampTag,
  yaml.mergeTag,
  yaml.binaryTag,
  yaml.omapTag,
  yaml.pairsTag,
  yaml.setTag
)

export const MATTER_STRINGIFY_OPTIONS = {
  engines: {
    yaml: {
      parse: (input: string) =>
        yaml.load(input, { schema: YAML_PARSE_SCHEMA }) as Record<
          string,
          unknown
        >,
      // Every exported value loses its trailing newlines here, so no
      // frontmatter field can write one (INTORG-1333). A `<br>` stays: here
      // it may be plain text, and rich-text fields reach the frontmatter
      // through ckeditorFieldToParsedMarkdown, which already trims them.
      stringify: (data: object) =>
        yaml.dump(trimTrailingNewlinesDeep(data), YAML_QUOTE_OPTS)
    }
  }
} as Record<string, unknown>

// C0 controls other than tab. In a single-quoted scalar, LF fails Astro's YAML
// parser, every other one except CR fails gray-matter's js-yaml 3, and a lone
// CR survives into the parsed value. Tab is safe in both, so it is kept.
// eslint-disable-next-line no-control-regex -- intentionally matching C0 controls to fold them, not a typo
const YAML_UNSAFE_CONTROL_CHARS = /[\x00-\x08\x0A-\x1F]+/g

/**
 * Serializes a value as a YAML scalar: single-quoted string or 'null'.
 * Drops trailing newlines, then folds each run of C0 control characters
 * other than tab (line breaks included) into one space
 * and escapes internal single quotes per YAML spec ('').
 */
export function yamlSingleQuoteScalar(
  value: string | null | undefined
): string {
  if (value === null || value === undefined) return 'null'
  const oneLine = trimTrailingNewlines(String(value)).replace(
    YAML_UNSAFE_CONTROL_CHARS,
    ' '
  )
  return `'${oneLine.replace(/'/g, "''")}'`
}

/**
 * Serializes a multi-line string as a YAML literal block scalar (`|`), keyed by
 * `key` at `keyIndent` spaces. Every content line is indented two spaces deeper
 * so blank lines survive as real paragraph breaks (`\n\n`)
 */
export function yamlLiteralBlockScalar(
  key: string,
  value: string | null | undefined,
  keyIndent: number
): string | null {
  if (!value) return null
  const contentIndent = ' '.repeat(keyIndent + 2)
  const body = String(value)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => (line ? `${contentIndent}${line}` : line))
    .join('\n')
  return `${' '.repeat(keyIndent)}${key}: |\n${body}`
}

/**
 * True when a media relation field carries some value, whether or not it has
 * been populated yet. A document-service create/update payload (what
 * `registerDocumentValidation` middleware sees) can hold the raw upload ID
 * (the MDX sync sends one), an ID-only reference such as `{ id: 378 }` (a
 * valid REST body) or the full upload object (the admin sends one), so the
 * check can't rely on `.url`, which only a populated file is sure to have.
 * Use this for required-field validation; use `getImageUrl` once the
 * relation has actually been populated (e.g. MDX export via `findOne`).
 */
export function hasMediaValue(media: MediaValue): boolean {
  if (media == null) return false
  if (typeof media === 'number' || typeof media === 'string') return true
  return media.id != null || Boolean(media.url)
}

/**
 * Gets the resolved URL for a Strapi media field.
 * Pass `preferredFormat` to try a specific image format first (e.g. 'thumbnail'),
 * falling back to the original URL if that format is unavailable.
 */
export function getImageUrl(
  media: MediaLike | undefined | null,
  preferredFormat?: 'thumbnail' | 'small' | 'medium' | 'large'
): string | undefined {
  if (!media?.url) return undefined

  function resolve(url: string): string {
    if (url.startsWith('/uploads/')) {
      const uploadsBase = process.env.STRAPI_UPLOADS_BASE_URL
      return uploadsBase ? `${uploadsBase.replace(/\/$/, '')}${url}` : url
    }
    return url
  }

  if (preferredFormat && media.formats?.[preferredFormat]?.url) {
    return resolve(media.formats[preferredFormat].url)
  }

  return resolve(media.url)
}

export function htmlToMarkdown(html: string): string {
  if (!html) return ''
  return turndown.turndown(html.replace(/&nbsp;/gi, ' '))
}

// `is-html` treats any known HTML tag as proof a string is HTML — including
// a bare `<br/>`, which fields can legitimately carry as an intentional line
// break (see cms/src/admin/app.tsx). Strip it first, so that doesn't
// misclassify valid markdown and route it through htmlToMarkdown, mangling
// markdown syntax around it. Real HTML still has other tags to catch it.
export const INLINE_BREAK_TAG = /<br\s*\/?>/gi

export function looksLikeHtmlField(value: string): boolean {
  return isHtml(value.replace(INLINE_BREAK_TAG, ''))
}

/**
 * Converts a CKEditor field to markdown for content the MDX pipeline compiles
 * directly (MDX body text, or JSX children an Astro component slots in
 * as-is): converts only if the value looks like HTML, leaving markdown
 * untouched. A `<br/>` there already renders as a real line break, so it's
 * left alone — use `ckeditorFieldToParsedMarkdown` for a value some Astro
 * component instead feeds to `parseMarkdown`/`parseMarkdownInline` at render
 * time (frontmatter, or a JSX prop with no MDX-children fallback).
 */
export function ckeditorFieldToCompiledMarkdown(value: string): string {
  return trimTrailingLineBreaks(plainTextFieldToMarkdown(value))
}

/**
 * A plain-text field as markdown: converted only if HTML was pasted into it,
 * and trimmed. Unlike the CKEditor helpers it keeps a trailing `<br>` (unless
 * the value is HTML and is converted): in a
 * plain-text field it is what the editor typed, not a break CKEditor added,
 * so it is exported as before (INTORG-1333 review).
 */
export function plainTextFieldToMarkdown(value: string): string {
  return (looksLikeHtmlField(value) ? htmlToMarkdown(value) : value).trim()
}

/**
 * Same as `ckeditorFieldToCompiledMarkdown`, for a value that will be
 * re-parsed by `parseMarkdown`/`parseMarkdownInline` at render time instead
 * of compiled by the MDX pipeline — promotes a stray `<br/>` to a paragraph
 * break, since that renderer escapes raw HTML into literal text. Applies
 * inside table rows too: table line breaks aren't supported here.
 */
export function ckeditorFieldToParsedMarkdown(value: string): string {
  return ckeditorFieldToCompiledMarkdown(value)
    .replace(INLINE_BREAK_TAG, '\n\n')
    .trim()
}

// ── Text helpers ─────────────────────────────────────────────────────────────

/**
 * Strips surrounding straight or curly quotes from blockquote text.
 *
 * Presentation marks are owned by `Blockquote.astro` (CSS ::before/::after on
 * the MDX slot path, template wrap on the `quote` prop path). Exporting literal
 * curly quotes here caused doubled marks for CMS-synced MDX children.
 */
export function formatBlockquote(quote: string): string {
  return quote
    .trim()
    .replace(
      /^["\u2018\u2019\u201c\u201d]+|["\u2018\u2019\u201c\u201d]+$/gu,
      ''
    )
    .trim()
}

const BREAK_TAG = /^<br\s*\/?>$/i
const LINE_BREAK = /[\r\n]/

/**
 * `text` without its trailing `<br>` tag, or `text` as it is when it has none.
 * A tag escaped in Markdown (`\<br />`, after an odd number of backslashes)
 * is literal text on the page, not a break, so it stays.
 */
function removeTrailingBreakTag(text: string): string {
  // Look at the last tag only, so removing many tags stays linear.
  if (!text.endsWith('>')) return text
  const start = text.lastIndexOf('<')
  if (start < 0 || !BREAK_TAG.test(text.slice(start))) return text
  const before = text.slice(0, start)
  let backslashes = 0
  while (before[before.length - 1 - backslashes] === '\\') backslashes++
  return backslashes % 2 === 1 ? text : before
}

/**
 * Blocks whose fields are exported exactly as entered: a code sample may end
 * in a `<br />` or a blank line on purpose, and whitespace is valid code. The
 * export skips their trim and the save check skips their blank rule.
 */
export const VERBATIM_BLOCK_COMPONENTS: ReadonlySet<string> = new Set([
  'blocks.code-block'
])

/**
 * Removes the newlines an editor left at the end of a plain-text value, with
 * the whitespace around them. Exported, they render as a stray blank line. A
 * value that ends in spaces alone is returned unchanged, and so is a `<br>`:
 * in a plain-text field it is what the editor typed, so it is not removed.
 *
 * @example
 * trimTrailingNewlines('Apply now. \n\n') // → 'Apply now.'
 */
export function trimTrailingNewlines(value: string): string {
  const trimmed = value.trimEnd()
  return LINE_BREAK.test(value.slice(trimmed.length)) ? trimmed : value
}

/**
 * The rich-text form of {@link trimTrailingNewlines}: for a CKEditor field,
 * where a trailing `<br>` tag is a line break too. Removes trailing newlines
 * and `<br>` tags, in any mix, with the whitespace around them. Breaks inside
 * the value stay, and so does an escaped `\<br />`.
 *
 * @example
 * trimTrailingLineBreaks('Apply now.<br />\n\n') // → 'Apply now.'
 */
export function trimTrailingLineBreaks(value: string): string {
  let trimmed = value.trimEnd()
  const endsInBreak =
    LINE_BREAK.test(value.slice(trimmed.length)) ||
    removeTrailingBreakTag(trimmed) !== trimmed
  if (!endsInBreak) return value

  let previous: string
  do {
    previous = trimmed
    trimmed = removeTrailingBreakTag(trimmed).trimEnd()
  } while (trimmed !== previous)
  return trimmed
}

/**
 * True when a rich-text value exports as an empty string: nothing but
 * whitespace and `<br>` tags, or CKEditor HTML that converts to nothing
 * (`<p><br></p>`, `<p>&nbsp;</p>`). Judged by the export's own transform, so
 * the two can't disagree.
 */
export function isBlankRichText(value: string): boolean {
  return ckeditorFieldToCompiledMarkdown(value) === ''
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Returns a copy of `value` with {@link trimTrailingNewlines} applied to
 * every string in it, through plain objects and arrays. Other values (numbers,
 * dates, null) are kept as they are. The input is not changed.
 */
export function trimTrailingNewlinesDeep<T>(value: T): T {
  if (typeof value === 'string') return trimTrailingNewlines(value) as T
  if (Array.isArray(value)) {
    return value.map((item) => trimTrailingNewlinesDeep(item)) as T
  }
  if (!isPlainObject(value)) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      trimTrailingNewlinesDeep(item)
    ])
  ) as T
}

// ── Frontmatter helpers ──────────────────────────────────────────────────────

/**
 * Frontmatter for the `draft` checkbox: `{ draft: true }` when checked,
 * nothing otherwise. Leaving the key out when false keeps existing MDX files
 * unchanged; the site schema defaults a missing key to false.
 */
export function draftFrontmatter(draft: boolean | null | undefined): {
  draft?: true
} {
  return draft === true ? { draft: true } : {}
}

/**
 * Value to pass to {@link draftFrontmatter}.
 *
 * `true` and `false` are the checkbox. `null` and `undefined` mean the field
 * is not on this Strapi yet, or the sync has not written it. That is not an
 * uncheck: a `draft: true` already in the file stays, so a save cannot
 * publish a page the repo still marks as a draft (INTORG-1290).
 */
export function resolveDraft(
  stored: boolean | null | undefined,
  preserved: unknown
): boolean | null | undefined {
  if (typeof stored === 'boolean') return stored
  return preserved === true ? true : stored
}

/**
 * Read all existing frontmatter fields from an MDX file.
 * Strapi-managed fields will overwrite these when generating MDX.
 */
export function getPreservedFields(filepath: string): Record<string, unknown> {
  if (!fs.existsSync(filepath)) {
    return {}
  }

  try {
    const fileContent = fs.readFileSync(filepath, 'utf-8')
    const { data } = matter(fileContent)
    return data
  } catch {
    return {}
  }
}

/**
 * Generates a blur placeholder for a hero image and logs (rather than
 * throws) on failure — a missing/unsupported source must never block
 * publish, it just means that image renders without a blur-up placeholder.
 */
async function tryGenerateBlurPlaceholder(
  url: string
): Promise<string | undefined> {
  const result = await generateBlurPlaceholder(url)
  if (result instanceof Error) {
    console.warn(`⚠️  Skipping blur placeholder for ${url}: ${result.message}`)
    return undefined
  }
  return result
}

export async function heroFrontmatter(
  hero: Hero | undefined | null
): Promise<Record<string, unknown>> {
  const data: Record<string, unknown> = {}
  if (!hero) return data
  if (!hero.title?.trim()) throw new Error('Hero is missing required title')
  data.heroTitle = hero.title
  if (hero.description) {
    data.heroDescription = hero.description
  }
  const heroImage = getImageUrl(hero.media?.image)
  if (heroImage) {
    data.heroImage = heroImage
    if (hero.media?.alternativeText) {
      data.heroImageAlt = hero.media.alternativeText
    }
    const heroImageBlur = await tryGenerateBlurPlaceholder(heroImage)
    if (heroImageBlur) data.heroImageBlur = heroImageBlur
  }
  const heroImageMobile = getImageUrl(hero.backgroundImageMobile)
  if (heroImageMobile) {
    data.heroImageMobile = heroImageMobile
    if (hero.backgroundImageMobile?.alternativeText) {
      data.heroImageMobileAlt = hero.backgroundImageMobile.alternativeText
    }
    const heroImageMobileBlur =
      await tryGenerateBlurPlaceholder(heroImageMobile)
    if (heroImageMobileBlur) data.heroImageMobileBlur = heroImageMobileBlur
  }
  const cta = hero.hero_call_to_action
  if (cta) {
    if (!cta.text) throw new Error('Hero CTA is missing required text')
    if (!cta.link) throw new Error('Hero CTA is missing required link')
    data.heroCtas = [
      {
        text: cta.text!,
        link: cta.link!,
        ...(cta.style && cta.style !== 'primary' ? { style: cta.style } : {}),
        ...(cta.external ? { external: true } : {}),
        ...(cta.document ? { document: true } : {})
      }
    ]
  }
  return data
}

const PRETTIER_MDX_OPTIONS: prettier.Options = {
  parser: 'mdx',
  semi: false,
  singleQuote: true,
  trailingComma: 'none',
  proseWrap: 'preserve'
}

/**
 * Matches a `code={\`...\`}` JSX attribute as produced by the CodeBlock
 * serializer. `(?:\\.|[^\`\\])*` walks escaped chars (\\, \`, \${) as single
 * units so an escaped backtick never closes the match early.
 */
const CODE_BLOCK_ATTR_RE = /code=\{`(?:\\.|[^`\\])*`\}/g

/**
 * Formats MDX content with Prettier using the project's code style.
 * Returns the original content unchanged if formatting fails.
 *
 * Prettier's MDX parser treats `code={\`...\`}` as a live JS expression and
 * re-indents the template literal's contents as JavaScript source, which
 * destroys the verbatim formatting of embedded CodeBlock samples. Those
 * attributes are swapped for placeholders before formatting and restored
 * verbatim afterward.
 */
export async function formatMdx(content: string): Promise<string> {
  const codeBlockAttrs: string[] = []
  const protectedContent = content.replace(CODE_BLOCK_ATTR_RE, (match) => {
    const index = codeBlockAttrs.push(match) - 1
    return `code={__CODE_BLOCK_ATTR_${index}__}`
  })

  try {
    const formatted = await prettier.format(
      protectedContent,
      PRETTIER_MDX_OPTIONS
    )
    return formatted.replace(
      /code=\{__CODE_BLOCK_ATTR_(\d+)__\}/g,
      (_match, index) => codeBlockAttrs[Number(index)]!
    )
  } catch (error) {
    console.warn('prettier formatting failed, writing unformatted MDX:', error)
    return content
  }
}
