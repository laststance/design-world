// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { focusChoicesOpener, focusDialogStart } from './dialog-focus.ts'

test('a dialog of the notice opens with the focus on its start control, not on its first link', () => {
  // Arrange
  const popup = document.createElement('div')
  popup.innerHTML =
    '<a href="#policy">Read the cookie policy</a><button type="button" data-specimen-start>Decline</button>'
  document.body.replaceChildren(popup)

  // Act
  const leavesItToBaseUi = focusDialogStart(popup)

  // Assert
  expect(leavesItToBaseUi).toBe(false)
  expect(document.activeElement?.textContent).toBe('Decline')
})

test('a dialog with no start control leaves its first focus to Base UI', () => {
  // Arrange
  const popup = document.createElement('div')
  popup.innerHTML = '<button type="button">Save</button>'
  document.body.replaceChildren(popup)

  // Act
  const leavesItToBaseUi = focusDialogStart(popup)

  // Assert
  expect(leavesItToBaseUi).toBe(true)
})

test('closing the dialog of choices gives the focus back to Customise, not to the notice first link', async () => {
  // Arrange
  document.body.innerHTML =
    '<a href="#policy">Read the cookie policy</a><button type="button" data-opens-choices>Customise</button>'

  // Act
  const leavesItToBaseUi = focusChoicesOpener(document)
  await Promise.resolve()

  // Assert
  expect(leavesItToBaseUi).toBe(false)
  expect(document.activeElement?.textContent).toBe('Customise')
})

test('a page with no button that opens the dialog of choices leaves the return to Base UI', () => {
  // Arrange
  document.body.innerHTML = '<button type="button">Accept all</button>'

  // Act
  const leavesItToBaseUi = focusChoicesOpener(document)

  // Assert
  expect(leavesItToBaseUi).toBe(true)
})

test('closing the dialog of choices leaves the focus on a control that a press chose outside it', async () => {
  // Arrange
  document.body.innerHTML =
    '<button type="button" data-opens-choices>Customise</button><button type="button">Cookie settings</button>'
  const chosen = document.querySelectorAll('button')[1]
  chosen?.focus()

  // Act
  focusChoicesOpener(document)
  await Promise.resolve()

  // Assert
  expect(document.activeElement?.textContent).toBe('Cookie settings')
})
