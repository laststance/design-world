// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import TouchScreen from './TouchScreen.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws the specimen.
 *
 * @param initialState - The state the host starts the specimen in.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  initialState: SpecimenState = 'closed',
): Promise<void> {
  await act(async () => {
    root.render(<TouchScreen initialState={initialState} />)
  })
}

/**
 * Taps a tile's button.
 *
 * @param tileId - The id of the tile.
 * @throws When the page has no such tile.
 */
async function tap(tileId: string): Promise<void> {
  const button = container.querySelector<HTMLElement>(
    `button[data-tile="${tileId}"]`,
  )
  // A tile the page does not have is a mistake of the test
  if (button === null) {
    throw new Error(`The page has no tile ${tileId}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Reads the strip that says what is showing.
 *
 * @returns The strip's words.
 */
function nowStrip(): string {
  return container.querySelector('[data-now-title]')?.textContent ?? ''
}

/**
 * Finds a button of the page by its words.
 *
 * @param words - The button's text.
 * @returns The button.
 * @throws When the page has no such button.
 */
function buttonNamed(words: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === words,
  )
  // A button the page does not have is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button named ${words}.`)
  }
  return found
}

/**
 * Presses a button of the page.
 *
 * @param words - The button's text.
 */
async function press(words: string): Promise<void> {
  const button = buttonNamed(words)
  await act(async () => {
    button.click()
  })
}

// Card of the focus tests below: protects=Close hands the focus back to the control that opened the screen and stays on the
// Tab path; fails_when=the focus falls to the page, goes to a poster that opened nothing, or Close leaves the Tab path;
// no_claim=the focus ring and the Tab order in a browser, which `tests/site/ten-foot-ui.spec.ts` measures

test('the screen starts with nothing showing and Close dashed, aria-disabled and still focusable', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const close = buttonNamed('Close')

  // Assert
  expect(nowStrip()).toBe('Nothing is showing')
  expect(close.getAttribute('aria-disabled')).toBe('true')
  // A `disabled` button would leave the Tab path and drop the focus a key press gave it
  expect(close.hasAttribute('disabled')).toBe(false)
})

test('tapping a poster tags it Selected, names it in the strip and says so in the live region', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await tap('continue-2')

  // Assert
  const poster = container.querySelector('button[data-tile="continue-2"]')
  expect(poster?.textContent).toContain('Selected')
  expect(poster?.getAttribute('data-selected')).toBe('true')
  expect(nowStrip()).toBe('Now showing: Salt Flats')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Salt Flats is showing. Tap Close to put it away.',
  )
})

test('the Close button puts the poster away, since a touch screen has no Back key', async () => {
  // Arrange
  await drawSpecimen()
  await tap('continue-2')
  const close = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Close',
  )

  // Act
  await act(async () => {
    close?.click()
  })

  // Assert
  expect(nowStrip()).toBe('Nothing is showing')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Salt Flats was closed with the Close button.',
  )
})

test('the poster that is not out yet is aria-disabled, and a tap on it opens nothing and says why', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await tap('fresh-7')

  // Assert
  expect(
    container
      .querySelector('button[data-tile="fresh-7"]')
      ?.getAttribute('aria-disabled'),
  ).toBe('true')
  expect(nowStrip()).toBe('Nothing is showing')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Coming soon is not out yet, so a tap opens nothing.',
  )
})

test('a tab of the bar and a featured button open their tiles too', async () => {
  // Arrange
  await drawSpecimen()
  const tab = Array.from(
    container.querySelectorAll<HTMLElement>('nav button'),
  ).find((button) => button.textContent === 'Search')

  // Act
  await act(async () => {
    tab?.click()
  })

  // Assert
  expect(nowStrip()).toBe('Now showing: Search')
  expect(tab?.getAttribute('data-selected')).toBe('true')
})

test('every poster is a button, so that a finger or a mouse presses it with no focus to move first', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const posters = container.querySelectorAll('button[data-tile]')

  // Assert
  expect(posters).toHaveLength(15)
})

test('the page lists what changes between the remote and the touch', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const topics = Array.from(
    container.querySelectorAll('section ul > li > p:first-child'),
  ).map((cell) => cell.textContent)

  // Assert
  expect(topics).toEqual([
    'Distance',
    'Input',
    'Where you are',
    'Edges',
    'Scrolling',
    'Back',
  ])
})

test('the open state starts with a poster showing', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const strip = nowStrip()

  // Assert
  expect(strip).toBe('Now showing: Night Ferry')
})

test('the key under the screen names the five states', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('li h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover (mouse)',
    'Pressed',
    'Selected',
    'Disabled',
  ])
})

test('Close hands the focus back to Play when Play opened the screen, so that a keyboard reader is not dropped on the page', async () => {
  // Arrange
  await drawSpecimen()
  await press('Play')

  // Act
  await press('Close')

  // Assert
  expect(document.activeElement).toBe(buttonNamed('Play'))
})

test('Close hands the focus back to My list when My list opened the screen', async () => {
  // Arrange
  await drawSpecimen()
  await press('My list')

  // Act
  await press('Close')

  // Assert
  expect(document.activeElement).toBe(buttonNamed('My list'))
})

test('Close hands the focus back to the poster that was opened', async () => {
  // Arrange
  await drawSpecimen()
  await tap('continue-2')

  // Act
  await press('Close')

  // Assert
  expect(document.activeElement).toBe(
    container.querySelector('button[data-tile="continue-2"]'),
  )
})

test('Close hands the focus back to the tab that was opened', async () => {
  // Arrange
  await drawSpecimen()
  await press('Library')

  // Act
  await press('Close')

  // Assert
  expect(document.activeElement).toBe(buttonNamed('Library'))
})

test('Close hands the focus to the latest control when a second one opened the screen after the first', async () => {
  // Arrange
  await drawSpecimen()
  await press('Play')
  await tap('continue-0')

  // Act
  await press('Close')

  // Assert
  expect(document.activeElement).toBe(
    container.querySelector('button[data-tile="continue-0"]'),
  )
})

test('a poster that is not out yet never becomes the control that Close hands the focus to', async () => {
  // Arrange
  await drawSpecimen()
  await press('Play')
  await tap('fresh-7')

  // Act
  await press('Close')

  // Assert
  expect(document.activeElement).toBe(buttonNamed('Play'))
})

test('a screen that starts open gives the focus back to its own poster when Close is pressed', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press('Close')

  // Assert
  expect(document.activeElement).toBe(
    container.querySelector('button[data-tile="continue-1"]'),
  )
})

test('Close pressed with nothing showing changes nothing: the words, the live region and the focus stay', async () => {
  // Arrange
  await drawSpecimen()
  const close = buttonNamed('Close')
  close.focus()
  const messageBefore = container.querySelector('[role="status"]')?.textContent

  // Act
  await press('Close')

  // Assert
  expect(nowStrip()).toBe('Nothing is showing')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    messageBefore,
  )
  expect(document.activeElement).toBe(close)
})

test('Close is no longer aria-disabled while a screen shows, so that a press of it closes the screen', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Play')

  // Assert
  expect(buttonNamed('Close').getAttribute('aria-disabled')).not.toBe('true')
})

/**
 * Finds a poster tile by its id, and puts a box on it and on its row, since happy-dom lays nothing out.
 *
 * @param tileId - The id of the tile.
 * @param tileBox - The tile's box in the window: its left edge and its width, in px.
 * @param calls - Where the tile's `scrollIntoView` notes each call it gets, with its options.
 * @returns The tile.
 * @throws When the page has no such tile.
 */
function tileInRow(
  tileId: string,
  tileBox: { readonly left: number; readonly width: number },
  calls: string[],
): HTMLElement {
  const tile = container.querySelector<HTMLElement>(
    `button[data-tile="${tileId}"]`,
  )
  const row = tile?.parentElement
  // A tile the page does not have, or one outside a row, is a mistake of the test
  if (
    tile === null ||
    tile === undefined ||
    row === null ||
    row === undefined
  ) {
    throw new Error(`The page has no tile ${tileId} in a row.`)
  }
  row.getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 356, 112)
  tile.getBoundingClientRect = (): DOMRect =>
    new DOMRect(tileBox.left, 0, tileBox.width, 112)
  tile.scrollIntoView = (options?: boolean | ScrollIntoViewOptions): void => {
    calls.push(`${tileId} ${JSON.stringify(options)}`)
  }
  return tile
}

test("a tile that the keyboard brings in past its row's edge scrolls to its own start, where the row snaps it whole, and a tile that stands whole moves nothing (#1114)", async () => {
  // Arrange
  await drawSpecimen()
  const calls: string[] = []
  const whole = tileInRow('continue-1', { left: 172, width: 144 }, calls)
  const cut = tileInRow('continue-3', { left: 220, width: 144 }, calls)

  // Act
  act(() => {
    whole.focus()
  })
  act(() => {
    cut.focus()
  })

  // Assert
  expect(calls).toEqual(['continue-3 {"block":"nearest","inline":"start"}'])
})
