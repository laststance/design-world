// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import RotatingWords from './RotatingWords.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The listeners the page registered on the reduced-motion query, so that a test can change the setting. */
let motionListeners: Array<() => void>
/** Whether the test's system asks for less motion. */
let isReduced: boolean
/** Whether the test's browser draws a focus ring for the element that took the focus: the keyboard did it. */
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
async function drawHeadline(): Promise<void> {
  await act(async () => {
    root.render(<RotatingWords />)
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
 * Gives the word on show: the one the slot marks current.
 *
 * @returns The word's text.
 */
function wordOnShow(): string {
  return container.querySelector('[data-position="current"]')?.textContent ?? ''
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
 * Sends a pointer event to the headline's block.
 *
 * @param type - `pointerover` to arrive, `pointerout` to leave.
 * @param pointerType - `mouse`, `pen` or `touch`.
 * @returns Nothing.
 */
async function pointer(type: string, pointerType: string): Promise<void> {
  const hero = container.querySelector('[data-rotation-hero]')
  await act(async () => {
    hero?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerType,
        relatedTarget: null,
      }),
    )
  })
}

test('the headline is read once with every word, and only the first word shows at the start', async () => {
  // Arrange
  await drawHeadline()

  // Act
  const heading = container.querySelector('h1')

  // Assert
  expect(heading?.querySelector('.sr-only')?.textContent).toBe(
    'Made for cleaners, florists, tutors, bakers and plumbers',
  )
  expect(heading?.querySelector('[aria-hidden="true"]')).not.toBeNull()
  expect(wordOnShow()).toBe('cleaners')
  expect(stateName()).toBe('Playing')
})

test('the word changes by itself every 2.4 seconds and wraps from the last word to the first', async () => {
  // Arrange
  await drawHeadline()

  // Act
  await wait(2400)
  const afterOne = wordOnShow()
  // Each word's timer starts once the page has drawn the word before it, so the words come one wait at a time
  for (let turn = 0; turn < 4; turn += 1) {
    await wait(2400)
  }
  const afterFive = wordOnShow()

  // Assert
  expect(afterOne).toBe('florists')
  expect(afterFive).toBe('cleaners')
})

test('Pause holds the word and says so, and Play lets the words move again', async () => {
  // Arrange
  await drawHeadline()

  // Act
  await press('Pause')
  await wait(10_000)
  const whilePaused = {
    word: wordOnShow(),
    state: stateName(),
    message: container.querySelector('[role="status"]')?.textContent,
  }
  await press('Play')
  await wait(2400)

  // Assert
  expect(whilePaused).toEqual({
    word: 'cleaners',
    state: 'Paused',
    message: 'Paused on cleaners.',
  })
  expect(wordOnShow()).toBe('florists')
  expect(stateName()).toBe('Playing')
})

test('a mouse resting on the headline holds the word, and leaving lets it move on', async () => {
  // Arrange
  await drawHeadline()

  // Act
  await pointer('pointerover', 'mouse')
  await wait(10_000)
  const whileHeld = { word: wordOnShow(), state: stateName() }
  await pointer('pointerout', 'mouse')
  await wait(2400)

  // Assert
  expect(whileHeld).toEqual({ word: 'cleaners', state: 'Held by pointer' })
  expect(wordOnShow()).toBe('florists')
})

test('a finger on the headline does not hold the words', async () => {
  // Arrange
  await drawHeadline()

  // Act
  await pointer('pointerover', 'touch')
  await wait(2400)

  // Assert
  expect(wordOnShow()).toBe('florists')
  expect(stateName()).toBe('Playing')
})

test('the keyboard focus on a control holds the word, and Play lets it move while the focus stays', async () => {
  // Arrange
  await drawHeadline()

  // Act
  await act(async () => {
    control('Next word').focus()
  })
  await wait(10_000)
  const whileHeld = { word: wordOnShow(), state: stateName() }
  await press('Pause')
  await press('Play')
  await wait(2400)

  // Assert
  expect(whileHeld).toEqual({ word: 'cleaners', state: 'Held by focus' })
  expect(wordOnShow()).toBe('florists')
  expect(stateName()).toBe('Playing')
})

test('a mouse press that focuses a control does not hold the words', async () => {
  // Arrange
  await drawHeadline()
  isFocusVisible = false

  // Act
  await act(async () => {
    control('Next word').focus()
  })
  await wait(2400)

  // Assert
  expect(stateName()).toBe('Playing')
  expect(wordOnShow()).toBe('florists')
})

test('focus that leaves the block frees the words, and focus that moves between its controls does not start a new hold', async () => {
  // Arrange
  await drawHeadline()
  const outside = document.body.appendChild(document.createElement('button'))
  await act(async () => {
    control('Pause').focus()
  })

  // Act
  await act(async () => {
    control('Next word').focus()
  })
  const betweenControls = stateName()
  await act(async () => {
    outside.focus()
  })
  await wait(2400)

  // Assert
  expect(betweenControls).toBe('Held by focus')
  expect(stateName()).toBe('Playing')
  expect(wordOnShow()).toBe('florists')
})

test('Next word and Previous word step by hand, wrap round, and say which word is on show', async () => {
  // Arrange
  await drawHeadline()

  // Act
  await press('Previous word')
  const wrappedBack = wordOnShow()
  const message = container.querySelector('[role="status"]')?.textContent
  await press('Next word')
  await press('Next word')

  // Assert
  expect(wrappedBack).toBe('plumbers')
  expect(message).toBe('Word 5 of 5: plumbers.')
  expect(wordOnShow()).toBe('florists')
})

test('One word only leaves a single word that stands still, with the three buttons disabled', async () => {
  // Arrange
  await drawHeadline()

  // Act
  await press('One word only')
  await wait(10_000)

  // Assert
  expect(stateName()).toBe('Single word')
  expect(container.querySelectorAll('h1 [data-word-slot] > span')).toHaveLength(
    1,
  )
  expect(
    container.querySelector('h1 [data-position="current"]')?.textContent,
  ).toBe('cleaners')
  expect(control('Previous word').disabled).toBe(true)
  expect(control('Pause').disabled).toBe(true)
  expect(control('Next word').disabled).toBe(true)
  expect(container.querySelector('h1 .sr-only')?.textContent).toBe(
    'Made for cleaners',
  )
  expect(control('One word only').getAttribute('aria-pressed')).toBe('true')
})

test('with the word list restored the words rotate again', async () => {
  // Arrange
  await drawHeadline()
  await press('One word only')

  // Act
  await press('One word only')
  await wait(2400)

  // Assert
  expect(stateName()).toBe('Playing')
  expect(wordOnShow()).toBe('florists')
})

test('a system that asks for less motion starts stopped on the first word, keeps it there, and Next word still steps', async () => {
  // Arrange
  isReduced = true
  await drawHeadline()

  // Act
  await wait(10_000)
  const whileWaiting = { word: wordOnShow(), state: stateName() }
  await press('Next word')

  // Assert
  expect(whileWaiting).toEqual({ word: 'cleaners', state: 'Reduced motion' })
  expect(wordOnShow()).toBe('florists')
  expect(control('Play').textContent.trim()).toBe('Play')
})

test('a system that starts asking for less motion while the page is open stops the words', async () => {
  // Arrange
  await drawHeadline()
  await wait(2400)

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
  expect(wordOnShow()).toBe('florists')
  expect(stateName()).toBe('Reduced motion')
})

test('the key under the headline names all eight states, each as a heading', async () => {
  // Arrange
  await drawHeadline()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Playing',
    'Paused',
    'Held by pointer',
    'Held by focus',
    'Single word',
    'Reduced motion',
    'Button hover',
    'Button press',
  ])
})
