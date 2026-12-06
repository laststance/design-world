// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { ReservedLines } from './ReservedLines.tsx'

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

test('keeps a room for every sentence of every line, hidden from a reader, and draws the live lines over the first', async () => {
  // Arrange
  const lines = [
    ['Error: Enter the town.'],
    ['Error: Enter part 1.', 'Error: Part 1 is 2 digits.'],
  ]

  // Act
  await act(async () => {
    root.render(
      <ReservedLines lines={lines}>
        <p>Error: Enter the town.</p>
      </ReservedLines>,
    )
  })

  // Assert
  const reserve = container.querySelector('[aria-hidden="true"]')
  expect(reserve?.className).toContain('invisible')
  expect(
    [...container.querySelectorAll('[data-sentence]')].map((room) =>
      room.getAttribute('data-sentence'),
    ),
  ).toEqual([
    'Error: Enter the town.',
    'Error: Enter part 1.',
    'Error: Part 1 is 2 digits.',
  ])
  expect(container.textContent).toBe('Error: Enter the town.')
})

test('draws the room and no text while no line is live', async () => {
  // Arrange
  const lines = [['Error: Enter the town.']]

  // Act
  await act(async () => {
    root.render(<ReservedLines lines={lines}>{null}</ReservedLines>)
  })

  // Assert
  expect(container.textContent).toBe('')
  expect(container.querySelectorAll('[data-sentence]')).toHaveLength(1)
})
