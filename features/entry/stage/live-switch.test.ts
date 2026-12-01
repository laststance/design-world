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
      <div class="first-screen-prompt">
        <div class="copy-control">
          <button class="copy-button">
            <span class="words-of-overlay" data-variant-part="drawer--overlay">Copy prompt for Overlay</span>
            <span class="words-of-push" data-variant-part="drawer--push">Copy prompt for Push</span>
          </button>
        </div>
        <p class="first-screen-prompt-text overlay" data-variant-part="drawer--overlay">Dim the rest.</p>
        <p class="first-screen-prompt-text push" data-variant-part="drawer--push">Push the list.</p>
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

test('moves the mark, the copy control with its words, and the Prompt of the variant the stage goes to', () => {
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
  ).toEqual([
    ['stage-tab', 'entry-stage-tab', '::before', 360],
    ['copy-button', 'entry-stage-copy', null, 360],
    ['words-of-push', 'entry-stage-copy-words', null, 200],
    ['first-screen-prompt-text push', 'entry-stage-prompt', null, 460],
  ])
})

test("slides the mark from the tab the reader left, and takes the copy control from its old width to its new one's", () => {
  // Arrange
  const boxes: Readonly<Record<string, readonly [number, number]>> = {
    Overlay: [10, 90],
    Push: [92, 150],
  }
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOf(this: Element) {
      const isPushSelected =
        document
          .querySelector('[data-variant-tab="drawer--push"]')
          ?.getAttribute('aria-selected') === 'true'
      const [left, right] = boxes[this.textContent] ?? [
        0,
        isPushSelected ? 190 : 220,
      ]
      return new DOMRect(left, 0, right - left, 30)
    },
  )

  // Act
  switchLiveParts(document, selectPush)

  // Assert
  expect(asked.slice(0, 2).map(({ keyframes }) => keyframes)).toEqual([
    [{ inset: '0 60px 0 -82px' }, { inset: '0' }],
    [
      { width: '220px', whiteSpace: 'nowrap' },
      { width: '190px', whiteSpace: 'nowrap' },
    ],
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
