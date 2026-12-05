// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { switchLiveParts } from './live-switch.ts'

/** One animation the page was asked for: what it moves, its id, what of the element it moves, and its length. */
interface AskedAnimation {
  readonly element: string
  readonly id: string | undefined
  readonly pseudoElement: string | null | undefined
  readonly durationMs: unknown
  readonly keyframes: unknown
}

/** The animations asked for since the test began. */
let asked: AskedAnimation[] = []

beforeEach(() => {
  asked = []
  // happy-dom animates nothing: each animation asked for is written down
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value(
      this: Element,
      keyframes: unknown,
      options: KeyframeAnimationOptions,
    ) {
      asked.push({
        element: this.className,
        id: options.id,
        pseudoElement: options.pseudoElement,
        durationMs: options.duration,
        keyframes,
      })
    },
  })
  document.documentElement.style.setProperty(
    '--ease-out',
    'cubic-bezier(0.16, 1, 0.3, 1)',
  )
  document.body.innerHTML = `
    <div data-entry-stage="">
      <div role="tablist">
        <button class="stage-tab" aria-selected="true" data-variant-tab="drawer--overlay">Overlay</button>
        <button class="stage-tab" aria-selected="false" data-variant-tab="drawer--push">Push</button>
      </div>
      <div class="first-screen-side">
        <p class="entry-used-for">Holds the details of one item.</p>
      </div>
    </div>`
})

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate')
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

/** Selects Push, as the stage does when it renders. */
function selectPush(): void {
  // Each tab says whether it is the selected one
  for (const tab of document.querySelectorAll('[data-variant-tab]')) {
    tab.setAttribute(
      'aria-selected',
      String(tab.getAttribute('data-variant-tab') === 'drawer--push'),
    )
  }
}

test('moves only the mark of the tab, and nothing of the side column, when the stage goes to another variant', () => {
  // Arrange
  const parts = document

  // Act
  switchLiveParts(parts, selectPush)

  // Assert
  expect(
    asked.map(({ element, id, pseudoElement, durationMs }) => [
      element,
      id,
      pseudoElement ?? null,
      durationMs,
    ]),
  ).toEqual([['stage-tab', 'entry-stage-tab', '::before', 240]])
})

test('slides the mark from the tab the reader left to the tab pressed', () => {
  // Arrange
  const boxes: Readonly<Record<string, readonly [number, number]>> = {
    Overlay: [10, 90],
    Push: [92, 150],
  }
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOf(this: Element) {
      const [left, right] = boxes[this.textContent] ?? [0, 0]
      return new DOMRect(left, 0, right - left, 30)
    },
  )

  // Act
  switchLiveParts(document, selectPush)

  // Assert
  expect(asked.map(({ keyframes }) => keyframes)).toEqual([
    [{ inset: '0 60px 0 -82px' }, { inset: '0' }],
  ])
})

test('moves nothing when the switch was left out, so that the stage still shows the same variant', () => {
  // Arrange
  let updates = 0

  // Act
  switchLiveParts(document, () => {
    updates += 1
  })

  // Assert
  expect([updates, asked]).toEqual([1, []])
})

test('moves nothing on a page without a variant switch, and still runs the update', () => {
  // Arrange
  document.body.replaceChildren()
  let updates = 0

  // Act
  switchLiveParts(document, () => {
    updates += 1
  })

  // Assert
  expect([updates, asked]).toEqual([1, []])
})
