// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { walkRovingRows } from './roving-rows.ts'

/**
 * Puts a row of three check boxes on the page, marked or not, and starts the walk of marked rows on it.
 *
 * @param isMarked - Whether the row carries `data-roving`.
 * @param disabledName - The name of a check box drawn disabled, if any.
 * @returns The row's check boxes by name.
 */
function drawRow(
  isMarked: boolean,
  disabledName = '',
): Record<'bold' | 'italic' | 'underline', HTMLInputElement> {
  const row = document.createElement('div')
  // The mark is what makes the row one Tab stop
  if (isMarked) {
    row.dataset.roving = ''
  }
  const boxes = (['bold', 'italic', 'underline'] as const).map((name) => {
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.name = name
    box.disabled = name === disabledName
    row.append(box)
    return box
  })
  document.body.append(row)
  const stop = walkRovingRows(window)
  onTestFinished(() => {
    stop()
    row.remove()
  })
  const [bold, italic, underline] = boxes
  // The row was drawn with three boxes just above
  if (bold === undefined || italic === undefined || underline === undefined) {
    throw new Error('The row has no three boxes.')
  }
  return { bold, italic, underline }
}

/**
 * Presses a key on the element that has the focus.
 *
 * @param key - The key, as `KeyboardEvent.key` names it.
 * @returns The event, so that a test can ask whether the page took it.
 */
function press(key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  })
  ;(document.activeElement ?? document.body).dispatchEvent(event)
  return event
}

test('a marked row of toggles is one Tab stop, its first control, and an unmarked row keeps every stop (#943)', () => {
  // Arrange
  const marked = drawRow(true)
  const unmarked = drawRow(false)

  // Act
  const stops = [marked.bold, marked.italic, marked.underline].map(
    (box) => box.tabIndex,
  )
  const unmarkedStops = [
    unmarked.bold,
    unmarked.italic,
    unmarked.underline,
  ].map((box) => box.getAttribute('tabindex'))

  // Assert
  expect(stops).toEqual([0, -1, -1])
  expect(unmarkedStops).toEqual([null, null, null])
})

test('the arrows move the focus along a marked row and wrap, Home and End reach its ends, and the focused control keeps the Tab stop (#943)', () => {
  // Arrange
  const { bold, italic, underline } = drawRow(true)
  bold.focus()
  const walk: string[] = []

  // Act
  const right = press('ArrowRight')
  walk.push(document.activeElement?.getAttribute('name') ?? 'none')
  // Each key of the walk, then where the focus stands
  for (const key of [
    'ArrowRight',
    'ArrowRight',
    'ArrowLeft',
    'End',
    'Home',
    'ArrowUp',
  ]) {
    press(key)
    walk.push(document.activeElement?.getAttribute('name') ?? 'none')
  }

  // Assert
  expect(right.defaultPrevented).toBe(true)
  expect(walk).toEqual([
    'italic',
    'underline',
    'bold',
    'underline',
    'underline',
    'bold',
    'underline',
  ])
  expect([bold.tabIndex, italic.tabIndex, underline.tabIndex]).toEqual([
    -1, -1, 0,
  ])
})

test('Enter turns the focused check box of a marked row on and off, and Space is left to the browser (#943)', () => {
  // Arrange
  const { italic } = drawRow(true)
  italic.focus()

  // Act
  const enter = press('Enter')
  const isOnAfterEnter = italic.checked
  const space = press(' ')

  // Assert
  expect(enter.defaultPrevented).toBe(true)
  expect(isOnAfterEnter).toBe(true)
  expect(space.defaultPrevented).toBe(false)
})

test('the walk skips a disabled control, and a Tab or a key outside a marked row is left to the browser (#943)', () => {
  // Arrange
  const { bold, underline } = drawRow(true, 'italic')
  const unmarked = drawRow(false)
  bold.focus()

  // Act
  press('ArrowRight')
  const afterArrow = document.activeElement
  const tab = press('Tab')
  unmarked.bold.focus()
  const outside = press('ArrowRight')

  // Assert
  expect(afterArrow).toBe(underline)
  expect(tab.defaultPrevented).toBe(false)
  expect(outside.defaultPrevented).toBe(false)
  expect(document.activeElement).toBe(unmarked.bold)
})
