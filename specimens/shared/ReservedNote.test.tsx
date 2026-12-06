// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { ReservedNote } from './ReservedNote.tsx'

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

test('keeps one invisible room for each sentence the line can say, before the line has said any', async () => {
  // Arrange
  const sentences = ['Saved.', 'Could not save the page.']

  // Act
  await act(async () => {
    root.render(<ReservedNote sentences={sentences} words="" />)
  })

  // Assert
  const rooms = [...container.querySelectorAll('[data-sentence]')]
  expect(rooms.map((room) => room.getAttribute('data-sentence'))).toEqual([
    'Saved.',
    'Could not save the page.',
  ])
  expect(
    rooms.every((room) => room.getAttribute('aria-hidden') === 'true'),
  ).toBe(true)
})

test('puts no copy of a sentence in the page as text, so that a reader and a test find the live line only', async () => {
  // Arrange
  const sentences = ['Saved.', 'Could not save the page.']

  // Act
  await act(async () => {
    root.render(<ReservedNote sentences={sentences} words="Saved." />)
  })

  // Assert
  expect(container.textContent).toBe('Saved.')
  expect(container.querySelector('[role="status"]')?.textContent).toBe('Saved.')
})

test('gives the live line the id that a link of the page leads to', async () => {
  // Arrange
  const sentences = ['Closed.']

  // Act
  await act(async () => {
    root.render(<ReservedNote id="strip-note" sentences={sentences} words="" />)
  })

  // Assert
  expect(container.querySelector('[role="status"]')?.id).toBe('strip-note')
})
