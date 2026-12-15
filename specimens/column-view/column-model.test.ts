import { expect, test } from 'vitest'

import {
  chooseRow,
  columnsOf,
  finishLoading,
  initialColumnViewState,
  loadingFolderOf,
  moveFocus,
} from './column-model.ts'

test('the view opens on Projects, Website and the preview of its Task list, with the Tab stop on the deepest chosen row', () => {
  // Arrange
  const state = initialColumnViewState()

  // Act
  const columns = columnsOf(state)

  // Assert
  expect(columns.map((column) => column.name)).toEqual([
    'Files',
    'Projects',
    'Website',
    'Task list',
  ])
  expect(columns.at(-1)?.kind).toBe('preview')
  expect(state.focusColumn).toBe(2)
  expect(state.path[state.focusColumn]).toBe('task-list')
})

test('Right moves the focus into the next column, onto its chosen row or else its first, and Left back to the row it came from', () => {
  // Arrange
  const onWebsite = moveFocus(initialColumnViewState(), 'left')

  // Act
  const backRight = moveFocus(onWebsite, 'right')
  const onSpecs = moveFocus(backRight, 'up')
  const intoSpecs = moveFocus(onSpecs, 'right')
  const left = moveFocus(intoSpecs, 'left')

  // Assert
  expect(onWebsite.focusColumn).toBe(1)
  expect(backRight.focusColumn).toBe(2)
  expect(backRight.path).toEqual(['projects', 'website', 'task-list'])
  expect(intoSpecs.focusColumn).toBe(3)
  expect(intoSpecs.path).toEqual(['projects', 'website', 'specs', 'drafts'])
  expect(left.focusColumn).toBe(2)
  expect(left.path).toEqual(['projects', 'website', 'specs', 'drafts'])
})

test('Up and Down move inside a column and choose the row they reach, which closes the columns after it, and stop at its ends', () => {
  // Arrange
  const state = moveFocus(moveFocus(initialColumnViewState(), 'left'), 'left')

  // Act
  const down = moveFocus(state, 'down')
  const up = moveFocus(down, 'up')
  const pastTheTop = moveFocus(up, 'up')

  // Assert
  expect(down.path).toEqual(['invoices'])
  expect(down.focusColumn).toBe(0)
  expect(up.path).toEqual(['projects'])
  expect(pastTheTop).toBe(up)
})

test('Down skips the locked Payroll, and a press on it chooses nothing', () => {
  // Arrange
  const onInvoices = chooseRow(initialColumnViewState(), 0, 'invoices')

  // Act
  const down = moveFocus(onInvoices, 'down')
  const pressed = chooseRow(onInvoices, 0, 'payroll')

  // Assert
  expect(down.path).toEqual(['workshop-notes'])
  expect(pressed).toBe(onInvoices)
})

test('Right does nothing from a file, an empty folder or a folder still loading, and Left nothing in the first column', () => {
  // Arrange
  const onFile = chooseRow(initialColumnViewState(), 0, 'workshop-notes')
  const onEmpty = {
    ...initialColumnViewState(),
    path: ['projects', 'website', 'specs', 'drafts'],
    focusColumn: 3,
  }
  const onLoading = chooseRow(
    chooseRow(initialColumnViewState(), 0, 'invoices'),
    1,
    'year-2026',
  )

  // Act
  const fromFile = moveFocus(onFile, 'right')
  const fromEmpty = moveFocus(onEmpty, 'right')
  const fromLoading = moveFocus(onLoading, 'right')
  const inFirst = moveFocus(moveFocus(initialColumnViewState(), 'left'), 'left')
  const leftOfFirst = moveFocus(inFirst, 'left')

  // Assert
  expect(fromFile).toBe(onFile)
  expect(fromEmpty).toBe(onEmpty)
  expect(fromLoading).toBe(onLoading)
  expect(leftOfFirst).toBe(inFirst)
})

test('a folder whose rows come slowly shows a column that loads, then its rows once they have come', () => {
  // Arrange
  const chosen = chooseRow(
    chooseRow(initialColumnViewState(), 0, 'invoices'),
    1,
    'year-2026',
  )

  // Act
  const loading = loadingFolderOf(chosen)
  const loaded = finishLoading(chosen, 'year-2026')

  // Assert
  expect(columnsOf(chosen).at(-1)).toEqual({ kind: 'loading', name: '2026' })
  expect(loading).toBe('year-2026')
  expect(columnsOf(loaded).at(-1)?.kind).toBe('rows')
  expect(loadingFolderOf(loaded)).toBeNull()
  expect(finishLoading(loaded, 'year-2026')).toBe(loaded)
})

test('an empty folder opens a column that says it is empty, and a file opens its preview', () => {
  // Arrange
  const deep = {
    ...initialColumnViewState(),
    path: ['projects', 'website', 'specs', 'drafts'],
    focusColumn: 3,
  }

  // Act
  const onEmpty = columnsOf(deep)
  const onFile = columnsOf(chooseRow(deep, 3, 'layout-notes'))

  // Assert
  expect(onEmpty.map((column) => column.kind)).toEqual([
    'rows',
    'rows',
    'rows',
    'rows',
    'empty',
  ])
  expect(onFile.at(-1)).toEqual({
    kind: 'preview',
    name: 'Layout notes',
    file: {
      kind: 'file',
      id: 'layout-notes',
      name: 'Layout notes',
      detail: 'Edited today, 4 pages',
    },
  })
})

test('Right into a column with no chosen row chooses its first row, and a press of a row the column does not show chooses nothing', () => {
  // Arrange
  const onHiring = chooseRow(initialColumnViewState(), 1, 'hiring')

  // Act
  const right = moveFocus(onHiring, 'right')
  const stray = chooseRow(onHiring, 0, 'specs')

  // Assert
  expect(right.path).toEqual(['projects', 'hiring', 'open-roles'])
  expect(right.focusColumn).toBe(2)
  expect(stray).toBe(onHiring)
})
