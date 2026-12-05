// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Anticipation from './Anticipation.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** One animation the fake `animate` started: what it was asked for, and the way to end it. */
interface FakeRun {
  readonly target: Element
  readonly keyframes: Keyframe[]
  readonly duration: KeyframeAnimationOptions['duration']
  readonly finish: () => void
  readonly cancel: ReturnType<typeof vi.fn>
}

let runs: FakeRun[] = []
let root: Root
let container: HTMLElement

beforeEach(() => {
  runs = []
  // happy-dom has no Web Animations: each run is a promise that the test ends when it wants
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: function animate(
      this: Element,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
    ) {
      const { promise, resolve } = Promise.withResolvers<undefined>()
      const cancel = vi.fn()
      runs.push({
        target: this,
        keyframes,
        duration: options.duration,
        finish: () => {
          resolve(undefined)
        },
        cancel,
      })
      return { finished: promise, cancel }
    },
  })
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
  Reflect.deleteProperty(Element.prototype, 'animate')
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
    root.render(<Anticipation />)
  })
}

/**
 * Finds a button by the words in its text.
 *
 * @param words - Words the button's text holds.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonWith(words: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent.includes(words))
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button with ${words}.`)
  }
  return button
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param words - Words the button's text holds.
 */
function press(words: string): void {
  act(() => {
    buttonWith(words).click()
  })
}

/**
 * Finds a live icon.
 *
 * @param name - `with-wind-up` or `no-wind-up`.
 * @returns The icon.
 * @throws When the page has none.
 */
function iconOf(name: 'with-wind-up' | 'no-wind-up'): HTMLElement {
  const icon = container.querySelector<HTMLElement>(`[data-icon="${name}"]`)
  // An icon the page does not have is a mistake of the test
  if (icon === null) {
    throw new Error(`The page has no ${name} icon.`)
  }
  return icon
}

/**
 * Reads the name of the specimen's state from the status panel.
 *
 * @returns The state's name.
 */
function stateName(): string {
  return container.querySelector('[data-effect-phase]')?.textContent ?? ''
}

/**
 * Reads the sentence of the live region.
 *
 * @returns What the last press did, in words.
 */
function statusMessage(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('pressing Go starts one 900 ms animation on each icon, and only the icon with a wind-up leans back 14 px', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Go')

  // Assert
  expect(runs).toHaveLength(2)
  expect(runs[0]?.target).toBe(iconOf('with-wind-up'))
  expect(runs[0]?.duration).toBe(900)
  expect(runs[0]?.keyframes.map((frame) => frame['translate'])).toEqual([
    '0px',
    '-14px',
    'calc(100cqw - 70px)',
    'calc(100cqw - 76px)',
  ])
  expect(runs[1]?.target).toBe(iconOf('no-wind-up'))
  expect(runs[1]?.duration).toBe(900)
  expect(runs[1]?.keyframes.map((frame) => frame['translate'])).toEqual([
    '0px',
    'calc(100cqw - 70px)',
    'calc(100cqw - 76px)',
  ])
  expect(stateName()).toBe('Playing')
})

test('pressing Go three times in a row starts the move three times, and each press cancels the run before it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Go')
  press('Go')
  press('Go')

  // Assert
  expect(runs).toHaveLength(6)
  expect(runs.map((run) => run.cancel.mock.calls.length)).toEqual([
    1, 1, 1, 1, 0, 0,
  ])
  expect(stateName()).toBe('Playing')
})

test('pressing Go at the end plays the move again from the start', async () => {
  // Arrange
  await drawSpecimen()
  press('Go')
  await act(async () => {
    // Every run that was started ends by itself
    for (const run of runs) {
      run.finish()
    }
  })
  const stateBefore = stateName()

  // Act
  press('Go')

  // Assert
  expect(stateBefore).toBe('At the end')
  expect(runs).toHaveLength(4)
  expect(stateName()).toBe('Playing')
})

test('when the run ends by itself both icons rest at the end', async () => {
  // Arrange
  await drawSpecimen()
  press('Go')

  // Act
  await act(async () => {
    // Every run that was started ends by itself
    for (const run of runs) {
      run.finish()
    }
  })

  // Assert
  expect(stateName()).toBe('At the end')
  expect(iconOf('with-wind-up').dataset['at']).toBe('end')
  expect(iconOf('no-wind-up').dataset['at']).toBe('end')
})

test('At rest cancels the run that is going and puts both icons back at the start', async () => {
  // Arrange
  await drawSpecimen()
  press('Go')

  // Act
  press('At rest')

  // Assert
  expect(runs.map((run) => run.cancel.mock.calls.length)).toEqual([1, 1])
  expect(stateName()).toBe('At rest')
  expect(iconOf('with-wind-up').dataset['at']).toBe('start')
  expect(iconOf('no-wind-up').dataset['at']).toBe('start')
})

test('the end of a run that At rest cancelled leaves the icons at the start', async () => {
  // Arrange
  await drawSpecimen()
  press('Go')
  press('At rest')

  // Act
  await act(async () => {
    // Every run that was started ends by itself
    for (const run of runs) {
      run.finish()
    }
  })

  // Assert
  expect(stateName()).toBe('At rest')
  expect(iconOf('with-wind-up').dataset['at']).toBe('start')
})

test('the end of a run that a second Go replaced does not end the second run early', async () => {
  // Arrange
  await drawSpecimen()
  press('Go')
  press('Go')

  // Act
  await act(async () => {
    // The two animations that the second press replaced come to their end
    for (const run of runs.slice(0, 2)) {
      run.finish()
    }
  })

  // Assert
  expect(stateName()).toBe('Playing')
})

test('with less motion asked for Go starts no animation and both icons are at the end at once', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  press('Go')

  // Assert
  expect(runs).toHaveLength(0)
  expect(stateName()).toBe('At the end')
  expect(iconOf('with-wind-up').dataset['at']).toBe('end')
  expect(iconOf('no-wind-up').dataset['at']).toBe('end')
  expect(statusMessage()).toContain('Reduced motion is on')
})

test('with less motion asked for the note says Go puts both icons at the end at once, and with motion allowed it says Go plays the move again each time', async () => {
  // Arrange
  await drawSpecimen(true)
  const reducedText = container.textContent
  await act(async () => {
    root.unmount()
  })
  root = createRoot(container)

  // Act
  await drawSpecimen(false)

  // Assert
  expect(reducedText).toContain('Your system asks for reduced motion')
  expect(container.textContent).not.toContain(
    'Your system asks for reduced motion',
  )
  expect(container.textContent).toContain(
    'Press it again to play it again, from the start.',
  )
})

test('the sentence of the live region is new after every press, At rest and Go alike', async () => {
  // Arrange
  await drawSpecimen()
  const messages = [statusMessage()]

  // Act
  for (const words of ['Go', 'Go', 'Go', 'At rest', 'At rest']) {
    press(words)
    messages.push(statusMessage())
  }

  // Assert
  expect(new Set(messages).size).toBe(6)
  expect(messages.slice(1)).toEqual([
    'Go: played once. The icon with a wind-up leaned back first, then both travelled and settled.',
    'Go: played 2 times. The icon with a wind-up leaned back first, then both travelled and settled.',
    'Go: played 3 times. The icon with a wind-up leaned back first, then both travelled and settled.',
    'At rest: both icons are back at the start. Pressed once.',
    'At rest: both icons are back at the start. Pressed 2 times.',
  ])
})

test('the button that the icons are in is the one that is pressed, and Go stays pressed when it is pressed again', async () => {
  // Arrange
  await drawSpecimen()
  const before = [
    buttonWith('At rest').getAttribute('aria-pressed'),
    buttonWith('Go').getAttribute('aria-pressed'),
  ]

  // Act
  press('Go')
  press('Go')

  // Assert
  expect(before).toEqual(['true', 'false'])
  expect(buttonWith('At rest').getAttribute('aria-pressed')).toBe('false')
  expect(buttonWith('Go').getAttribute('aria-pressed')).toBe('true')
})

test('the two buttons stand in a group named Icon', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const group = container.querySelector('fieldset')

  // Assert
  expect(group?.querySelector('legend')?.textContent).toBe('Icon')
  expect(group?.querySelectorAll('button')).toHaveLength(2)
})

test('leaving the page cancels the run that is going', async () => {
  // Arrange
  await drawSpecimen()
  press('Go')

  // Act
  act(() => {
    root.unmount()
  })

  // Assert
  expect(runs.map((run) => run.cancel.mock.calls.length)).toEqual([1, 1])
})

test('the state key names every state: at rest, playing, at the end, reduced motion, hover, press and focus', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'At rest',
    'Playing',
    'At the end',
    'Reduced motion',
    'Hover',
    'Press',
    'Focus',
  ])
})
