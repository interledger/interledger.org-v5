import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  closeFaqPanel,
  faqAccordionGroupName,
  handleFaqItemClick,
  initFaqAccordion,
  initFaqSplitSticky,
  openFaqPanel,
  holdPositionScrollY,
  keepQuestionReadable,
  questionScrollDestination,
  scrollQuestionIntoView,
  stickyColumnFits,
  stickyUpwardRoom
} from './faq-accordion'

type FakePanel = {
  dataset: Record<string, string | undefined>
  style: { transition: string }
  offsetHeight: number
  addEventListener: ReturnType<typeof vi.fn>
  removeEventListener: ReturnType<typeof vi.fn>
}

type FakeSummary = {
  addEventListener: ReturnType<typeof vi.fn>
}

type FakeItem = {
  open: boolean
  dataset: Record<string, string | undefined>
  scrollIntoView: ReturnType<typeof vi.fn>
  removeAttribute: ReturnType<typeof vi.fn>
  getBoundingClientRect: () => { top: number; bottom?: number }
  querySelector: (selector: string) => FakePanel | FakeSummary | null
  closest?: (selector: string) => unknown
}

function makeItem(open = false): {
  item: FakeItem
  panel: FakePanel
  summary: FakeSummary
} {
  const panel: FakePanel = {
    dataset: {},
    style: { transition: '' },
    offsetHeight: 0,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }
  const summary: FakeSummary = {
    addEventListener: vi.fn()
  }
  const item: FakeItem = {
    open,
    dataset: {},
    scrollIntoView: vi.fn(),
    removeAttribute: vi.fn(),
    getBoundingClientRect: () => ({ top: 400 }),
    closest: () => null,
    querySelector: (selector: string) => {
      if (selector === '[data-faq-panel]') return panel
      if (selector === 'summary') return summary
      return null
    }
  }
  return { item, panel, summary }
}

function stubMatchMedia(
  reduceOrOptions: boolean | { reduce?: boolean; desktop?: boolean }
) {
  const reduce =
    typeof reduceOrOptions === 'boolean'
      ? reduceOrOptions
      : Boolean(reduceOrOptions.reduce)
  const desktop =
    typeof reduceOrOptions === 'boolean'
      ? false
      : Boolean(reduceOrOptions.desktop)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches:
      (reduce && query.includes('reduce')) ||
      (desktop && query.includes('1200')),
    addEventListener() {},
    removeEventListener() {}
  }))
}

describe('faqAccordionGroupName', () => {
  it('returns a unique faq-prefixed name per call', () => {
    const first = faqAccordionGroupName()
    const second = faqAccordionGroupName()
    expect(first).toMatch(/^faq-/)
    expect(second).toMatch(/^faq-/)
    expect(first).not.toBe(second)
  })
})

describe('questionScrollDestination', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('aligns the question top to the header using scroll-margin', () => {
    vi.stubGlobal('scrollY', 200)
    vi.stubGlobal('getComputedStyle', () => ({ scrollMarginTop: '76px' }))
    const item = { getBoundingClientRect: () => ({ top: 120 }) }
    expect(questionScrollDestination(item as HTMLElement)).toBe(200 + 120 - 76)
  })
})

describe('handleFaqItemClick', () => {
  beforeEach(() => {
    stubMatchMedia(true)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete (globalThis as { __siteLenis?: unknown }).__siteLenis
  })

  it('opens the item, closes expanded siblings, and scrolls the opened item', () => {
    const a = makeItem(true)
    a.item.dataset.faqExpanded = 'true'
    a.panel.dataset.open = 'true'
    const b = makeItem(false)

    handleFaqItemClick(
      b.item as unknown as HTMLDetailsElement,
      [a.item, b.item] as unknown as HTMLDetailsElement[]
    )

    expect(a.item.open).toBe(false)
    expect(a.item.dataset.faqExpanded).toBe('false')
    expect(a.panel.dataset.open).toBeUndefined()
    expect(b.item.open).toBe(true)
    expect(b.item.dataset.faqExpanded).toBe('true')
    expect(b.panel.dataset.open).toBe('true')
    expect(b.item.scrollIntoView).toHaveBeenCalledWith({ block: 'start' })
    expect(a.item.scrollIntoView).not.toHaveBeenCalled()
  })

  it('snaps the opened question under the header', () => {
    stubMatchMedia(false)
    const scrollTo = vi.fn()
    vi.stubGlobal('__siteLenis', { scrollTo })
    vi.stubGlobal('scrollY', 0)
    vi.stubGlobal('getComputedStyle', () => ({ scrollMarginTop: '76px' }))

    const { item } = makeItem(false)
    item.getBoundingClientRect = () => ({ top: 500 })

    scrollQuestionIntoView(item as unknown as HTMLElement)

    expect(scrollTo).toHaveBeenCalledOnce()
    expect(scrollTo).toHaveBeenCalledWith(500 - 76, { immediate: true })
    expect(item.scrollIntoView).not.toHaveBeenCalled()
  })

  it('falls back to window.scrollTo when Lenis is not running', () => {
    stubMatchMedia(false)
    const windowScrollTo = vi.fn()
    vi.stubGlobal('scrollTo', windowScrollTo)
    vi.stubGlobal('scrollY', 100)
    vi.stubGlobal('getComputedStyle', () => ({ scrollMarginTop: '70px' }))

    const { item } = makeItem(false)
    item.getBoundingClientRect = () => ({ top: 400 })

    scrollQuestionIntoView(item as unknown as HTMLElement)

    expect(windowScrollTo).toHaveBeenCalledWith({
      top: 100 + 400 - 70,
      behavior: 'instant'
    })
    expect(item.scrollIntoView).not.toHaveBeenCalled()
  })

  it('closes a sibling instantly and snaps the opened question under the header', () => {
    stubMatchMedia(false)
    const scrollTo = vi.fn()
    vi.stubGlobal('__siteLenis', { scrollTo })
    vi.stubGlobal('scrollY', 400)
    vi.stubGlobal('getComputedStyle', () => ({ scrollMarginTop: '76px' }))
    vi.stubGlobal('requestAnimationFrame', vi.fn())

    const a = makeItem(true)
    a.item.dataset.faqExpanded = 'true'
    a.panel.dataset.open = 'true'
    const b = makeItem(false)
    b.item.getBoundingClientRect = () => ({
      top: a.item.open ? 500 : 300
    })

    handleFaqItemClick(
      b.item as unknown as HTMLDetailsElement,
      [a.item, b.item] as unknown as HTMLDetailsElement[]
    )

    expect(a.item.open).toBe(false)
    expect(a.panel.addEventListener).not.toHaveBeenCalled()
    expect(a.panel.style.transition).toBe('')
    expect(scrollTo).toHaveBeenCalledOnce()
    expect(scrollTo).toHaveBeenCalledWith(400 + 300 - 76, { immediate: true })
  })

  it('does not snap the last question under the header', () => {
    stubMatchMedia(false)
    const scrollTo = vi.fn()
    vi.stubGlobal('__siteLenis', { scrollTo })
    vi.stubGlobal('requestAnimationFrame', vi.fn())

    const a = makeItem(true)
    a.item.dataset.faqExpanded = 'true'
    a.panel.dataset.open = 'true'
    const b = makeItem(false)
    const accordion = {
      dataset: {} as Record<string, string | undefined>,
      querySelectorAll: (selector: string) =>
        selector === '[data-faq-item]' ? [a.item, b.item] : []
    }
    b.item.closest = (selector: string) =>
      selector === '[data-faq-accordion]' ? accordion : null

    handleFaqItemClick(
      b.item as unknown as HTMLDetailsElement,
      [a.item, b.item] as unknown as HTMLDetailsElement[]
    )

    expect(b.item.open).toBe(true)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(b.item.scrollIntoView).not.toHaveBeenCalled()
  })

  it('keeps a visible question still on a desktop FAQ split', () => {
    stubMatchMedia({ desktop: true })
    const scrollTo = vi.fn()
    vi.stubGlobal('__siteLenis', { scrollTo })
    vi.stubGlobal('requestAnimationFrame', vi.fn())
    vi.stubGlobal('innerHeight', 900)
    vi.stubGlobal('getComputedStyle', () => ({ scrollMarginTop: '76px' }))

    const a = makeItem(true)
    a.item.dataset.faqExpanded = 'true'
    a.panel.dataset.open = 'true'
    const b = makeItem(false)
    b.item.getBoundingClientRect = () => ({ top: 400, bottom: 460 })
    const accordion = {
      dataset: { faqHoldPosition: 'true' },
      querySelectorAll: () => []
    }
    const closest = (selector: string) =>
      selector === '[data-faq-accordion]' ? accordion : null
    a.item.closest = closest
    b.item.closest = closest

    handleFaqItemClick(
      b.item as unknown as HTMLDetailsElement,
      [a.item, b.item] as unknown as HTMLDetailsElement[]
    )

    expect(b.item.open).toBe(true)
    expect(a.item.open).toBe(false)
    expect(a.panel.addEventListener).not.toHaveBeenCalled()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(b.item.scrollIntoView).not.toHaveBeenCalled()
  })

  it('still scrolls to the question below the desktop breakpoint', () => {
    stubMatchMedia({ reduce: true })
    const b = makeItem(false)
    const accordion = {
      dataset: { faqHoldPosition: 'true' },
      querySelectorAll: () => []
    }
    b.item.closest = (selector: string) =>
      selector === '[data-faq-accordion]' ? accordion : null

    handleFaqItemClick(
      b.item as unknown as HTMLDetailsElement,
      [b.item] as unknown as HTMLDetailsElement[]
    )

    expect(b.item.scrollIntoView).toHaveBeenCalledWith({ block: 'start' })
  })

  it('stops the lift at the page top, then clears the header if it still can', () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('__siteLenis', { scrollTo })
    vi.stubGlobal('scrollY', 60)
    vi.stubGlobal('innerHeight', 900)
    vi.stubGlobal('getComputedStyle', () => ({ scrollMarginTop: '80px' }))

    const item = makeItem(false).item
    // Closing the answer above would need 300px. Only 60px of document is left.
    item.getBoundingClientRect = () => ({ top: 40, bottom: 100 })

    keepQuestionReadable(item as unknown as HTMLElement, 340)

    expect(scrollTo).toHaveBeenCalledOnce()
    expect(scrollTo).toHaveBeenCalledWith(0, { immediate: true })
  })

  it('does not scroll up far enough to unstick the title column', () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('__siteLenis', { scrollTo })
    vi.stubGlobal('scrollY', 6000)
    vi.stubGlobal('innerHeight', 900)
    vi.stubGlobal(
      'getComputedStyle',
      (el: { stickyTop?: string; scrollMargin?: string }) => ({
        scrollMarginTop: el.scrollMargin ?? '80px',
        top: el.stickyTop ?? 'auto'
      })
    )

    const column = {
      stickyTop: '120px',
      hasAttribute: () => false,
      getBoundingClientRect: () => ({ top: 120 })
    }
    const section = {
      getBoundingClientRect: () => ({ top: 115 }),
      firstElementChild: column
    }
    const item = makeItem(false).item
    item.getBoundingClientRect = () => ({ top: 398, bottom: 460 })
    item.closest = (selector: string) => {
      if (selector === '[data-faq-split]') return section
      return null
    }

    expect(stickyUpwardRoom(item as unknown as HTMLElement)).toBe(5)
    keepQuestionReadable(item as unknown as HTMLElement, 500)

    expect(scrollTo).toHaveBeenCalledOnce()
    expect(scrollTo).toHaveBeenCalledWith(6000 - 5, { immediate: true })
  })

  it('collapses an already expanded item without scrolling', () => {
    const a = makeItem(true)
    a.item.dataset.faqExpanded = 'true'
    a.panel.dataset.open = 'true'
    const b = makeItem(false)

    handleFaqItemClick(
      a.item as unknown as HTMLDetailsElement,
      [a.item, b.item] as unknown as HTMLDetailsElement[]
    )

    expect(a.item.open).toBe(false)
    expect(a.item.dataset.faqExpanded).toBe('false')
    expect(b.item.open).toBe(false)
    expect(a.item.scrollIntoView).not.toHaveBeenCalled()
  })
})

describe('holdPositionScrollY', () => {
  const base = {
    scrollY: 1000,
    headerGap: 80,
    upwardRoom: 1000,
    viewportHeight: 900
  }

  it('does not scroll when nothing lifted and the answer is on screen', () => {
    expect(
      holdPositionScrollY({
        ...base,
        topBefore: 400,
        topAfter: 420,
        answerBottom: 500
      })
    ).toBe(1000)
  })

  it('stops at the page top when the lift is taller than the document above', () => {
    expect(
      holdPositionScrollY({
        ...base,
        scrollY: 60,
        topBefore: 340,
        topAfter: 40,
        answerBottom: 100,
        upwardRoom: 5000
      })
    ).toBe(0)
  })

  it('restores a question that started clear of the header and ended under it', () => {
    expect(
      holdPositionScrollY({
        ...base,
        topBefore: 200,
        topAfter: 20,
        answerBottom: 80
      })
    ).toBe(1000 - (200 - 20))
  })

  it('leaves a question under the header when further upward scroll would pass the cap', () => {
    expect(
      holdPositionScrollY({
        ...base,
        topBefore: 90,
        topAfter: -10,
        answerBottom: 40,
        upwardRoom: 20
      })
    ).toBe(1000 - 20)
  })

  it('scrolls an answer below the fold up, and stops at the header', () => {
    expect(
      holdPositionScrollY({
        ...base,
        topBefore: 830,
        topAfter: 830,
        answerBottom: 1004
      })
    ).toBe(1000 + (1004 - 900))

    expect(
      holdPositionScrollY({
        ...base,
        topBefore: 830,
        topAfter: 830,
        answerBottom: 2000
      })
    ).toBe(1000 + (830 - 80))
  })
})

describe('openFaqPanel / closeFaqPanel animation', () => {
  const rafQueue: FrameRequestCallback[] = []

  beforeEach(() => {
    stubMatchMedia(false)
    rafQueue.length = 0
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafQueue.push(cb)
      return rafQueue.length
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  function flushRaf() {
    const queued = rafQueue.splice(0)
    queued.forEach((cb) => cb(0))
  }

  it('keeps details open and sets data-open on the next frames', () => {
    const { item, panel } = makeItem(false)
    openFaqPanel(item as unknown as HTMLDetailsElement)
    expect(item.open).toBe(true)
    expect(panel.dataset.open).toBeUndefined()
    flushRaf()
    expect(panel.dataset.open).toBeUndefined()
    flushRaf()
    expect(panel.dataset.open).toBe('true')
  })

  it('does not apply data-open if the item was closed before the frames ran', () => {
    const { item, panel } = makeItem(false)
    openFaqPanel(item as unknown as HTMLDetailsElement)
    closeFaqPanel(item as unknown as HTMLDetailsElement)
    flushRaf()
    flushRaf()
    expect(panel.dataset.open).toBeUndefined()
    expect(item.open).toBe(true)
  })

  it('skips the close transition when instant is set', () => {
    const { item, panel } = makeItem(true)
    item.dataset.faqExpanded = 'true'
    panel.dataset.open = 'true'

    closeFaqPanel(item as unknown as HTMLDetailsElement, { instant: true })

    expect(item.open).toBe(false)
    expect(panel.dataset.open).toBeUndefined()
    expect(panel.addEventListener).not.toHaveBeenCalled()
    expect(panel.style.transition).toBe('')
  })

  it('clears open after the grid-template-rows transition ends', () => {
    const { item, panel } = makeItem(true)
    item.dataset.faqExpanded = 'true'
    panel.dataset.open = 'true'

    closeFaqPanel(item as unknown as HTMLDetailsElement)

    expect(item.open).toBe(true)
    expect(panel.dataset.open).toBeUndefined()
    expect(panel.addEventListener).toHaveBeenCalledWith(
      'transitionend',
      expect.any(Function)
    )

    const onEnd = panel.addEventListener.mock.calls[0][1] as EventListener
    onEnd({
      target: panel,
      propertyName: 'grid-template-rows'
    } as unknown as Event)

    expect(item.open).toBe(false)
  })

  it('falls back to clearing open if transitionend never fires', () => {
    vi.useFakeTimers()
    const { item, panel } = makeItem(true)
    item.dataset.faqExpanded = 'true'
    panel.dataset.open = 'true'

    closeFaqPanel(item as unknown as HTMLDetailsElement)
    expect(item.open).toBe(true)
    vi.advanceTimersByTime(250)
    expect(item.open).toBe(false)
    vi.useRealTimers()
  })

  it('drops the close listener if the item is reopened mid-transition', () => {
    const { item, panel } = makeItem(true)
    item.dataset.faqExpanded = 'true'
    panel.dataset.open = 'true'

    closeFaqPanel(item as unknown as HTMLDetailsElement)
    const onEnd = panel.addEventListener.mock.calls[0][1] as EventListener

    openFaqPanel(item as unknown as HTMLDetailsElement)
    expect(panel.removeEventListener).toHaveBeenCalledWith(
      'transitionend',
      onEnd
    )
    expect(item.open).toBe(true)

    onEnd({
      target: panel,
      propertyName: 'grid-template-rows'
    } as unknown as Event)
    expect(item.open).toBe(true)
  })

  it('does not close after the fallback timeout if reopened mid-transition', () => {
    vi.useFakeTimers()
    const { item, panel } = makeItem(true)
    item.dataset.faqExpanded = 'true'
    panel.dataset.open = 'true'

    closeFaqPanel(item as unknown as HTMLDetailsElement)
    openFaqPanel(item as unknown as HTMLDetailsElement)
    vi.advanceTimersByTime(250)

    expect(item.open).toBe(true)
    vi.useRealTimers()
  })

  it('ignores transitionend from nested elements', () => {
    const { item, panel } = makeItem(true)
    item.dataset.faqExpanded = 'true'
    panel.dataset.open = 'true'
    const nested = { dataset: {} }

    closeFaqPanel(item as unknown as HTMLDetailsElement)
    const onEnd = panel.addEventListener.mock.calls[0][1] as EventListener
    onEnd({
      target: nested,
      propertyName: 'grid-template-rows'
    } as unknown as Event)

    expect(item.open).toBe(true)
  })
})

describe('initFaqAccordion', () => {
  beforeEach(() => {
    stubMatchMedia(true)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('binds summary click once per accordion, strips name, and opens on click', () => {
    const { item, panel, summary } = makeItem(false)
    const accordion = {
      dataset: {} as Record<string, string>,
      querySelectorAll: (selector: string) =>
        selector === '[data-faq-item]' ? [item] : []
    }
    const root = {
      querySelectorAll: (selector: string) =>
        selector === '[data-faq-accordion]' ? [accordion] : []
    }

    initFaqAccordion(root as unknown as ParentNode)
    initFaqAccordion(root as unknown as ParentNode)

    expect(summary.addEventListener).toHaveBeenCalledTimes(1)
    expect(accordion.dataset.faqAccordionReady).toBe('true')
    expect(item.removeAttribute).toHaveBeenCalledWith('name')

    const click = summary.addEventListener.mock.calls[0][1] as (event: {
      preventDefault: () => void
    }) => void
    const preventDefault = vi.fn()
    click({ preventDefault })

    expect(preventDefault).toHaveBeenCalled()
    expect(item.open).toBe(true)
    expect(item.dataset.faqExpanded).toBe('true')
    expect(panel.dataset.open).toBe('true')
    expect(item.scrollIntoView).toHaveBeenCalledWith({ block: 'start' })
  })

  it('syncs an item that is already open when JS starts', () => {
    const { item, panel } = makeItem(true)
    const accordion = {
      dataset: {} as Record<string, string>,
      querySelectorAll: (selector: string) =>
        selector === '[data-faq-item]' ? [item] : []
    }
    const root = {
      querySelectorAll: (selector: string) =>
        selector === '[data-faq-accordion]' ? [accordion] : []
    }

    initFaqAccordion(root as unknown as ParentNode)

    expect(item.dataset.faqExpanded).toBe('true')
    expect(panel.dataset.open).toBe('true')
  })
})

function makeColumn(height: number) {
  const attrs = new Set<string>()
  return {
    offsetHeight: height,
    stickyTop: '120px',
    hasAttribute: (name: string) => attrs.has(name),
    toggleAttribute: (name: string, force: boolean) => {
      if (force) attrs.add(name)
      else attrs.delete(name)
      return force
    }
  }
}

describe('sticky title column', () => {
  beforeEach(() => {
    vi.stubGlobal('innerHeight', 700)
    vi.stubGlobal('getComputedStyle', (el: { stickyTop?: string }) => ({
      top: el.stickyTop ?? 'auto',
      scrollMarginTop: '80px'
    }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fits when the column and its offset are no taller than the window', () => {
    expect(stickyColumnFits(makeColumn(580) as unknown as HTMLElement)).toBe(
      true
    )
    expect(stickyColumnFits(makeColumn(581) as unknown as HTMLElement)).toBe(
      false
    )
  })

  it('unsticks a column taller than the window and re-checks on resize', () => {
    const addEventListener = vi.fn()
    vi.stubGlobal('addEventListener', addEventListener)
    const observe = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = observe
      }
    )
    const column = makeColumn(908)
    const section = {
      dataset: {} as Record<string, string>,
      firstElementChild: column
    }
    const root = {
      querySelectorAll: (selector: string) =>
        selector === '[data-faq-split]' ? [section] : []
    }

    initFaqSplitSticky(root as unknown as ParentNode)
    expect(column.hasAttribute('data-faq-sticky-off')).toBe(true)

    vi.stubGlobal('innerHeight', 1100)
    const onResize = addEventListener.mock.calls[0][1] as () => void
    onResize()
    expect(column.hasAttribute('data-faq-sticky-off')).toBe(false)

    initFaqSplitSticky(root as unknown as ParentNode)
    expect(section.dataset.faqStickyReady).toBe('true')
    expect(addEventListener).toHaveBeenCalledOnce()
    expect(observe).toHaveBeenCalledOnce()
  })

  it('keeps the last question in place when the column is not stuck', () => {
    stubMatchMedia({ desktop: true })
    const scrollTo = vi.fn()
    vi.stubGlobal('__siteLenis', { scrollTo })
    vi.stubGlobal('requestAnimationFrame', vi.fn())
    vi.stubGlobal('scrollY', 6000)
    vi.stubGlobal('innerHeight', 900)
    vi.stubGlobal('getComputedStyle', (el: { stickyTop?: string }) => ({
      scrollMarginTop: '80px',
      top: el.stickyTop ?? 'auto'
    }))
    const column = makeColumn(908)
    column.toggleAttribute('data-faq-sticky-off', true)
    // Stuck, the column would allow 5px of upward scroll (see above).
    const section = {
      getBoundingClientRect: () => ({ top: 115 }),
      firstElementChild: column
    }
    const a = makeItem(true)
    a.item.dataset.faqExpanded = 'true'
    a.panel.dataset.open = 'true'
    const last = makeItem(false)
    // Closing the long answer above lifts the last question 600px, off screen.
    last.item.getBoundingClientRect = () =>
      a.item.open ? { top: 400, bottom: 460 } : { top: -200, bottom: -140 }
    const accordion = {
      dataset: { faqHoldPosition: 'true' },
      querySelectorAll: () => [a.item, last.item]
    }
    const closest = (selector: string) => {
      if (selector === '[data-faq-split]') return section
      if (selector === '[data-faq-accordion]') return accordion
      return null
    }
    a.item.closest = closest
    last.item.closest = closest

    handleFaqItemClick(
      last.item as unknown as HTMLDetailsElement,
      [a.item, last.item] as unknown as HTMLDetailsElement[]
    )

    expect(scrollTo).toHaveBeenCalledWith(6000 - 600, { immediate: true })
  })
})
