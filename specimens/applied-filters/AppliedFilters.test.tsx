// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import AppliedFilters from './AppliedFilters.tsx'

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
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<AppliedFilters />)
  })
}

/**
 * Finds the label of an option of the rail by its value.
 *
 * @param value - The option's words, such as `Oak`.
 * @returns The label.
 * @throws When the page has none.
 */
function optionOf(value: string): HTMLLabelElement {
  const label = Array.from(container.querySelectorAll('label')).find(
    (candidate) => candidate.textContent?.trim().endsWith(value) === true,
  )
  // An option the page does not have is a mistake of the test
  if (label === undefined) {
    throw new Error(`The page has no option named ${value}.`)
  }
  return label
}

/**
 * Finds the control that turns an option over: the check box's own input, which a label hands a press to.
 *
 * @param value - The option's words, such as `Oak`.
 * @returns The input.
 * @throws When the option has none.
 */
function checkboxOf(value: string): HTMLElement {
  const input = optionOf(value).querySelector<HTMLElement>('input')
  // An option with no input is a mistake of the test
  if (input === null) {
    throw new Error(`The option ${value} has no input.`)
  }
  return input
}

/**
 * Tells whether an option of the rail is ticked, as a screen reader reads it.
 *
 * @param value - The option's words, such as `Oak`.
 * @returns Whether its check box says it is checked.
 */
function isTicked(value: string): boolean {
  return (
    optionOf(value)
      .querySelector('[role="checkbox"]')
      ?.getAttribute('aria-checked') === 'true'
  )
}

/**
 * Finds a button by its accessible name.
 *
 * @param name - The button's name, such as `Remove filter: Oak`.
 * @returns The button, or `null` when the page has none.
 */
function buttonNamed(name: string): HTMLElement | null {
  return (
    Array.from(container.querySelectorAll<HTMLElement>('button')).find(
      (candidate) =>
        (candidate.getAttribute('aria-label') ?? candidate.textContent) ===
        name,
    ) ?? null
  )
}

/**
 * Presses a control, as a mouse or a finger does.
 *
 * @param control - The control.
 */
async function press(control: HTMLElement | null): Promise<void> {
  // A control the page does not have is a mistake of the test
  if (control === null) {
    throw new Error('The page has no such control.')
  }
  await act(async () => {
    control.click()
  })
}

/**
 * Presses a chip as a mouse or a finger does (a click that carries a count of presses), where `press` clicks as the
 * keyboard's Enter does.
 *
 * @param name - The chip's name, such as `Remove filter: Oak`.
 * @param pointerType - The pointer that pressed it: `mouse` or `touch`.
 */
async function pressChipWithPointer(
  name: string,
  pointerType: 'mouse' | 'touch',
): Promise<void> {
  const chip = buttonNamed(name)
  // A chip the page does not have is a mistake of the test
  if (chip === null) {
    throw new Error(`The page has no chip named ${name}.`)
  }
  await act(async () => {
    chip.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType }),
    )
    chip.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  })
}

/**
 * Finds the empty rooms that removed chips left in the row.
 *
 * @returns The rooms, in the row's order.
 */
function rooms(): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'ul[aria-label="Applied filters"] [data-room]',
    ),
  )
}

/**
 * Reads the count line, the live region that says how many items show.
 *
 * @returns The words of the line.
 */
function countText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('with nothing ticked the page shows all twelve items and no chip', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const chips = container.querySelectorAll(
    'ul[aria-label="Applied filters"] li',
  )

  // Assert
  expect(chips).toHaveLength(0)
  expect(countText()).toBe('Showing 12 of 12 items')
  expect(container.textContent).toContain('No filters applied.')
})

test('ticking Oak in the rail adds a chip named Remove filter: Oak and narrows the count to five', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(checkboxOf('Oak'))

  // Assert
  expect(buttonNamed('Remove filter: Oak')).not.toBeNull()
  expect(countText()).toBe('Showing 5 of 12 items')
  expect(isTicked('Oak')).toBe(true)
})

test('pressing a chip removes its filter and unticks its check box in the rail', async () => {
  // Arrange
  await drawSpecimen()
  await press(checkboxOf('Oak'))

  // Act
  await press(buttonNamed('Remove filter: Oak'))

  // Assert
  expect(buttonNamed('Remove filter: Oak')).toBeNull()
  expect(isTicked('Oak')).toBe(false)
  expect(countText()).toBe('Showing 12 of 12 items')
})

test('removing the first of two chips puts the focus on the chip that is left', async () => {
  // Arrange
  await drawSpecimen()
  await press(checkboxOf('Lamps'))
  await press(checkboxOf('White'))

  // Act
  await press(buttonNamed('Remove filter: Lamps'))

  // Assert
  expect(document.activeElement).toBe(buttonNamed('Remove filter: White'))
})

test('a chip that a mouse press removed leaves its room, an empty slot with no button, so that no chip slides under the pointer', async () => {
  // Arrange
  await drawSpecimen()
  await press(checkboxOf('Lamps'))
  await press(checkboxOf('Oak'))
  await press(checkboxOf('White'))

  // Act
  await pressChipWithPointer('Remove filter: Oak', 'mouse')

  // Assert
  expect(rooms().map((room) => room.getAttribute('data-room'))).toEqual([
    'colour:Oak',
  ])
  expect(rooms()[0]?.querySelector('button')).toBeNull()
  expect(rooms()[0]?.getAttribute('aria-hidden')).toBe('true')
  expect(buttonNamed('Remove filter: Oak')).toBeNull()
  expect(buttonNamed('Remove filter: White')).not.toBeNull()
})

test('a chip that the keyboard removed leaves no room, since the focus has moved to the next chip', async () => {
  // Arrange
  await drawSpecimen()
  await press(checkboxOf('Lamps'))
  await press(checkboxOf('White'))

  // Act
  await press(buttonNamed('Remove filter: Lamps'))

  // Assert
  expect(rooms()).toHaveLength(0)
})

test('the rooms are let go when the pointer leaves the row of chips', async () => {
  // Arrange
  await drawSpecimen()
  await press(checkboxOf('Lamps'))
  await press(checkboxOf('White'))
  await pressChipWithPointer('Remove filter: Lamps', 'mouse')
  const row = container.querySelector(
    'ul[aria-label="Applied filters"]',
  )?.parentElement

  // Act
  await act(async () => {
    row?.dispatchEvent(
      new PointerEvent('pointerout', {
        bubbles: true,
        pointerType: 'mouse',
        relatedTarget: null,
      }),
    )
  })

  // Assert
  expect(rooms()).toHaveLength(0)
})

test("a finger's removal keeps the room however long the finger waits, and lets it go at its next press outside the row", async () => {
  // Arrange
  vi.useFakeTimers()
  try {
    await drawSpecimen()
    await press(checkboxOf('Lamps'))
    await press(checkboxOf('White'))

    // Act
    await pressChipWithPointer('Remove filter: Lamps', 'touch')
    const justAfter = rooms().length
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    const afterWaiting = rooms().length
    await act(async () => {
      document.body.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          pointerType: 'touch',
        }),
      )
      document.body.dispatchEvent(
        new MouseEvent('click', { bubbles: true, detail: 1 }),
      )
    })

    // Assert
    expect([justAfter, afterWaiting, rooms().length]).toEqual([1, 1, 0])
  } finally {
    vi.useRealTimers()
  }
})

test('Clear all stands in a row of its own under the chips', async () => {
  // Arrange
  await drawSpecimen()
  await press(checkboxOf('Lamps'))
  await press(checkboxOf('White'))

  // Act
  const list = container.querySelector('ul[aria-label="Applied filters"]')
  const clearAll = buttonNamed('Clear all')

  // Assert
  expect(clearAll?.parentElement).toBe(list?.nextElementSibling)
  expect(list?.contains(clearAll)).toBe(false)
})

test('Clear all takes every chip away, and the focus lands on the count line', async () => {
  // Arrange
  await drawSpecimen()
  await press(checkboxOf('Lamps'))
  await press(checkboxOf('White'))

  // Act
  await press(buttonNamed('Clear all'))

  // Assert
  expect(buttonNamed('Remove filter: Lamps')).toBeNull()
  expect(countText()).toBe('Showing 12 of 12 items')
  expect(document.activeElement).toBe(
    container.querySelector('[role="status"]'),
  )
})

test('two filters that no item has say No results and offer Clear all filters in the empty list', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(checkboxOf('Shelves'))
  await press(checkboxOf('Black'))

  // Assert
  expect(countText()).toBe('No results')
  expect(buttonNamed('Clear all filters')).not.toBeNull()
  expect(
    container
      .querySelector('[data-filter-phase]')
      ?.getAttribute('data-filter-phase'),
  ).toBe('empty')
})

test('the key under the results names the four states', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'No filters',
    'Filters applied',
    'One removed',
    'No results',
  ])
})
