import type { Page } from '@playwright/test'

/**
 * Smallest space between text and the viewport edge on mobile: the
 * `--spacing-lg` token (16px) that page containers use as side padding.
 */
export const MOBILE_SIDE_GUTTER_PX = 16

/**
 * Pixels the page content is wider than the viewport. 0 means it fits.
 * `html` and `body` use `overflow-x: clip`, so the page never scrolls
 * sideways and `documentElement.scrollWidth` always equals the viewport.
 * Too-wide content is cut off instead. `body.scrollWidth` still reports it.
 */
export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.body.scrollWidth - window.innerWidth)
}

/**
 * Components whose text may run past the gutter on purpose. A carousel clips
 * its track with `overflow-x: hidden`, so its items reach the screen edge.
 */
export const GUTTER_EXEMPT_COMPONENTS = ['LogoCarousel']

/**
 * Visible text blocks in `main` that sit closer than `gutterPx` to either
 * side of the viewport. Two kinds of text are skipped:
 * - text inside a horizontal scroller (`overflow-x: auto | scroll`, such as a
 *   wide table), where the edge belongs to the scroller, not to the page;
 * - text inside a component in `GUTTER_EXEMPT_COMPONENTS`.
 * An ancestor with `overflow: hidden` gives no exemption: clipped text that
 * touches the edge is still a layout bug.
 * Returns one line per offender, so a failure names the element.
 */
export async function textOutsideGutter(
  page: Page,
  gutterPx: number = MOBILE_SIDE_GUTTER_PX
): Promise<string[]> {
  return page.evaluate(
    ({ gutter, exemptComponents }) => {
      const SCROLLING_OVERFLOW = new Set(['auto', 'scroll'])
      const exemptSelector = exemptComponents
        .map((name) => `[data-component="${name}"]`)
        .join(', ')

      const isInsideScroller = (element: Element): boolean => {
        for (
          let parent = element.parentElement;
          parent && parent !== document.body;
          parent = parent.parentElement
        ) {
          if (SCROLLING_OVERFLOW.has(getComputedStyle(parent).overflowX)) {
            return true
          }
        }
        return false
      }

      const offenders: string[] = []
      for (const element of document.querySelectorAll(
        'main :is(p, h1, h2, h3, h4, li)'
      )) {
        const text = element.textContent?.trim() ?? ''
        const box = element.getBoundingClientRect()
        if (!text || box.width === 0 || box.height === 0) continue
        if (getComputedStyle(element).visibility === 'hidden') continue
        if (exemptSelector && element.closest(exemptSelector)) continue
        if (isInsideScroller(element)) continue

        const left = Math.round(box.left)
        const right = Math.round(window.innerWidth - box.right)
        if (left >= gutter && right >= gutter) continue
        offenders.push(
          `<${element.tagName.toLowerCase()}> left ${left}px, right ${right}px: "${text.slice(0, 40)}"`
        )
      }
      return offenders
    },
    { gutter: gutterPx, exemptComponents: GUTTER_EXEMPT_COMPONENTS }
  )
}
