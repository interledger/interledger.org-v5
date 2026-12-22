import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The pinned-column scroll behaviour (INTORG-1024, INTORG-1215, INTORG-1477)
 * lives in faq-accordion.ts but only switches on when the markup carries
 * `data-faq-split` (the section) and `data-faq-hold-position` (the
 * accordion). Without them every unit test still passes while the page
 * jumps again, so these checks pin the markup to the script.
 */
const COMPONENTS = path.resolve(import.meta.dirname, '../components')
const read = (file: string) => readFileSync(path.join(COMPONENTS, file), 'utf8')
const script = readFileSync(
  path.resolve(import.meta.dirname, 'faq-accordion.ts'),
  'utf8'
)

describe('FAQ split markup', () => {
  const split = read('shared/FaqSplitSection.astro')

  it('marks the section the script measures the sticky column from', () => {
    expect(script).toContain("'[data-faq-split]'")
    expect(split).toMatch(/<section[^>]*\sdata-faq-split[\s>]/)
  })

  it('opts the accordion into holding position', () => {
    expect(script).toContain("HOLD_KEY = 'faqHoldPosition'")
    expect(split).toMatch(/data-faq-accordion\s+data-faq-hold-position="true"/)
  })

  it.each(['blocks/Faq.astro', 'grant/GrantFaqSection.astro'])(
    '%s renders through FaqSplitSection',
    (file) => {
      expect(read(file)).toContain('<FaqSplitSection')
    }
  )
})
