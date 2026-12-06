import { expect, test } from 'vitest'

import {
  initialMenuState,
  menuReducer,
  orderedFiles,
  possibleMessages,
} from './menu-model.ts'

test('a choice says what it would have done to the file and changes nothing else', () => {
  // Arrange
  const before = initialMenuState()

  // Act
  const after = menuReducer(before, {
    type: 'choose',
    label: 'Rename',
    target: 'Invoice-1041.pdf',
  })

  // Assert
  expect(after).toEqual({
    message: 'Chose Rename on Invoice-1041.pdf. Nothing is changed.',
    pinned: [],
  })
})

test('pinning a file says so and keeps the order in which files were pinned', () => {
  // Arrange
  const first = menuReducer(initialMenuState(), {
    type: 'pin',
    target: 'Quote-0907.pdf',
    isPinned: true,
  })

  // Act
  const second = menuReducer(first, {
    type: 'pin',
    target: 'Receipt-0312.png',
    isPinned: true,
  })

  // Assert
  expect(first.message).toBe('Quote-0907.pdf is pinned to the top.')
  expect(second.pinned).toEqual(['Quote-0907.pdf', 'Receipt-0312.png'])
})

test('pinning a file twice lists it once', () => {
  // Arrange
  const pinnedOnce = menuReducer(initialMenuState(), {
    type: 'pin',
    target: 'Quote-0907.pdf',
    isPinned: true,
  })

  // Act
  const pinnedTwice = menuReducer(pinnedOnce, {
    type: 'pin',
    target: 'Quote-0907.pdf',
    isPinned: true,
  })

  // Assert
  expect(pinnedTwice.pinned).toEqual(['Quote-0907.pdf'])
})

test('unpinning a file takes it out of the pinned and says so', () => {
  // Arrange
  const pinned = menuReducer(initialMenuState(), {
    type: 'pin',
    target: 'Quote-0907.pdf',
    isPinned: true,
  })

  // Act
  const unpinned = menuReducer(pinned, {
    type: 'pin',
    target: 'Quote-0907.pdf',
    isPinned: false,
  })

  // Assert
  expect(unpinned).toEqual({
    message: 'Quote-0907.pdf is no longer pinned.',
    pinned: [],
  })
})

test('the list shows the pinned files first and the others in the folder order', () => {
  // Arrange
  const pinned = ['Quote-0907.pdf']

  // Act
  const names = orderedFiles(pinned).map((file) => file.name)

  // Assert
  expect(names).toEqual([
    'Quote-0907.pdf',
    'Invoice-1041.pdf',
    'Receipt-0312.png',
  ])
})

test('with no file pinned the list is the folder order', () => {
  // Arrange
  const pinned: string[] = []

  // Act
  const names = orderedFiles(pinned).map((file) => file.name)

  // Assert
  expect(names).toEqual([
    'Invoice-1041.pdf',
    'Receipt-0312.png',
    'Quote-0907.pdf',
  ])
})

test('the status line can say a choice of every entry of a file menu, and the two sentences of the pin', () => {
  // Arrange
  const sentences = possibleMessages()

  // Act
  const hasEveryChoice = [
    'Chose Open on Receipt-0312.png. Nothing is changed.',
    'Chose Duplicate on Quote-0907.pdf. Nothing is changed.',
    'Chose Move to This week on Invoice-1041.pdf. Nothing is changed.',
    'Chose Delete on Invoice-1041.pdf. Nothing is changed.',
    'Chose Select all on Empty space in Invoices. Nothing is changed.',
    'Quote-0907.pdf is pinned to the top.',
    'Quote-0907.pdf is no longer pinned.',
    'Nothing chosen yet.',
  ].every((sentence) => sentences.includes(sentence))

  // Assert
  expect(hasEveryChoice).toBe(true)
  expect(new Set(sentences).size).toBe(sentences.length)
})
