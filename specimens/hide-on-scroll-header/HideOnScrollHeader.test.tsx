// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import HideOnScrollHeader from './HideOnScrollHeader.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen on a screen that does, or does not, ask for less motion.
 *
 * @param isMotionReduced - Whether the person's system asks for less motion.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(isMotionReduced = false): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isMotionReduced,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<HideOnScrollHeader />)
  })
}

/**
 * Finds the made-up page that scrolls.
 *
 * @returns The scroll container, with the room to scroll that a browser would give it.
 * @throws When the specimen has no such region.
 */
function pageScroller(): HTMLElement {
  const scroller = container.querySelector<HTMLElement>('[role="region"]')
  // A specimen without its page is a mistake the test must show
  if (scroller === null) {
    throw new Error('The specimen has no scrolling page.')
  }
  // happy-dom has no layout: the page is 2,000 px long in a window of 480
  Object.defineProperty(scroller, 'scrollHeight', {
    configurable: true,
    value: 2000,
  })
  Object.defineProperty(scroller, 'clientHeight', {
    configurable: true,
    value: 480,
  })
  return scroller
}

/**
 * Scrolls the made-up page to an offset, as a browser would: the offset changes and a scroll event follows.
 *
 * @param top - The offset in px.
 */
function scrollPageTo(top: number): void {
  const scroller = pageScroller()
  scroller.scrollTop = top
  act(() => {
    scroller.dispatchEvent(new Event('scroll'))
  })
}

/**
 * Lets the header's slide run to its end.
 */
function finishSlide(): void {
  act(() => {
    vi.advanceTimersByTime(200)
  })
}

/**
 * Reads the name of the header's state from the status panel.
 *
 * @returns The name, such as `Hidden`.
 */
function phaseName(): string {
  return container.querySelector('[data-header-phase]')?.textContent ?? ''
}

/**
 * Reads whether the header is on screen, from the attribute its slide follows.
 *
 * @returns `true` or `false` as text.
 */
function headerVisibility(): string | undefined {
  return container.querySelector<HTMLElement>('[data-header]')?.dataset.visible
}

/**
 * Finds a button by its name.
 *
 * @param name - The button's words.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    document.body.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent.startsWith(name))
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

test('the specimen starts with the header in its place at the top, and Scroll up and Back to top have nothing to do', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const scrollUp = buttonNamed('Scroll up')
  const backToTop = buttonNamed('Back to top')

  // Assert
  expect(phaseName()).toBe('At the top')
  expect(headerVisibility()).toBe('true')
  expect(scrollUp.getAttribute('aria-disabled')).toBe('true')
  expect(backToTop.getAttribute('aria-disabled')).toBe('true')
  expect(buttonNamed('Scroll down').getAttribute('aria-disabled')).not.toBe(
    'true',
  )
})

test('the scrolling page is a named region that the keyboard can reach', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const scroller = pageScroller()

  // Assert
  expect(scroller.getAttribute('aria-label')).toBe('Almanac page, scrolls')
  expect(scroller.getAttribute('tabindex')).toBe('0')
})

test('scrolling down past the first screen slides the header out, and the slide ends in Hidden', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  scrollPageTo(300)
  const whileSliding = phaseName()
  finishSlide()

  // Assert
  expect(whileSliding).toBe('Hiding')
  expect(phaseName()).toBe('Hidden')
  expect(headerVisibility()).toBe('false')
  expect(container.querySelector('[data-scroll-top]')?.textContent).toBe('300')
})

test('the first scroll up brings the header back from far down the page, and the slide ends in Shown', async () => {
  // Arrange
  await drawSpecimen()
  scrollPageTo(300)
  finishSlide()

  // Act
  scrollPageTo(280)
  const whileSliding = phaseName()
  finishSlide()

  // Assert
  expect(whileSliding).toBe('Returning')
  expect(phaseName()).toBe('Shown')
  expect(headerVisibility()).toBe('true')
})

test('focus on a control of the header keeps it on screen while the page scrolls down, and leaving lets it go', async () => {
  // Arrange
  await drawSpecimen()
  const header = container.querySelector<HTMLElement>('[data-header]')
  const search = container.querySelector<HTMLElement>('input[type="search"]')
  const menuButton = buttonNamed('Sections')

  // Act
  act(() => {
    header?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  })
  scrollPageTo(400)
  const whileFocused = phaseName()
  act(() => {
    header?.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: menuButton }),
    )
  })
  const afterMovingInside = phaseName()
  act(() => {
    header?.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: search }),
    )
  })
  const afterMovingToSearch = phaseName()
  act(() => {
    header?.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: null }),
    )
  })

  // Assert
  expect(whileFocused).toBe('Pinned by focus')
  expect(afterMovingInside).toBe('Pinned by focus')
  expect(afterMovingToSearch).toBe('Pinned by focus')
  expect(phaseName()).toBe('Hiding')
})

test('focus that moves to something outside the header lets the header go', async () => {
  // Arrange
  await drawSpecimen()
  const header = container.querySelector<HTMLElement>('[data-header]')
  const scroller = pageScroller()
  act(() => {
    header?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  })
  scrollPageTo(400)

  // Act
  act(() => {
    header?.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: scroller }),
    )
  })

  // Assert
  expect(phaseName()).toBe('Hiding')
})

test('with less motion asked for, the header is hidden and shown at once and never says Hiding or Returning', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  scrollPageTo(300)
  const afterDown = phaseName()
  scrollPageTo(280)
  const afterUp = phaseName()

  // Assert
  expect(afterDown).toBe('Hidden')
  expect(afterUp).toBe('Shown')
})

test('Scroll down 240 px glides 240 px down the page, and Scroll up and Back to top glide up once the page has moved', async () => {
  // Arrange
  await drawSpecimen()
  const scroller = pageScroller()
  const scrollBy = vi.fn()
  const scrollToTop = vi.fn()
  scroller.scrollBy = scrollBy
  scroller.scrollTo = scrollToTop
  scrollPageTo(300)

  // Act
  act(() => {
    buttonNamed('Scroll down').click()
  })
  act(() => {
    buttonNamed('Scroll up').click()
  })
  act(() => {
    buttonNamed('Back to top').click()
  })

  // Assert
  expect(scrollBy).toHaveBeenNthCalledWith(1, { top: 240, behavior: 'smooth' })
  expect(scrollBy).toHaveBeenNthCalledWith(2, { top: -120, behavior: 'smooth' })
  expect(scrollToTop).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  expect(buttonNamed('Back to top').getAttribute('aria-disabled')).not.toBe(
    'true',
  )
})

test('with less motion asked for, the tool buttons jump instead of gliding', async () => {
  // Arrange
  await drawSpecimen(true)
  const scroller = pageScroller()
  const scrollBy = vi.fn()
  scroller.scrollBy = scrollBy

  // Act
  act(() => {
    buttonNamed('Scroll down').click()
  })

  // Assert
  expect(scrollBy).toHaveBeenCalledWith({ top: 240, behavior: 'auto' })
})

test('typing in the search field keeps the articles whose title matches, and a search that matches none says so', async () => {
  // Arrange
  await drawSpecimen()
  const search = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  )
  const type = (text: string): void => {
    act(() => {
      // React listens to the native value setter, so the value is set through the prototype
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set?.call(search, text)
      search?.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  // Act
  type('tide')
  const titlesAfterTide = Array.from(
    container.querySelectorAll('article h3'),
    (title) => title.textContent,
  )
  type('volcano')
  const textAfterVolcano = container.textContent

  // Assert
  expect(titlesAfterTide).toEqual(['How the tide table is made'])
  expect(textAfterVolcano).toContain('No articles match your search.')
})

test('the open menu pins the header while the page scrolls under it, and choosing a section renames the page and closes the menu', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Sections').click()
  })
  const phaseWhileOpen = phaseName()
  scrollPageTo(500)
  const phaseAfterScroll = phaseName()
  const items = Array.from(
    document.body.querySelectorAll('[role="menuitemradio"]'),
    (item) => item.textContent,
  )
  await act(async () => {
    const saved = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
    ).find((item) => item.textContent.includes('Saved'))
    saved?.click()
  })
  vi.runAllTimers()

  // Assert
  expect(phaseWhileOpen).toBe('Pinned by a menu')
  expect(phaseAfterScroll).toBe('Pinned by a menu')
  expect(items.join('|')).toContain('Front page')
  expect(items.join('|')).toContain('Archive')
  expect(container.querySelector('[data-page-title]')?.textContent).toBe(
    'Saved',
  )
})

test('the key names every state of the header, and each sample is hidden from assistive technology', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] h3'),
    (heading) => heading.textContent,
  )
  const samplesAreHidden = Array.from(
    container.querySelectorAll('[data-sample]'),
  ).every((sample) => sample.closest('[aria-hidden="true"]') !== null)

  // Assert
  expect(names).toEqual([
    'At the top',
    'Shown',
    'Hiding',
    'Hidden',
    'Returning',
    'Pinned by focus',
    'Pinned by a menu',
    'Hover',
    'Press',
    'Disabled',
    'Reduced motion',
  ])
  expect(samplesAreHidden).toBe(true)
})
