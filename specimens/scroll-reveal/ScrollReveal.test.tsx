// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ScrollReveal from './ScrollReveal.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The blocks of the page, in order, as the specimen draws them. */
const BLOCK_ORDER = [
  'route',
  'pack',
  'tide',
  'lamp',
  'bridge',
  'keeper',
  'log',
  'dawn',
]

/** What the fake observer was asked to do. */
class FakeObserver implements IntersectionObserver {
  static instances: FakeObserver[] = []

  readonly root = null
  readonly rootMargin = ''
  readonly scrollMargin = ''
  readonly thresholds: readonly number[] = []
  readonly callback: IntersectionObserverCallback
  readonly options: IntersectionObserverInit | undefined
  readonly observed: Element[] = []
  isDisconnected = false

  constructor(
    callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit,
  ) {
    this.callback = callback
    this.options = options
    FakeObserver.instances.push(this)
  }

  observe(target: Element): void {
    this.observed.push(target)
  }

  unobserve(): void {
    // Nothing: the specimen never stops watching one block
  }

  disconnect(): void {
    this.isDisconnected = true
  }

  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  FakeObserver.instances = []
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  // happy-dom has no layout: the page is 400 px tall and each block 144 px, 160 px apart from the first at 16
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOfSamplePage(this: Element) {
      const id = this.getAttribute('data-block-id')
      const isPage = this.getAttribute('role') === 'region'
      const top = id === null ? 0 : 16 + BLOCK_ORDER.indexOf(id) * 160
      const bottom = isPage ? 400 : top + 144
      return {
        x: 0,
        y: top,
        top,
        left: 0,
        right: 600,
        bottom,
        width: 600,
        height: bottom - top,
        toJSON: () => ({}),
      }
    },
  )
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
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
    root.render(<ScrollReveal />)
  })
}

/**
 * Reads where each block stands, from the attribute the classes follow.
 *
 * @returns The status of each block, in page order.
 */
function statuses(): (string | undefined)[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>('[data-block-id]'),
    (block) => block.dataset.reveal,
  )
}

/**
 * Finds a block by its id.
 *
 * @param id - The block's id.
 * @returns The block's element.
 * @throws When the page has no such block.
 */
function block(id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[data-block-id="${id}"]`)
  // A block the page does not have is a mistake of the test
  if (found === null) {
    throw new Error(`The page has no block ${id}.`)
  }
  return found
}

/**
 * Finds the card inside a block, the part that fades and lifts and gets the end of the transition.
 *
 * @param id - The block's id.
 * @returns The card's element.
 * @throws When the block has no card.
 */
function cardOf(id: string): HTMLElement {
  const card = block(id).querySelector<HTMLElement>('article')
  // A block without its card is a mistake of the test
  if (card === null) {
    throw new Error(`The block ${id} has no card.`)
  }
  return card
}

/**
 * Tells the page that some blocks crossed the trigger line, as the browser's observer would.
 *
 * @param ids - The blocks.
 * @param isIntersecting - Whether they came into view (`true`) or went out (`false`).
 */
function cross(ids: readonly string[], isIntersecting: boolean): void {
  const observer = FakeObserver.instances.at(-1)
  // A page whose observer is not there yet is a mistake the test must show
  if (observer === undefined) {
    throw new Error('The page has no observer.')
  }
  const rect = container.getBoundingClientRect()
  act(() => {
    observer.callback(
      ids.map((id) => ({
        target: block(id),
        isIntersecting,
        boundingClientRect: rect,
        intersectionRatio: isIntersecting ? 1 : 0,
        intersectionRect: rect,
        rootBounds: null,
        time: 0,
      })),
      observer,
    )
  })
}

/**
 * Reads the name of the page's state from the status panel.
 *
 * @returns The name, such as `Waiting`.
 */
function phaseName(): string {
  return container.querySelector('[data-reveal-phase]')?.textContent ?? ''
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
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent.includes(name))
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

test('once the script has run, the three blocks in view stay shown and the five below the fold wait', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const found = statuses()

  // Assert
  expect(found).toEqual([
    'revealed',
    'revealed',
    'revealed',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
    'waiting',
  ])
  expect(phaseName()).toBe('Waiting')
  expect(container.querySelector('[data-reveal-counts]')?.textContent).toBe(
    '5 waiting · 0 revealing · 3 revealed',
  )
})

test('the scrolling page is a named region that the keyboard can reach', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const page = container.querySelector('[role="region"]')

  // Assert
  expect(page?.getAttribute('aria-label')).toBe('Trail guide page, scrolls')
  expect(page?.getAttribute('tabindex')).toBe('0')
})

test('the observer watches every block with the bottom of the page cut by a tenth and a bit', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const observer = FakeObserver.instances.at(-1)

  // Assert
  expect(observer?.observed).toHaveLength(8)
  expect(observer?.options?.rootMargin).toBe('0px 0px -12% 0px')
})

test('blocks that come into view fade up one after another and are shown when their own fade ends', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  cross(['lamp', 'bridge'], true)
  const whileFading = statuses()
  const delays = [
    cardOf('lamp').style.transitionDelay,
    cardOf('bridge').style.transitionDelay,
  ]
  const phaseWhileFading = phaseName()
  act(() => {
    cardOf('lamp').dispatchEvent(new Event('transitionend', { bubbles: true }))
    cardOf('bridge').dispatchEvent(
      new Event('transitioncancel', { bubbles: true }),
    )
  })

  // Assert
  expect(whileFading.slice(3, 6)).toEqual(['revealing', 'revealing', 'waiting'])
  expect(delays).toEqual(['0ms', '90ms'])
  expect(phaseWhileFading).toBe('Revealing')
  expect(statuses().slice(3, 6)).toEqual(['revealed', 'revealed', 'waiting'])
  expect(cardOf('lamp').style.transitionDelay).toBe('0ms')
})

test('the end of a transition that began on something inside a block does not show the block', async () => {
  // Arrange
  await drawSpecimen()
  cross(['lamp'], true)
  const swatch = cardOf('lamp').querySelector('span')

  // Act
  act(() => {
    swatch?.dispatchEvent(new Event('transitionend', { bubbles: true }))
  })

  // Assert
  expect(statuses()[3]).toBe('revealing')
})

test('with Reveal once on, a block that leaves the view stays shown', async () => {
  // Arrange
  await drawSpecimen()
  cross(['lamp'], true)
  act(() => {
    cardOf('lamp').dispatchEvent(new Event('transitionend', { bubbles: true }))
  })

  // Act
  cross(['lamp'], false)

  // Assert
  expect(statuses()[3]).toBe('revealed')
})

test('with Reveal once off, a block that leaves the view waits again and fades up the next time it comes in', async () => {
  // Arrange
  await drawSpecimen()
  const switchControl = container.querySelector<HTMLElement>('[role="switch"]')
  // The switch's own input takes the press, as it does when its label is pressed
  const switchInput = container.querySelector<HTMLInputElement>(
    'input[type="checkbox"]',
  )
  act(() => {
    switchInput?.click()
  })

  // Act
  cross(['route'], false)
  const afterLeaving = statuses()[0]
  cross(['route'], true)
  const afterReturning = statuses()[0]

  // Assert
  expect(switchControl?.getAttribute('aria-checked')).toBe('false')
  expect(afterLeaving).toBe('waiting')
  expect(afterReturning).toBe('revealing')
  expect(container.querySelector('[data-reveal-message]')?.textContent).toBe(
    'Revealing 1 block.',
  )
})

test('Replay makes every block wait, goes back to the top and starts a new observer whose first report fades the blocks in view up again', async () => {
  // Arrange
  await drawSpecimen()
  const page = container.querySelector<HTMLElement>('[role="region"]')
  // The page is on the screen once the specimen is drawn
  if (page !== null) {
    page.scrollTop = 300
  }
  const observersBefore = FakeObserver.instances.length

  // Act
  act(() => {
    buttonNamed('Replay').click()
  })
  const afterReplay = statuses()
  const scrollTopAfterReplay = page?.scrollTop
  cross(['route', 'pack', 'tide'], true)

  // Assert
  expect(afterReplay).toEqual(Array.from({ length: 8 }, () => 'waiting'))
  expect(scrollTopAfterReplay).toBe(0)
  expect(FakeObserver.instances.length).toBe(observersBefore + 1)
  expect(FakeObserver.instances[observersBefore - 1]?.isDisconnected).toBe(true)
  expect(statuses().slice(0, 3)).toEqual([
    'revealing',
    'revealing',
    'revealing',
  ])
  expect(container.querySelector('[data-reveal-message]')?.textContent).toBe(
    'Revealing 3 blocks.',
  )
})

test('with less motion asked for, every block is shown at once, nothing is watched, and Replay says it changes nothing', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  act(() => {
    buttonNamed('Replay').click()
  })

  // Assert
  expect(statuses()).toEqual(Array.from({ length: 8 }, () => 'revealed'))
  expect(FakeObserver.instances).toHaveLength(0)
  expect(phaseName()).toBe('Reduced motion')
  expect(container.querySelector('[data-reveal-message]')?.textContent).toBe(
    'Replay changes nothing with less motion: every block stays shown.',
  )
})

test('the key names every state of the reveal, and each sample is hidden from assistive technology', async () => {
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
    'Waiting',
    'Revealing',
    'Revealed',
    'Reveal every time',
    'Replay',
    'Before the script runs',
    'Reduced motion',
    'Hover',
    'Focus',
    'Press',
  ])
  expect(samplesAreHidden).toBe(true)
})
