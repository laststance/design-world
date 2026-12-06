// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { isQuickActionKey, requestContextMenu } from './request-context-menu.ts'

test('the Menu key and Shift with F10 ask for the quick actions, and Enter, F10 alone and a letter do not', () => {
  // Arrange
  const presses = [
    { key: 'ContextMenu', shiftKey: false },
    { key: 'F10', shiftKey: true },
    { key: 'F10', shiftKey: false },
    { key: 'Enter', shiftKey: false },
    { key: 'a', shiftKey: true },
  ]

  // Act
  const results = presses.map((press) => isQuickActionKey(press))

  // Assert
  expect(results).toEqual([true, true, false, false, false])
})

test('asking for the context menu dispatches a contextmenu event at the middle of the element that bubbles to its parents', () => {
  // Arrange
  const parent = document.body.appendChild(document.createElement('div'))
  const child = parent.appendChild(document.createElement('button'))
  const seen: { x: number; y: number; bubbled: boolean }[] = []
  parent.addEventListener('contextmenu', (event) => {
    seen.push({
      x: event.clientX,
      y: event.clientY,
      bubbled: event.target === child,
    })
  })
  // happy-dom has no layout: the box is given
  child.getBoundingClientRect = () => new DOMRect(10, 20, 40, 60)

  // Act
  requestContextMenu(child)

  // Assert
  expect(seen).toEqual([{ x: 30, y: 50, bubbled: true }])
  parent.remove()
})

test('asking for the context menu at a place dispatches the event there and not at the middle of the element', () => {
  // Arrange
  const child = document.body.appendChild(document.createElement('button'))
  const seen: { x: number; y: number }[] = []
  child.addEventListener('contextmenu', (event) => {
    seen.push({ x: event.clientX, y: event.clientY })
  })
  child.getBoundingClientRect = () => new DOMRect(10, 20, 40, 60)

  // Act
  requestContextMenu(child, { x: 12, y: 24 })

  // Assert
  expect(seen).toEqual([{ x: 12, y: 24 }])
  child.remove()
})
