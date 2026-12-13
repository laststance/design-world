// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import PullToRefresh from './PullToRefresh.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<PullToRefresh />)
  })
}

/**
 * Finds the button whose words are exactly the given text.
 *
 * @param name - The words of the button.
 * @returns The button.
 * @throws When the page has no such button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === name,
  )
  // A page without the button is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The page has no button named "${name}".`)
  }
  return found
}

/**
 * Finds the scroller that holds the notices.
 *
 * @returns The scroller.
 * @throws When the page has none.
 */
function scroller(): HTMLElement {
  const found = container.querySelector<HTMLElement>(
    '[aria-label="Workshop notices, pull down to refresh"]',
  )
  // A page without the scroller is a mistake the test must show
  if (found === null) {
    throw new Error('The page has no scroller of notices.')
  }
  return found
}

/**
 * Reads the phase the status panel names.
 *
 * @returns Its words.
 */
function phaseShown(): string {
  return container.querySelector('[data-refresh-phase]')?.textContent ?? ''
}

/**
 * Reads what the live region says.
 *
 * @returns Its words.
 */
function liveWords(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Sends one pointer event to an element, as a finger does.
 *
 * @param target - What the finger is on.
 * @param type - The event.
 * @param clientY - Where the finger is, down the window.
 */
function pointer(target: Element, type: string, clientY: number): void {
  act(() => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        clientY,
        pointerId: 7,
        pointerType: 'touch',
      }),
    )
  })
}

/**
 * Presses a button, as a click does.
 *
 * @param name - The words of the button.
 */
function press(name: string): void {
  act(() => {
    buttonNamed(name).click()
  })
}

/**
 * Lets the timer of a refresh run out.
 */
function waitForTheRefresh(): void {
  act(() => {
    vi.advanceTimersByTime(1200)
  })
}

test('pressing Refresh refreshes the board: three notices come to the top marked New, and the status line counts them', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Refresh')
  const during = [phaseShown(), liveWords()]
  waitForTheRefresh()

  // Assert
  expect(during).toEqual(['Refreshing', 'Refreshing the notices.'])
  expect(phaseShown()).toBe('Refreshed')
  expect(liveWords()).toBe('3 new notices at the top.')
  expect(container.querySelectorAll('li')[0]?.textContent).toContain(
    'Glaze test tiles are out of the kiln',
  )
  expect(
    Array.from(container.querySelectorAll('li')).filter((row) =>
      row.textContent.endsWith('New'),
    ),
  ).toHaveLength(3)
})

test('a finger pulled past the threshold reads Ready to release, and its release refreshes the board', async () => {
  // Arrange
  await drawSpecimen()
  const list = scroller()

  // Act
  pointer(list, 'pointerdown', 100)
  pointer(list, 'pointermove', 160)
  const short = phaseShown()
  pointer(list, 'pointermove', 260)
  const past = phaseShown()
  pointer(list, 'pointerup', 260)

  // Assert
  expect([short, past]).toEqual(['Pulling', 'Ready to release'])
  expect(phaseShown()).toBe('Refreshing')
})

test('a finger let go short of the threshold springs the list back without a refresh', async () => {
  // Arrange
  await drawSpecimen()
  const list = scroller()

  // Act
  pointer(list, 'pointerdown', 100)
  pointer(list, 'pointermove', 180)
  pointer(list, 'pointerup', 180)

  // Assert
  expect(phaseShown()).toBe('Resting')
  expect(liveWords()).toBe('')
})

test('a pull the browser takes back ends at rest, and a move with no pull under way moves nothing', async () => {
  // Arrange
  await drawSpecimen()
  const list = scroller()

  // Act
  pointer(list, 'pointermove', 300)
  const beforeAnyPull = phaseShown()
  pointer(list, 'pointerdown', 100)
  pointer(list, 'pointermove', 300)
  pointer(list, 'pointercancel', 300)

  // Assert
  expect(beforeAnyPull).toBe('Resting')
  expect(phaseShown()).toBe('Resting')
})

test('a refresh asked to fail keeps the notices, unticks Make the next refresh fail and offers Try again, which refreshes', async () => {
  // Arrange
  await drawSpecimen()
  const failSwitch = container.querySelector<HTMLInputElement>(
    'input[type="checkbox"]',
  )

  // Act
  act(() => {
    failSwitch?.click()
  })
  press('Refresh')
  waitForTheRefresh()
  const failed = [phaseShown(), liveWords(), failSwitch?.checked]
  press('Try again')
  waitForTheRefresh()

  // Assert
  expect(failed).toEqual([
    'Failed',
    'The refresh failed. The notices below are as they were. Try again.',
    false,
  ])
  expect(phaseShown()).toBe('Refreshed')
})

test('Try again hands the focus to the notices as it goes, so that the focus never falls to the page body', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click()
  })
  press('Refresh')
  waitForTheRefresh()
  const tryAgain = buttonNamed('Try again')
  tryAgain.focus()

  // Act
  press('Try again')

  // Assert
  expect(document.activeElement).toBe(scroller())
})

test('a press on Try again inside the list starts no pull', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click()
  })
  press('Refresh')
  waitForTheRefresh()

  // Act
  pointer(buttonNamed('Try again'), 'pointerdown', 100)
  pointer(scroller(), 'pointermove', 300)

  // Assert
  expect(phaseShown()).toBe('Failed')
})

test('the list away from its top lets a finger scroll both ways, and back at its top keeps the downward pull for itself', async () => {
  // Arrange
  await drawSpecimen()
  const list = scroller()

  // Act
  list.scrollTop = 80
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })
  const awayFromTop = list.className
  pointer(list, 'pointerdown', 100)
  pointer(list, 'pointermove', 300)
  const pulledAwayFromTop = phaseShown()
  pointer(list, 'pointerup', 300)
  list.scrollTop = 0
  act(() => {
    list.dispatchEvent(new Event('scroll'))
  })

  // Assert
  expect(awayFromTop).toContain('touch-pan-y')
  expect(pulledAwayFromTop).toBe('Resting')
  expect(list.className).toContain('touch-pan-down')
})

test('Start over puts the first notices back at rest', async () => {
  // Arrange
  await drawSpecimen()
  press('Refresh')
  waitForTheRefresh()

  // Act
  press('Start over')

  // Assert
  expect(phaseShown()).toBe('Resting')
  expect(container.querySelectorAll('ul[aria-label] > li')).toHaveLength(8)
})
