// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import BookingCalendar from './BookingCalendar.tsx'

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
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<BookingCalendar />)
  })
}

/**
 * Finds the button of a day by its date.
 *
 * @param date - The date as `YYYY-MM-DD`.
 * @returns The day's button.
 * @throws When the month on the screen has no such day.
 */
function dayButton(date: string): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>(
    `button[data-date="${date}"]`,
  )
  // A day that is not on the screen is a mistake of the test
  if (button === null) {
    throw new Error(`The grid has no button for ${date}.`)
  }
  return button
}

/**
 * Finds a button outside the grid by its accessible name or its words.
 *
 * @param name - The name.
 * @returns The button.
 * @throws When no button has the name.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label')?.startsWith(name) === true ||
      candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Finds the radio of a setting by its words.
 *
 * @param label - The words of the choice.
 * @returns The radio.
 * @throws When no radio has the words.
 */
function radioNamed(label: string): HTMLElement {
  const radio = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((candidate) => candidate.textContent === label)
  // A choice the specimen does not have is a mistake of the test
  if (radio === undefined) {
    throw new Error(`The specimen has no choice named ${label}.`)
  }
  return radio
}

/**
 * Presses a key on the day that holds the keyboard, the way the browser sends it to the focused button.
 *
 * @param date - The day the key is pressed on.
 * @param key - The key's name.
 * @param hasShift - Whether Shift is held.
 */
async function pressKeyOn(
  date: string,
  key: string,
  hasShift = false,
): Promise<void> {
  await act(async () => {
    dayButton(date).dispatchEvent(
      new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key,
        shiftKey: hasShift,
      }),
    )
  })
}

/**
 * Reads the heading that names the month on the screen.
 *
 * @returns The heading's text.
 */
function monthHeading(): string {
  return container.querySelector('h2')?.textContent ?? ''
}

/**
 * Reads the status line.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the month is a grid with a header for each weekday and one tab stop, on the made-up today', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const grid = container.querySelector('[role="grid"]')
  const headers = Array.from(container.querySelectorAll('th')).map((header) =>
    header.getAttribute('aria-label'),
  )
  const tabStops = container.querySelectorAll('button[tabindex="0"][data-date]')

  // Assert
  expect(grid?.getAttribute('aria-labelledby')).toBe(
    container.querySelector('h2')?.id,
  )
  expect(monthHeading()).toBe('December 2026')
  expect(headers).toEqual([
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ])
  expect(tabStops).toHaveLength(1)
  expect(dayButton('2026-12-09').getAttribute('tabindex')).toBe('0')
  expect(dayButton('2026-12-09').getAttribute('aria-current')).toBe('date')
})

test('a day says today, its events and whether it is unavailable in its name, and a dot is drawn only for a day with events', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = [
    dayButton('2026-12-09').getAttribute('aria-label'),
    dayButton('2026-12-25').getAttribute('aria-label'),
    dayButton('2026-12-08').getAttribute('aria-label'),
  ]

  // Assert
  expect(names).toEqual([
    'Wednesday 9 December 2026, today, 2 events',
    'Friday 25 December 2026, unavailable',
    'Tuesday 8 December 2026',
  ])
  expect(dayButton('2026-12-09').querySelector('span')).not.toBeNull()
  expect(dayButton('2026-12-08').querySelector('span')).toBeNull()
  expect(dayButton('2026-12-25').getAttribute('aria-disabled')).toBe('true')
})

test('the days of the months before and after are faint numbers with no button', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const buttons = container.querySelectorAll('button[data-date]')
  const outside = container.querySelector(
    'td[role="gridcell"] span[aria-hidden="true"]',
  )

  // Assert
  expect(buttons).toHaveLength(31)
  expect(outside?.textContent).toBe('29')
})

test('the arrow keys move the focus by a day and by a week, and Home and End go to the ends of the week', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await pressKeyOn('2026-12-09', 'ArrowRight')
  const afterRight = document.activeElement?.getAttribute('data-date')
  await pressKeyOn('2026-12-10', 'ArrowDown')
  const afterDown = document.activeElement?.getAttribute('data-date')
  await pressKeyOn('2026-12-17', 'Home')
  const afterHome = document.activeElement?.getAttribute('data-date')
  await pressKeyOn('2026-12-13', 'End')
  const afterEnd = document.activeElement?.getAttribute('data-date')

  // Assert
  expect([afterRight, afterDown, afterHome, afterEnd]).toEqual([
    '2026-12-10',
    '2026-12-17',
    '2026-12-13',
    '2026-12-19',
  ])
})

test('Page Down shows the next month with the focus on the same day of it, and Shift with Page Up goes back a year', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await pressKeyOn('2026-12-09', 'PageDown')
  const headingAfterPageDown = monthHeading()
  const focusAfterPageDown = document.activeElement?.getAttribute('data-date')
  await pressKeyOn('2027-01-09', 'PageUp', true)
  const headingAfterShiftPageUp = monthHeading()

  // Assert
  expect(headingAfterPageDown).toBe('January 2027')
  expect(focusAfterPageDown).toBe('2027-01-09')
  expect(headingAfterShiftPageUp).toBe('January 2026')
  expect(document.activeElement?.getAttribute('data-date')).toBe('2026-01-09')
  expect(statusLine()).toBe('Last action: Showing January 2026.')
})

test('an arrow past the last day of the month moves to the first day of the next, and a Tab key is left alone', async () => {
  // Arrange
  await drawSpecimen()
  await pressKeyOn('2026-12-09', 'End')
  await pressKeyOn('2026-12-12', 'ArrowDown')
  await pressKeyOn('2026-12-19', 'ArrowDown')
  await pressKeyOn('2026-12-26', 'ArrowDown')

  // Act
  const tabEvent = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Tab',
  })
  await act(async () => {
    dayButton('2027-01-02').dispatchEvent(tabEvent)
  })

  // Assert
  expect(monthHeading()).toBe('January 2027')
  expect(document.activeElement?.getAttribute('data-date')).toBe('2027-01-02')
  expect(tabEvent.defaultPrevented).toBe(false)
})

test('the previous and next month buttons name the month they go to and keep the focus on themselves', async () => {
  // Arrange
  await drawSpecimen()
  const next = buttonNamed('Next month')
  next.focus()

  // Act
  await act(async () => {
    next.click()
  })

  // Assert
  expect(next.getAttribute('aria-label')).toBe('Next month, February 2027')
  expect(buttonNamed('Previous month').getAttribute('aria-label')).toBe(
    'Previous month, December 2026',
  )
  expect(monthHeading()).toBe('January 2027')
  expect(document.activeElement).toBe(next)
  expect(dayButton('2027-01-09').getAttribute('tabindex')).toBe('0')
})

test('the events list keeps the day the reader chose when the month buttons turn the month, and names no day nobody went to', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    dayButton('2026-12-16').click()
  })

  // Act
  await act(async () => {
    buttonNamed('Next month').click()
  })

  // Assert
  expect(monthHeading()).toBe('January 2027')
  expect(container.querySelector('h3')?.textContent).toBe(
    'Wednesday 16 December 2026',
  )
})

test('every month has the height of six weeks: a month of five weeks keeps a spare row under it', async () => {
  // Arrange
  await drawSpecimen()
  const rowsOfDecember = container.querySelectorAll('tbody tr').length

  // Act
  await act(async () => {
    buttonNamed('Next month').click()
  })
  const rowsOfJanuary = container.querySelectorAll('tbody tr').length

  // Assert
  expect(rowsOfDecember).toBe(6)
  expect(rowsOfJanuary).toBe(6)
  expect(
    container.querySelectorAll('tbody tr[aria-hidden="true"]').length,
  ).toBe(0)
})

test('the Today button brings back the month of the made-up today after the month was changed', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Next month').click()
  })

  // Act
  await act(async () => {
    buttonNamed('Today').click()
  })

  // Assert
  expect(monthHeading()).toBe('December 2026')
  expect(statusLine()).toBe(
    'Last action: Showing today, Wednesday 9 December 2026.',
  )
})

test('pressing a day chooses it, says so, and sets aria-selected on its cell only', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    dayButton('2026-12-08').click()
  })

  // Assert
  expect(
    dayButton('2026-12-08').parentElement?.getAttribute('aria-selected'),
  ).toBe('true')
  expect(
    dayButton('2026-12-09').parentElement?.getAttribute('aria-selected'),
  ).toBe('false')
  expect(dayButton('2026-12-08').hasAttribute('data-chosen')).toBe(true)
  expect(statusLine()).toBe('Last action: Chosen Tuesday 8 December 2026.')
})

test('pressing an unavailable day chooses nothing and says it is unavailable, and the keyboard stays on it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    dayButton('2026-12-14').click()
  })

  // Assert
  expect(statusLine()).toBe(
    'Last action: Monday 14 December 2026 is unavailable.',
  )
  expect(
    dayButton('2026-12-14').parentElement?.getAttribute('aria-selected'),
  ).toBe('false')
  expect(dayButton('2026-12-14').getAttribute('tabindex')).toBe('0')
})

test('in range mode two presses fill the range, tint the days between and say how many days it has', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    radioNamed('Range').click()
  })

  // Act
  await act(async () => {
    dayButton('2026-12-07').click()
  })
  const statusAfterFirst = statusLine()
  await act(async () => {
    dayButton('2026-12-09').click()
  })

  // Assert
  expect(statusAfterFirst).toBe(
    'Last action: Range starts Monday 7 December 2026. Press the last day.',
  )
  expect(statusLine()).toBe(
    'Last action: Range Monday 7 December 2026 to Wednesday 9 December 2026, 3 days.',
  )
  expect(dayButton('2026-12-08').hasAttribute('data-in-range')).toBe(true)
  expect(dayButton('2026-12-07').hasAttribute('data-chosen')).toBe(true)
  expect(dayButton('2026-12-09').hasAttribute('data-chosen')).toBe(true)
})

test('a range that would cross an unavailable day is refused in words', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    radioNamed('Range').click()
  })
  await act(async () => {
    dayButton('2026-12-12').click()
  })

  // Act
  await act(async () => {
    dayButton('2026-12-17').click()
  })

  // Assert
  expect(statusLine()).toBe(
    'Last action: The range would cross Monday 14 December 2026, which is unavailable.',
  )
  expect(dayButton('2026-12-17').hasAttribute('data-chosen')).toBe(false)
})

test('starting the week on Monday moves the headers and the first row of the grid', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    radioNamed('Monday').click()
  })

  // Assert
  const headers = Array.from(container.querySelectorAll('th')).map(
    (header) => header.textContent,
  )
  expect(headers[0]).toBe('Mon')
  expect(headers[6]).toBe('Sun')
  expect(
    container
      .querySelector('tbody tr:first-child button')
      ?.getAttribute('data-date'),
  ).toBe('2026-12-01')
  expect(statusLine()).toBe('Last action: Weeks start on Monday.')
})

test('the events list names the events of the day the reader stood on, and says so when a day has none', async () => {
  // Arrange
  await drawSpecimen()
  const todayEvents = Array.from(
    container.querySelectorAll('ul[aria-label="Events"] li'),
  ).map((item) => item.textContent)

  // Act
  await pressKeyOn('2026-12-09', 'ArrowRight')

  // Assert
  expect(todayEvents).toEqual(['Team lunch', 'Book club'])
  expect(container.textContent).toContain('No events on this day.')
  expect(container.querySelector('h3')?.textContent).toBe(
    'Thursday 10 December 2026',
  )
})

test('the key of states names every state of a day', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Keyboard focus',
    'Press',
    'Today',
    'Chosen',
    'Range',
    'Unavailable',
    'Outside the month',
    'Has events',
    'Touch',
  ])
})
