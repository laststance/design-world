// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import AdditiveAnimation from './AdditiveAnimation.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** One animation the fake `animate` started: what it was asked for, and the way to end it. */
interface FakeMove {
  readonly target: Element
  readonly keyframes: Keyframe[]
  readonly composite: CompositeOperation | undefined
  readonly finish: () => void
  readonly cancel: ReturnType<typeof vi.fn>
}

let moves: FakeMove[] = []
let root: Root
let container: HTMLElement

beforeEach(() => {
  moves = []
  // happy-dom has no Web Animations: each move is a promise that the test ends when it wants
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
      moves.push({
        target: this,
        keyframes,
        composite: options.composite,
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
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, 'animate')
})

/**
 * Gives the page a `KeyframeEffect` that keeps the `composite` it was made with, as a browser that has the option does.
 *
 * @returns Nothing: the global is stubbed.
 */
function giveBrowserCompositeAdd(): void {
  vi.stubGlobal(
    'KeyframeEffect',
    class FakeKeyframeEffect {
      readonly composite: string

      constructor(
        _target: null,
        _keyframes: unknown[],
        options: { composite: string },
      ) {
        this.composite = options.composite
      }
    },
  )
}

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
    root.render(<AdditiveAnimation />)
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
 * Finds the box of a lane.
 *
 * @param lane - `replace` or `add`.
 * @returns The box.
 * @throws When the page has none.
 */
function boxOf(lane: 'replace' | 'add'): HTMLElement {
  const box = container.querySelector<HTMLElement>(`[data-box="${lane}"]`)
  // A lane the page does not have is a mistake of the test
  if (box === null) {
    throw new Error(`The page has no ${lane} box.`)
  }
  return box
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
 * Ends every move that has not ended, and lets the page settle.
 *
 * @returns Nothing: the page is at rest when it resolves.
 */
async function finishMoves(): Promise<void> {
  await act(async () => {
    // Finish every move that still runs, so that the page settles
    for (const move of moves) {
      move.finish()
    }
  })
}

test('pressing Right starts one move in each lane: the Replace lane with absolute places, the Add lane with only its distance', async () => {
  // Arrange
  giveBrowserCompositeAdd()
  await drawSpecimen()

  // Act
  press('Right')

  // Assert
  expect(moves).toHaveLength(2)
  expect(moves[0]?.target).toBe(boxOf('replace'))
  expect(moves[0]?.composite).toBe('replace')
  expect(moves[0]?.keyframes).toEqual([
    { transform: 'translate(0px, 0px)' },
    { transform: 'translate(50px, 0px)' },
  ])
  expect(moves[1]?.target).toBe(boxOf('add'))
  expect(moves[1]?.composite).toBe('add')
  expect(moves[1]?.keyframes).toEqual([
    { transform: 'translate(-50px, 0px)' },
    { transform: 'translate(0px, 0px)' },
  ])
  expect(boxOf('replace').style.transform).toBe('translate(50px, 0px)')
  expect(boxOf('add').style.transform).toBe('translate(50px, 0px)')
  expect(stateName()).toBe('One move running')
})

test('a second press while the first move runs stacks a second move on each box and says the Replace lane jumped', async () => {
  // Arrange
  giveBrowserCompositeAdd()
  await drawSpecimen()
  press('Right')

  // Act
  press('Down')

  // Assert
  expect(moves).toHaveLength(4)
  expect(stateName()).toBe('Moves stacked')
  expect(container.querySelector('[role="status"]')?.textContent).toContain(
    'The Replace lane jumped',
  )
  expect(boxOf('add').style.transform).toBe('translate(50px, 50px)')
})

test('the Replace lane reads out one jump and the Add lane none after two stacked moves', async () => {
  // Arrange
  giveBrowserCompositeAdd()
  await drawSpecimen()
  press('Right')

  // Act
  press('Down')

  // Assert
  expect(
    container.querySelector('[data-readout="replace"]')?.textContent,
  ).toContain('Jumps: 1')
  expect(
    container.querySelector('[data-readout="add"]')?.textContent,
  ).toContain('Jumps: 0')
})

test('when the moves end the state is Settled and both lanes read the same ending', async () => {
  // Arrange
  giveBrowserCompositeAdd()
  await drawSpecimen()
  press('Right')
  press('Down')

  // Act
  await finishMoves()

  // Assert
  expect(stateName()).toBe('Settled')
  expect(
    container.querySelector('[data-readout="replace"]')?.textContent,
  ).toContain('Ends at (50, 50)')
  expect(
    container.querySelector('[data-readout="add"]')?.textContent,
  ).toContain('Ends at (50, 50)')
})

test('with less motion asked for no animation starts and both boxes are at the end place at once', async () => {
  // Arrange
  giveBrowserCompositeAdd()
  await drawSpecimen(true)

  // Act
  press('Right')

  // Assert
  expect(moves).toHaveLength(0)
  expect(boxOf('replace').style.transform).toBe('translate(50px, 0px)')
  expect(boxOf('add').style.transform).toBe('translate(50px, 0px)')
  expect(stateName()).toBe('Cut to the end')
})

test('a browser without composite add moves the Replace lane and cuts the Add lane to the end', async () => {
  // Arrange
  vi.stubGlobal('KeyframeEffect', undefined)
  await drawSpecimen()

  // Act
  press('Right')

  // Assert
  expect(moves).toHaveLength(1)
  expect(moves[0]?.target).toBe(boxOf('replace'))
  expect(boxOf('add').style.transform).toBe('translate(50px, 0px)')
  expect(container.querySelector('[role="status"]')?.textContent).toContain(
    'This browser has no composite add',
  )
})

test('a direction toward a wall is dashed and dim, and pressing it moves nothing', async () => {
  // Arrange
  giveBrowserCompositeAdd()
  await drawSpecimen()

  // Act
  press('Left')

  // Assert
  expect(buttonWith('Left').hasAttribute('data-disabled')).toBe(true)
  expect(moves).toHaveLength(0)
  expect(stateName()).toBe('Idle')
})

test('Reset cancels the moves that run and puts both boxes back in the corner', async () => {
  // Arrange
  giveBrowserCompositeAdd()
  await drawSpecimen()
  press('Right')

  // Act
  press('Reset')

  // Assert
  expect(moves[0]?.cancel).toHaveBeenCalled()
  expect(moves[1]?.cancel).toHaveBeenCalled()
  expect(boxOf('replace').style.transform).toBe('')
  expect(boxOf('add').style.transform).toBe('')
  expect(stateName()).toBe('Idle')
})

test('the demo presses Right at once and Down 400 ms later, so the second move starts while the first runs', async () => {
  // Arrange
  vi.useFakeTimers()
  giveBrowserCompositeAdd()
  await drawSpecimen()

  // Act
  press('Demo')
  const movesAtOnce = moves.length
  await act(async () => {
    await vi.advanceTimersByTimeAsync(400)
  })

  // Assert
  expect(movesAtOnce).toBe(2)
  expect(moves).toHaveLength(4)
  expect(stateName()).toBe('Moves stacked')
})

test('Reset drops a demo that is still waiting for its second press', async () => {
  // Arrange
  vi.useFakeTimers()
  giveBrowserCompositeAdd()
  await drawSpecimen()
  press('Demo')

  // Act
  press('Reset')
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })

  // Assert
  expect(stateName()).toBe('Idle')
  expect(moves).toHaveLength(2)
})
