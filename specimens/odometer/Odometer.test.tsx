// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Odometer from './Odometer.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** One animation the fake `animate` started: what it was asked for, and the way to end it. */
interface FakeRoll {
  readonly target: Element
  readonly keyframes: Keyframe[]
  readonly finish: () => void
  readonly cancel: ReturnType<typeof vi.fn>
}

let rolls: FakeRoll[] = []
let root: Root
let container: HTMLElement

beforeEach(() => {
  rolls = []
  // happy-dom has no Web Animations: each roll is a promise that the test ends when it wants
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: function animate(this: Element, keyframes: Keyframe[]) {
      const { promise, resolve } = Promise.withResolvers<undefined>()
      const cancel = vi.fn()
      rolls.push({
        target: this,
        keyframes,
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
    root.render(<Odometer />)
  })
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
  ).find((candidate) => candidate.textContent === name)
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param name - The button's words.
 */
function press(name: string): void {
  act(() => {
    buttonNamed(name).click()
  })
}

/**
 * Ends every roll that has not ended, and lets the page settle.
 *
 * @returns Nothing: the page is at rest when it resolves.
 */
async function finishRolls(): Promise<void> {
  await act(async () => {
    // Every reel that is still rolling lands on its digit
    for (const roll of rolls) {
      roll.finish()
    }
  })
}

/**
 * Reads the name of the odometer's state from the status panel.
 *
 * @returns The name, such as `Rolling up`.
 */
function phaseName(): string {
  return container.querySelector('[data-odometer-phase]')?.textContent ?? ''
}

/**
 * Reads the value as the odometer's text for a screen reader says it.
 *
 * @returns The sentence, such as `Parcels shipped this week: 1,249`.
 */
function spokenValue(): string {
  return container.querySelector('[data-odometer-value]')?.textContent ?? ''
}

/**
 * Reads the digits the reels hold, left to right, one string for each column.
 *
 * @returns The cells of each column.
 */
function columnsOnPage(): string[] {
  return Array.from(
    container.querySelectorAll('[data-reels] [data-column]'),
    (column) => column.textContent,
  )
}

test('the odometer starts at 1,248 at rest, with the value as text and the reels hidden from assistive technology', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const reels = container.querySelector('[data-reels]')

  // Assert
  expect(phaseName()).toBe('Idle')
  expect(spokenValue()).toBe('Parcels shipped this week: 1,248')
  expect(columnsOnPage()).toEqual(['1,', '2', '4', '8'])
  expect(reels?.getAttribute('aria-hidden')).toBe('true')
  expect(rolls).toHaveLength(0)
})

test('plus one rolls the ones reel up from 8 to 9, names the state Rolling up, and ends at rest on 1,249', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('+1')
  const whileRolling = phaseName()
  const cellsWhileRolling = columnsOnPage()
  await finishRolls()

  // Assert
  expect(whileRolling).toBe('Rolling up')
  expect(cellsWhileRolling).toEqual(['1,', '2', '4', '89'])
  expect(rolls).toHaveLength(1)
  expect(rolls[0]?.keyframes).toEqual([
    { transform: 'translateY(-0em)' },
    { transform: 'translateY(-1.1em)' },
  ])
  expect(phaseName()).toBe('Idle')
  expect(spokenValue()).toBe('Parcels shipped this week: 1,249')
  expect(columnsOnPage()).toEqual(['1,', '2', '4', '9'])
  expect(rolls[0]?.cancel).toHaveBeenCalled()
})

test('minus one rolls the ones reel down, with the new digit coming from above', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('−1')
  const whileRolling = phaseName()
  const cellsWhileRolling = columnsOnPage()

  // Assert
  expect(whileRolling).toBe('Rolling down')
  expect(cellsWhileRolling).toEqual(['1,', '2', '4', '78'])
  expect(rolls[0]?.keyframes).toEqual([
    { transform: 'translateY(-1.1em)' },
    { transform: 'translateY(-0em)' },
  ])
})

test('plus ten rolls the tens reel and leaves the ones where they are', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('+10')
  await finishRolls()

  // Assert
  expect(rolls).toHaveLength(1)
  expect(spokenValue()).toBe('Parcels shipped this week: 1,258')
  expect(columnsOnPage()).toEqual(['1,', '2', '5', '8'])
})

test('a carry rolls every digit that changes, not only the last one', async () => {
  // Arrange
  await drawSpecimen()
  typeIntoField('1999')
  await finishRolls()
  const rollsBefore = rolls.length

  // Act
  press('+1')
  const stripRolls = rolls
    .slice(rollsBefore)
    .filter((roll) => roll.keyframes.some((frame) => 'transform' in frame))
  await finishRolls()

  // Assert
  expect(stripRolls).toHaveLength(4)
  expect(spokenValue()).toBe('Parcels shipped this week: 2,000')
})

test('the number grows by a digit when it passes 999, and the new reel opens as the others roll', async () => {
  // Arrange
  await drawSpecimen()
  typeIntoField('999')
  await finishRolls()
  const rollsBefore = rolls.length

  // Act
  press('+1')
  const phaseWhileRolling = phaseName()
  const widths = rolls
    .slice(rollsBefore)
    .filter((roll) => roll.keyframes.some((frame) => 'width' in frame))
  await finishRolls()

  // Assert
  expect(phaseWhileRolling).toBe('Digit added')
  expect(widths).toHaveLength(1)
  expect(columnsOnPage()).toEqual(['1,', '0', '0', '0'])
})

test('reset rolls the number down to 0, removes its digits, and ends At zero with minus one disabled', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Reset to 0')
  const phaseWhileRolling = phaseName()
  await finishRolls()

  // Assert
  expect(phaseWhileRolling).toBe('Digit removed')
  expect(phaseName()).toBe('At zero')
  expect(columnsOnPage()).toEqual(['0'])
  expect(buttonNamed('−1').getAttribute('aria-disabled')).toBe('true')
  expect(buttonNamed('+1').getAttribute('aria-disabled')).not.toBe('true')
})

test('Random sets the value to a draw of the random source, and rolls to it', async () => {
  // Arrange
  await drawSpecimen()
  const draws = [0.5, 0.5]
  vi.spyOn(Math, 'random').mockImplementation(() => draws.shift() ?? 0)

  // Act
  press('Random')
  await finishRolls()

  // Assert
  expect(spokenValue()).toBe('Parcels shipped this week: 5,000')
  expect(container.querySelector('[data-odometer-message]')?.textContent).toBe(
    'Rolled up to 5,000.',
  )
})

test('a value typed in the field past the highest value stops at the highest, where plus one and plus ten are disabled', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeIntoField('99999999')
  await finishRolls()

  // Assert
  expect(phaseName()).toBe('At the maximum')
  expect(spokenValue()).toBe('Parcels shipped this week: 9,999,999')
  expect(buttonNamed('+1').getAttribute('aria-disabled')).toBe('true')
  expect(buttonNamed('+10').getAttribute('aria-disabled')).toBe('true')
  expect(buttonNamed('−1').getAttribute('aria-disabled')).not.toBe('true')
})

test('a second press in the middle of a roll cancels the first roll, and the end of the first roll does not stop the second', async () => {
  // Arrange
  await drawSpecimen()
  press('+1')
  const firstRoll = rolls[0]

  // Act
  press('+1')
  await act(async () => {
    firstRoll?.finish()
  })
  const phaseAfterFirstEnds = phaseName()
  await finishRolls()

  // Assert
  expect(firstRoll?.cancel).toHaveBeenCalled()
  expect(phaseAfterFirstEnds).toBe('Rolling up')
  expect(phaseName()).toBe('Idle')
  expect(spokenValue()).toBe('Parcels shipped this week: 1,250')
})

test('with less motion asked for, the digits change at once, nothing rolls, and the panel says so', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  press('+1')

  // Assert
  expect(rolls).toHaveLength(0)
  expect(phaseName()).toBe('Idle')
  expect(columnsOnPage()).toEqual(['1,', '2', '4', '9'])
  expect(container.querySelector('[data-odometer-message]')?.textContent).toBe(
    'Changed to 1,249 at once, with no roll.',
  )
  expect(container.textContent).toContain('Digits change at once')
})

test('the key names every state of the odometer, and each sample is hidden from assistive technology', async () => {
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
    'Idle',
    'Rolling up',
    'Rolling down',
    'Digit added',
    'Digit removed',
    'At zero',
    'At the maximum',
    'Reduced motion',
    'Hover',
    'Focus',
    'Press',
  ])
  expect(samplesAreHidden).toBe(true)
})

/**
 * Types a number into the field the way a person does: the input's value changes and an input event follows.
 *
 * @param text - What is typed.
 */
function typeIntoField(text: string): void {
  const input = container.querySelector<HTMLInputElement>('input')
  act(() => {
    // React listens to the native value setter, so the value is set through the prototype
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(input, text)
    input?.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
