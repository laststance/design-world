// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import Habits from './Habits.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The shines the fake `animate` started, one for each band of light that was asked to cross a badge. */
let shines: Element[] = []

beforeEach(() => {
  shines = []
  // happy-dom has no Web Animations: the test records which element was asked to shine
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: function animate(this: Element) {
      shines.push(this)
      return { cancel: vi.fn() }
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
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, 'animate')
})

/**
 * Draws the specimen on a screen that does, or does not, ask for less motion.
 *
 * @param isMotionReduced - Whether the person's system asks for less motion.
 * @param initialState - The state the host starts the specimen in.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  isMotionReduced = false,
  initialState: SpecimenState = 'closed',
): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isMotionReduced,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<Habits initialState={initialState} />)
  })
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param name - The button's words.
 * @throws When the page has no such button.
 */
function press(name: string): void {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === name,
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  act(() => {
    button.click()
  })
}

/**
 * Reads the announcement strip's sentence.
 *
 * @returns The text of the live region.
 */
function announcement(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the status that one badge's card carries.
 *
 * @param id - The badge's id.
 * @returns The status, such as `just-unlocked`, or an empty string for a badge the page does not have.
 */
function statusOfBadge(id: string): string {
  const card = container.querySelector(`li[data-badge="${id}"]`)
  return card?.getAttribute('data-status') ?? ''
}

test('the specimen starts with every badge locked and the last one hidden', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const statuses = ['three-walks', 'three-notes', 'both-feet', 'full-set'].map(
    statusOfBadge,
  )

  // Assert
  expect(statuses).toEqual(['locked', 'locked', 'locked', 'hidden'])
  expect(announcement()).toBe(
    'Nothing logged yet. Log a walk or write a note to fill the badges.',
  )
})

test('logging a walk fills the progress bar of Three walks to 1 of 3 and says so in the live region', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Log a walk')

  // Assert
  const bar = container.querySelector(
    'li[data-badge="three-walks"] [role="progressbar"]',
  )
  expect(bar?.getAttribute('aria-valuetext')).toBe('1 of 3')
  expect(announcement()).toBe('Walk 1 logged. Three walks is 1 of 3.')
})

test('the third walk unlocks Three walks and announces it in words', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Log a walk')
  press('Log a walk')
  press('Log a walk')

  // Assert
  expect(statusOfBadge('three-walks')).toBe('just-unlocked')
  expect(announcement()).toBe('Walk 3 logged. Unlocked: Three walks.')
  expect(
    container.querySelector('li[data-badge="three-walks"]')?.textContent,
  ).toContain('New')
})

test('a band of light crosses the badge that was just unlocked when motion is allowed', async () => {
  // Arrange
  await drawSpecimen(false)

  // Act
  press('Log a walk')
  press('Log a walk')
  press('Log a walk')

  // Assert
  expect(shines).toHaveLength(1)
  expect(shines[0]?.closest('li')?.getAttribute('data-badge')).toBe(
    'three-walks',
  )
})

test('no band of light is drawn when the system asks for less motion, and the New tag still shows', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  press('Write a note')
  press('Write a note')
  press('Write a note')

  // Assert
  expect(shines).toHaveLength(0)
  expect(statusOfBadge('three-notes')).toBe('just-unlocked')
  expect(
    container.querySelector('li[data-badge="three-notes"]')?.textContent,
  ).toContain('New')
})

test('a hidden badge shows no name until it is earned and then reveals it', async () => {
  // Arrange
  await drawSpecimen()
  const hiddenText = container.querySelector(
    'li[data-badge="full-set"]',
  )?.textContent

  // Act
  for (const name of [
    'Log a walk',
    'Log a walk',
    'Write a note',
    'Write a note',
    'Log a walk',
    'Write a note',
  ]) {
    press(name)
  }

  // Assert
  expect(hiddenText).toContain('Hidden badge')
  expect(hiddenText).not.toContain('Full set')
  expect(statusOfBadge('full-set')).toBe('just-unlocked')
  expect(
    container.querySelector('li[data-badge="full-set"]')?.textContent,
  ).toContain('Earned by unlocking the other three badges')
})

test('Reset locks every badge again and clears the counts', async () => {
  // Arrange
  await drawSpecimen()
  press('Log a walk')
  press('Log a walk')
  press('Log a walk')

  // Act
  press('Reset')

  // Assert
  expect(statusOfBadge('three-walks')).toBe('locked')
  expect(container.querySelector('[data-count="walks"]')?.textContent).toBe('0')
  expect(announcement()).toBe('Progress reset. Every badge is locked again.')
})

test('the open state starts with a just unlocked badge, an unlocked one and one in progress', async () => {
  // Arrange
  await drawSpecimen(false, 'open')

  // Act
  const statuses = ['three-walks', 'three-notes', 'both-feet', 'full-set'].map(
    statusOfBadge,
  )

  // Assert
  expect(statuses).toEqual([
    'in-progress',
    'just-unlocked',
    'unlocked',
    'hidden',
  ])
})

test('the key under the badges names all five statuses', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Locked',
    'In progress',
    'Just unlocked',
    'Unlocked',
    'Hidden until earned',
  ])
})
