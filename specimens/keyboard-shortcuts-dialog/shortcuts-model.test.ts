// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import {
  columnsOf,
  isOpenerKey,
  isTypingTarget,
  SHORTCUTS,
} from './shortcuts-model.ts'

test('eight shortcuts fall into two columns of four, so that every one shows without scrolling in a wide window', () => {
  // Arrange
  const ids = SHORTCUTS.map((shortcut) => shortcut.id)

  // Act
  const columns = columnsOf(ids, 2)

  // Assert
  expect(columns).toEqual([
    ['new-note', 'find', 'copy-link', 'duplicate'],
    ['sidebar', 'pin', 'delete', 'show-shortcuts'],
  ])
})

test('five rows in two columns give the first column the extra row', () => {
  // Arrange
  const rows = ['a', 'b', 'c', 'd', 'e']

  // Act
  const columns = columnsOf(rows, 2)

  // Assert
  expect(columns).toEqual([
    ['a', 'b', 'c'],
    ['d', 'e'],
  ])
})

test('a question mark pressed outside a field opens the list', () => {
  // Arrange
  const press = {
    key: '?',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: document.body,
  }

  // Act
  const isOpener = isOpenerKey(press)

  // Assert
  expect(isOpener).toBe(true)
})

test('a question mark typed in a search field stays a letter and opens nothing', () => {
  // Arrange
  const field = document.createElement('input')
  const press = {
    key: '?',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: field,
  }

  // Act
  const isOpener = isOpenerKey(press)

  // Assert
  expect(isOpener).toBe(false)
})

test('a question mark held with Control belongs to the browser and opens nothing', () => {
  // Arrange
  const press = {
    key: '?',
    ctrlKey: true,
    metaKey: false,
    altKey: false,
    target: document.body,
  }

  // Act
  const isOpener = isOpenerKey(press)

  // Assert
  expect(isOpener).toBe(false)
})

test('a text area and a select count as places the reader types, and a button does not', () => {
  // Arrange
  const area = document.createElement('textarea')
  const select = document.createElement('select')
  const button = document.createElement('button')

  // Act
  const answers = [area, select, button, null].map((target) =>
    isTypingTarget(target),
  )

  // Assert
  expect(answers).toEqual([true, true, false, false])
})
