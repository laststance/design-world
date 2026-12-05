// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Typewriter from './Typewriter.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The listeners the page registered on the reduced-motion query, so that a test can change the setting. */
let motionListeners: Array<() => void>
/** Whether the test's system asks for less motion. */
let isReduced: boolean

beforeEach(() => {
  vi.useFakeTimers()
  motionListeners = []
  isReduced = false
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
    root.render(<Typewriter />)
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
 * Lets a number of ticks of the same length pass, one wait at a time: each tick's timer starts once the page has drawn
 * the tick before it.
 *
 * @param ticks - How many ticks.
 * @param milliseconds - The length of each.
 * @returns Nothing.
 */
async function waitTicks(ticks: number, milliseconds: number): Promise<void> {
  // One wait for each tick of the clock
  for (let tick = 0; tick < ticks; tick += 1) {
    await wait(milliseconds)
  }
}

/**
 * Finds a control by its words.
 *
 * @param name - The control's text.
 * @returns The button.
 * @throws When no control has that name.
 */
function control(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === name,
  )
  // A missing control is a failure of the test, not of the page
  if (found === undefined) {
    throw new Error(`No control is named ${name}.`)
  }
  return found
}

/**
 * Presses a control the way a click does.
 *
 * @param name - The control's text.
 * @returns Nothing.
 */
async function press(name: string): Promise<void> {
  await act(async () => {
    control(name).click()
  })
}

/**
 * Gives the text typed so far on the headline.
 *
 * @returns The typed text, without the hidden rest of the line.
 */
function typedText(): string {
  return container.querySelector('h1 [data-typed-text]')?.textContent ?? ''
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
 * Gives whether the caret of the headline blinks.
 *
 * @returns The caret's `data-blinking` value.
 */
function caretBlinks(): string | null {
  return (
    container.querySelector('h1 [data-caret]')?.getAttribute('data-blinking') ??
    null
  )
}

test('the headline is read once with all three lines, and the typed copy is hidden from assistive technology', async () => {
  // Arrange
  await drawLine()

  // Act
  const heading = container.querySelector('h1')

  // Assert
  expect(heading?.querySelector('.sr-only')?.textContent).toBe(
    'Plan the week in one place. Share the list with the whole crew. Ship it before Friday.',
  )
  expect(
    heading?.querySelector('[data-typed-line]')?.getAttribute('aria-hidden'),
  ).toBe('true')
  expect(typedText()).toBe('')
  expect(stateName()).toBe('Caret at rest')
  expect(caretBlinks()).toBe('true')
})

test('the first character comes after 450 milliseconds and each next one after 70, behind a solid caret', async () => {
  // Arrange
  await drawLine()

  // Act
  await wait(449)
  const before = typedText()
  await wait(1)
  const first = { text: typedText(), state: stateName(), caret: caretBlinks() }
  await waitTicks(4, 70)

  // Assert
  expect(before).toBe('')
  expect(first).toEqual({ text: 'P', state: 'Typing', caret: 'false' })
  expect(typedText()).toBe('Plan ')
})

test('the room for the tallest line is kept from the start: every line is laid out hidden under the typed text', async () => {
  // Arrange
  await drawLine()

  // Act
  const reserved = Array.from(
    container.querySelectorAll('h1 [data-typed-line] > .invisible'),
    (copy) => copy.textContent,
  )

  // Assert
  expect(reserved).toEqual([
    'Plan the week in one place.',
    'Share the list with the whole crew.',
    'Ship it before Friday.',
  ])
})

test('a finished line rests, is deleted a character at a time, and the next line is typed after the empty line', async () => {
  // Arrange
  await drawLine()
  await wait(450)
  await waitTicks(26, 70)

  // Act
  const whole = { text: typedText(), state: stateName(), caret: caretBlinks() }
  await wait(1600)
  const firstDeleted = { text: typedText(), state: stateName() }
  await waitTicks(26, 35)
  const empty = { text: typedText(), state: stateName(), caret: caretBlinks() }
  await wait(450)

  // Assert
  expect(whole).toEqual({
    text: 'Plan the week in one place.',
    state: 'Caret at rest',
    caret: 'true',
  })
  expect(firstDeleted).toEqual({
    text: 'Plan the week in one place',
    state: 'Deleting',
  })
  expect(empty).toEqual({ text: '', state: 'Caret at rest', caret: 'true' })
  expect(typedText()).toBe('S')
  expect(container.querySelector('[data-effect-detail]')?.textContent).toBe(
    'Line 2 of 3',
  )
})

test('Pause holds the text where it is and says so, and Play goes on from there', async () => {
  // Arrange
  await drawLine()
  await wait(450)
  await waitTicks(2, 70)

  // Act
  await press('Pause')
  await wait(10_000)
  const whilePaused = {
    text: typedText(),
    state: stateName(),
    caret: caretBlinks(),
    message: message(),
  }
  await press('Play')
  await wait(70)

  // Assert
  expect(whilePaused).toEqual({
    text: 'Pla',
    state: 'Paused',
    caret: 'false',
    message: 'Paused.',
  })
  expect(typedText()).toBe('Plan')
  expect(message()).toBe('Playing.')
})

test('Skip to end shows the last line whole at once and keeps the focus on the button, which is then dashed but still reachable', async () => {
  // Arrange
  await drawLine()
  await act(async () => {
    control('Skip to end').focus()
  })

  // Act
  await press('Skip to end')

  // Assert
  expect(typedText()).toBe('Ship it before Friday.')
  expect(stateName()).toBe('Finished')
  expect(message()).toBe('Skipped to the end: Ship it before Friday.')
  expect(document.activeElement).toBe(control('Skip to end'))
  expect(control('Skip to end').getAttribute('aria-disabled')).toBe('true')
  expect(control('Pause').getAttribute('aria-disabled')).toBe('true')
  expect(control('Replay').getAttribute('aria-disabled')).toBe('false')
  expect(caretBlinks()).toBe('true')
})

test('Replay from the end starts the first line again from nothing', async () => {
  // Arrange
  await drawLine()
  await press('Skip to end')

  // Act
  await press('Replay')

  // Assert
  expect(typedText()).toBe('')
  expect(stateName()).toBe('Caret at rest')
  expect(message()).toBe('Replaying from the first line.')
  expect(control('Pause').getAttribute('aria-disabled')).toBe('false')
})

test('a system that asks for less motion shows the first line whole with a steady caret, types nothing, and turns the controls off', async () => {
  // Arrange
  isReduced = true
  await drawLine()

  // Act
  await wait(20_000)
  await press('Replay')
  await press('Skip to end')
  await press('Pause')

  // Assert
  expect(typedText()).toBe('Plan the week in one place.')
  expect(stateName()).toBe('Reduced motion')
  expect(caretBlinks()).toBe('false')
  expect(container.querySelector('[data-effect-detail]')?.textContent).toBe(
    'Line 1 of 3',
  )
  expect(control('Pause').getAttribute('aria-disabled')).toBe('true')
  expect(control('Replay').getAttribute('aria-disabled')).toBe('true')
  expect(control('Skip to end').getAttribute('aria-disabled')).toBe('true')
  expect(message()).toBe(
    'The system asks for less motion, so the first line is shown whole and the controls are off.',
  )
})

test('a system that starts asking for less motion in the middle of a line shows the line whole and stops', async () => {
  // Arrange
  await drawLine()
  await wait(450)
  await waitTicks(3, 70)

  // Act
  isReduced = true
  await act(async () => {
    // Each part that watches the setting hears the change
    for (const listener of motionListeners) {
      listener()
    }
  })
  await wait(10_000)

  // Assert
  expect(typedText()).toBe('Plan the week in one place.')
  expect(stateName()).toBe('Reduced motion')
})

test('the caret blinks only for a reader who allows motion: the blink is written inside the no-preference media query', async () => {
  // Arrange
  await drawLine()

  // Act
  const styles = container.querySelector('style')?.textContent ?? ''
  const outsideTheQuery = styles.replace(
    /@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*\}$/u,
    '',
  )

  // Assert
  expect(styles).toContain('@media (prefers-reduced-motion: no-preference)')
  expect(styles).toContain('animation: tw-caret-blink')
  expect(outsideTheQuery.trim()).toBe('')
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
    'Typing',
    'Caret at rest',
    'Deleting',
    'Paused',
    'Finished',
    'Reduced motion',
    'Button hover',
    'Button press',
    'Button focus',
  ])
})
