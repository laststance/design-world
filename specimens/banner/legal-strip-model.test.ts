import { expect, test } from 'vitest'

import {
  NOTE_SENTENCES,
  initialStripState,
  noteWords,
  stripReducer,
} from './legal-strip-model.ts'

test('a strip that is closed is remembered, so that a new visit does not bring it back', () => {
  // Arrange
  const shown = initialStripState('open')

  // Act
  const closed = stripReducer(shown, { type: 'close' })

  // Assert
  expect(closed).toEqual({ isRemembered: true, loadCount: 1, note: 'closed' })
})

test('a reload keeps a remembered choice and counts one more load', () => {
  // Arrange
  const closed = stripReducer(initialStripState('open'), { type: 'close' })

  // Act
  const reloaded = stripReducer(closed, { type: 'reload' })

  // Assert
  expect(reloaded).toEqual({
    isRemembered: true,
    loadCount: 2,
    note: 'reloaded-closed',
  })
})

test('a reload of a strip nobody closed leaves it shown and says so', () => {
  // Arrange
  const shown = initialStripState('open')

  // Act
  const reloaded = stripReducer(shown, { type: 'reload' })

  // Assert
  expect(reloaded.isRemembered).toBe(false)
  expect(noteWords(reloaded.note)).toBe(
    'Loaded again. The strip is there, because nobody closed it.',
  )
})

test('showing the strip again forgets the choice', () => {
  // Arrange
  const closed = initialStripState('closed')

  // Act
  const shownAgain = stripReducer(closed, { type: 'show-again' })

  // Assert
  expect(shownAgain.isRemembered).toBe(false)
  expect(noteWords(shownAgain.note)).toBe(
    'The strip is back, and the choice is forgotten.',
  )
})

test('a press on a link of the strip changes no choice and says the page stays where it is', () => {
  // Arrange
  const closed = initialStripState('closed')

  // Act
  const afterLink = stripReducer(closed, { type: 'link' })

  // Assert
  expect(afterLink.isRemembered).toBe(true)
  expect(noteWords(afterLink.note)).toBe(
    'The page stays where it is. A real link opens that document.',
  )
})

test('the room of the note line is kept for the five sentences the page can say, and for no empty one', () => {
  // Arrange
  const expectedCount = 5

  // Act
  const sentences = NOTE_SENTENCES

  // Assert
  expect(sentences).toHaveLength(expectedCount)
  expect(sentences).toContain(
    'Loaded again. The strip stays closed, because the choice was remembered.',
  )
  expect(sentences).not.toContain('')
})
