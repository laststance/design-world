// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import { focusGrip, readOtherMiddles } from './list-dom.ts'

afterEach(() => {
  document.body.replaceChildren()
})

test('the middles of the other slots are read from the page, and the slot in hand is left out', () => {
  // Arrange
  const list = document.body.appendChild(document.createElement('ul'))
  const tops = [0, 60, 120]
  const ids = ['brief', 'invoice', 'files']
  ids.forEach((id, index) => {
    const slot = list.appendChild(document.createElement('li'))
    slot.setAttribute('data-item-id', id)
    // happy-dom has no layout: the box is given
    slot.getBoundingClientRect = () => new DOMRect(0, tops[index], 200, 40)
  })

  // Act
  const middles = readOtherMiddles(list, 'invoice')

  // Assert
  expect(middles).toEqual([20, 140])
})

test('the focus goes back to the grip of a task, and a task with no grip leaves it where it is', () => {
  // Arrange
  const list = document.body.appendChild(document.createElement('ul'))
  const grip = list.appendChild(document.createElement('button'))
  grip.setAttribute('data-grip-for', 'invoice')

  // Act
  focusGrip(list, 'nothing')
  const afterMissing = document.activeElement === grip
  focusGrip(list, 'invoice')

  // Assert
  expect(afterMissing).toBe(false)
  expect(document.activeElement).toBe(grip)
})

test('with no list on the page the focus stays where it is', () => {
  // Arrange
  const other = document.body.appendChild(document.createElement('button'))
  other.focus()

  // Act
  focusGrip(null, 'invoice')

  // Assert
  expect(document.activeElement).toBe(other)
})
