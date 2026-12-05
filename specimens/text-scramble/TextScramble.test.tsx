// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import TextScramble from './TextScramble.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The listeners the page registered on the reduced-motion query, so that a test can change the setting. */
let motionListeners: Array<() => void>
/** Whether the test's system asks for less motion. */
let isReduced: boolean
/** Whether the test's browser draws a focus ring for the element that took the focus. */
let isFocusVisible: boolean

beforeEach(() => {
  vi.useFakeTimers()
  motionListeners = []
  isReduced = false
  isFocusVisible = true
  // happy-dom has no media query of the system: the test answers for it
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: isReduced,
        media: query,
        addEventListener: (_type: string, listener: () => void) => {
          motionListeners.push(listener)
        },
        removeEventListener: (_type: string, listener: () => void) => {
          motionListeners = motionListeners.filter((own) => own !== listener)
        },
      }) as unknown as MediaQueryList,
  )
  // happy-dom does not tell a keyboard focus from a press: the test says which it is
  const realMatches = Element.prototype.matches
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function matches(
    this: Element,
    selector: string,
  ) {
    return selector === ':focus-visible'
      ? isFocusVisible
      : realMatches.call(this, selector)
  })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/**
 * Draws the specimen and lets its effects run.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawLine(): Promise<void> {
  await act(async () => {
    root.render(<TextScramble />)
  })
}

/**
 * Lets the clock run for a time, with the page drawing what the timers did.
 *
 * @param milliseconds - How long.
 * @returns Nothing.
 */
async function wait(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

/**
 * Lets the churn run to its end: each step's timer starts once the page has drawn the step before it, so the steps come
 * one wait at a time.
 *
 * @returns Nothing.
 */
async function runToEnd(): Promise<void> {
  await waitSteps(40)
}

/**
 * Lets the churn run for a number of steps, one wait at a time.
 *
 * @param steps - How many steps.
 * @returns Nothing.
 */
async function waitSteps(steps: number): Promise<void> {
  // One wait for each step of the churn
  for (let step = 0; step < steps; step += 1) {
    await wait(45)
  }
}

/**
 * Finds the Decode or Replay control.
 *
 * @returns The button.
 * @throws When there is none.
 */
function decodeButton(): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) => /^(Decode|Replay)$/u.test(button.textContent.trim()),
  )
  // A missing control is a failure of the test, not of the page
  if (found === null || found === undefined) {
    throw new Error('No Decode or Replay control.')
  }
  return found
}

/**
 * Finds a phrase of the picker by its label.
 *
 * @param label - The phrase's label.
 * @returns The radio.
 * @throws When there is none.
 */
function radio(label: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((own) => own.textContent.trim() === label)
  // A missing radio is a failure of the test, not of the page
  if (found === undefined) {
    throw new Error(`No phrase is labelled ${label}.`)
  }
  return found
}

/**
 * Gives the text the letters of the line show, glyphs of the churn included.
 *
 * @returns The line as drawn.
 */
function drawnLine(): string {
  return Array.from(
    container.querySelectorAll('[data-scramble-line] [data-settled]'),
    (cell) => cell.textContent,
  ).join('')
}

/**
 * Gives the name of the state the page shows.
 *
 * @returns The state's name.
 */
function stateName(): string {
  return container.querySelector('[data-effect-phase]')?.textContent ?? ''
}

/**
 * Gives what the live region says.
 *
 * @returns The sentence.
 */
function message(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Sends a pointer event to the Decode control.
 *
 * @param pointerType - `mouse`, `pen` or `touch`.
 * @returns Nothing.
 */
async function pointerOverDecode(pointerType: string): Promise<void> {
  await act(async () => {
    decodeButton().dispatchEvent(
      new PointerEvent('pointerover', {
        bubbles: true,
        pointerType,
        relatedTarget: null,
      }),
    )
  })
}

test('the line is read as its real text, the letters are hidden from assistive technology, and the page opens resolved', async () => {
  // Arrange
  await drawLine()

  // Act
  const heading = container.querySelector('h1')

  // Assert
  expect(heading?.querySelector('.sr-only')?.textContent).toBe('Access granted')
  expect(
    heading
      ?.querySelector('[data-scramble-cells]')
      ?.getAttribute('aria-hidden'),
  ).toBe('true')
  expect(drawnLine()).toBe('Access granted')
  expect(stateName()).toBe('Resolved')
  expect(decodeButton().textContent.trim()).toBe('Decode')
})

test('pressing Decode churns the letters, settles them one by one, and ends on the real text with the control reading Replay', async () => {
  // Arrange
  await drawLine()

  // Act
  await act(async () => {
    decodeButton().click()
  })
  const atStart = { line: drawnLine(), state: stateName() }
  await waitSteps(8)
  const midway = { line: drawnLine(), state: stateName() }
  await runToEnd()

  // Assert
  expect(atStart.line).not.toBe('Access granted')
  expect(atStart.line).toHaveLength('Access granted'.length)
  expect(atStart.line[6]).toBe(' ')
  expect(atStart.state).toBe('Scrambling')
  expect(midway.state).toBe('Settling')
  expect(drawnLine()).toBe('Access granted')
  expect(stateName()).toBe('Resolved')
  expect(decodeButton().textContent.trim()).toBe('Replay')
  expect(message()).toBe('Decoding again.')
})

test('the letters settle from the left: the first letter is real on step six while the last one still churns', async () => {
  // Arrange
  await drawLine()
  await act(async () => {
    decodeButton().click()
  })

  // Act
  await waitSteps(6)
  const cells = Array.from(
    container.querySelectorAll('[data-scramble-line] [data-settled]'),
    (cell) => ({
      char: cell.textContent,
      settled: cell.getAttribute('data-settled'),
    }),
  )

  // Assert
  expect(cells[0]).toEqual({ char: 'A', settled: 'true' })
  expect(cells.at(-1)?.settled).toBe('false')
})

test('a mouse resting on Decode starts a run, and a finger on it does not', async () => {
  // Arrange
  await drawLine()

  // Act
  await pointerOverDecode('touch')
  const afterTouch = stateName()
  await pointerOverDecode('mouse')

  // Assert
  expect(afterTouch).toBe('Resolved')
  expect(stateName()).toBe('Scrambling')
  expect(message()).toBe('Decoding.')
})

test('the keyboard arriving on Decode starts a run, and a focus that a press made does not', async () => {
  // Arrange
  await drawLine()
  isFocusVisible = false
  await act(async () => {
    decodeButton().focus()
  })
  const afterPressFocus = stateName()
  await act(async () => {
    decodeButton().blur()
  })
  isFocusVisible = true

  // Act
  await act(async () => {
    decodeButton().focus()
  })

  // Assert
  expect(afterPressFocus).toBe('Resolved')
  expect(stateName()).toBe('Scrambling')
})

test('a hover while a run is on its way does not restart it, and a press does', async () => {
  // Arrange
  await drawLine()
  await pointerOverDecode('mouse')
  await waitSteps(8)
  const settlingBefore = stateName()

  // Act
  await pointerOverDecode('mouse')
  const afterHover = stateName()
  await act(async () => {
    decodeButton().click()
  })

  // Assert
  expect(settlingBefore).toBe('Settling')
  expect(afterHover).toBe('Settling')
  expect(stateName()).toBe('Scrambling')
})

test('choosing a phrase decodes into it, names it in the live region, and leaves its real text for a screen reader', async () => {
  // Arrange
  await drawLine()

  // Act
  await act(async () => {
    radio('Vault').click()
  })
  const whileChurning = stateName()
  await runToEnd()

  // Assert
  expect(whileChurning).toBe('Scrambling')
  expect(container.querySelector('h1 .sr-only')?.textContent).toBe(
    'Vault unlocked',
  )
  expect(drawnLine()).toBe('Vault unlocked')
  expect(message()).toBe('Now showing: Vault unlocked.')
  expect(radio('Vault').getAttribute('aria-checked')).toBe('true')
  expect(radio('Access').getAttribute('aria-checked')).toBe('false')
})

test('a system that asks for less motion shows a chosen phrase at once, with no churn, and Decode is disabled but still focusable', async () => {
  // Arrange
  isReduced = true
  await drawLine()

  // Act
  const messageAtStart = message()
  await act(async () => {
    radio('Signal').click()
  })
  await act(async () => {
    decodeButton().click()
  })

  // Assert
  expect(messageAtStart).toBe(
    'The system asks for less motion, so Decode is off and a chosen phrase is swapped in at once.',
  )
  expect(drawnLine()).toBe('Signal received')
  expect(stateName()).toBe('Reduced motion')
  expect(decodeButton().getAttribute('aria-disabled')).toBe('true')
  expect(decodeButton().disabled).toBe(false)
  expect(message()).toBe('Now showing: Signal received.')
})

test('a system that starts asking for less motion in the middle of a run ends the churn on the real text', async () => {
  // Arrange
  await drawLine()
  await act(async () => {
    decodeButton().click()
  })
  await waitSteps(4)

  // Act
  isReduced = true
  await act(async () => {
    // Each part that watches the setting hears the change
    for (const listener of motionListeners) {
      listener()
    }
  })

  // Assert
  expect(drawnLine()).toBe('Access granted')
  expect(stateName()).toBe('Reduced motion')
})

test('the key under the line names all nine states, each as a heading', async () => {
  // Arrange
  await drawLine()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Resolved',
    'Scrambling',
    'Settling',
    'Replay',
    'Reduced motion',
    'Phrase chosen',
    'Button hover',
    'Button press',
    'Button focus',
  ])
})
