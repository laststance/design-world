// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { UndoRooms } from './UndoRooms.tsx'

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

test('draws one dashed room for each of the four workspaces that is not a row of the list', async () => {
  // Arrange
  const rowsInList = 3

  // Act
  await act(async () => {
    root.render(
      <ul>
        <UndoRooms count={rowsInList} emptyWords="The trash is empty." />
      </ul>,
    )
  })

  // Assert
  expect(container.querySelectorAll('li')).toHaveLength(1)
  expect(container.textContent).toBe('')
})

test('says in the first room, in words a screen reader reads, that an empty list is empty, and keeps the three others silent', async () => {
  // Arrange
  const rowsInTrash = 0

  // Act
  await act(async () => {
    root.render(
      <ul>
        <UndoRooms count={rowsInTrash} emptyWords="The trash is empty." />
      </ul>,
    )
  })

  // Assert
  const rooms = [...container.querySelectorAll('li')]
  expect(rooms).toHaveLength(4)
  expect(rooms.map((room) => room.getAttribute('aria-hidden'))).toEqual([
    null,
    'true',
    'true',
    'true',
  ])
  expect(container.textContent).toBe('The trash is empty.')
})
