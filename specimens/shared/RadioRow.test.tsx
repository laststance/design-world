// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { RadioRow } from './RadioRow.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The three choices of the row under test. */
const CHOICES = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const

let root: Root
let container: HTMLElement

/**
 * Gives every element the width a browser would measure: each choice 100px wide, and the row that holds them the width
 * asked for. A test's document has no layout, so the two widths are set on the prototype for the length of one test.
 *
 * @param rowWidth - The width of the row, in px.
 */
function layOutWith(rowWidth: number): void {
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.getAttribute('role') === 'radio' ? 100 : 0
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get() {
      return rowWidth
    },
  })
}

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  Reflect.deleteProperty(HTMLElement.prototype, 'offsetWidth')
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
})

test('stands the choices in one column when the row is narrower than one row of them, so that no choice is left alone on a second row', async () => {
  // Arrange
  layOutWith(250)

  // Act
  await act(async () => {
    root.render(
      <RadioRow
        choices={CHOICES}
        label="Range"
        onChange={() => undefined}
        value="day"
      />,
    )
  })

  // Assert
  expect(
    container
      .querySelector('[role="radiogroup"]')
      ?.hasAttribute('data-stacked'),
  ).toBe(true)
})

test('puts the setting name above a stacked column of choices, so that the name and its choices still read as one row', async () => {
  // Arrange
  layOutWith(250)

  // Act
  await act(async () => {
    root.render(
      <RadioRow
        choices={CHOICES}
        label="Range"
        onChange={() => undefined}
        value="day"
      />,
    )
  })

  // Assert
  const row = container.querySelector('[role="radiogroup"]')?.parentElement
  expect(row?.hasAttribute('data-stacked')).toBe(true)
  expect(row?.firstElementChild?.textContent).toBe('Range')
})

test('keeps the setting name beside the choices while they stand in one row', async () => {
  // Arrange
  layOutWith(320)

  // Act
  await act(async () => {
    root.render(
      <RadioRow
        choices={CHOICES}
        label="Range"
        onChange={() => undefined}
        value="day"
      />,
    )
  })

  // Assert
  const row = container.querySelector('[role="radiogroup"]')?.parentElement
  expect(row?.hasAttribute('data-stacked')).toBe(false)
})

test('keeps the choices in one row when the row holds them all', async () => {
  // Arrange
  layOutWith(320)

  // Act
  await act(async () => {
    root.render(
      <RadioRow
        choices={CHOICES}
        label="Range"
        onChange={() => undefined}
        value="day"
      />,
    )
  })

  // Assert
  expect(
    container
      .querySelector('[role="radiogroup"]')
      ?.hasAttribute('data-stacked'),
  ).toBe(false)
})

test('marks the radio group as inside a rounded panel when an ancestor surface has a tighter corner radius than 27px', async () => {
  // Arrange
  layOutWith(250)

  // Act
  await act(async () => {
    root.render(
      <div style={{ borderTopLeftRadius: '12px' }}>
        <RadioRow
          choices={CHOICES}
          label="Range"
          onChange={() => undefined}
          value="day"
        />
      </div>,
    )
  })

  // Assert
  const group = container.querySelector('[role="radiogroup"]')
  expect(group?.hasAttribute('data-stacked')).toBe(true)
  expect(group?.hasAttribute('data-in-panel')).toBe(true)
})

test('keeps the radio group unmarked when it stands on the square page so a stacked track keeps 27px corners', async () => {
  // Arrange
  layOutWith(250)

  // Act
  await act(async () => {
    root.render(
      <RadioRow
        choices={CHOICES}
        label="Range"
        onChange={() => undefined}
        value="day"
      />,
    )
  })

  // Assert
  const group = container.querySelector('[role="radiogroup"]')
  expect(group?.hasAttribute('data-stacked')).toBe(true)
  expect(group?.hasAttribute('data-in-panel')).toBe(false)
})
