import { expect, test } from 'vitest'

import {
  OUTCOME_SENTENCES,
  initialSuggestionState,
  outcomeWords,
  suggestionReducer,
} from './suggestion-model.ts'

test('the open state starts with the card on screen and no answer', () => {
  // Arrange
  const state = initialSuggestionState('open')

  // Act
  const snapshot = { isOpen: state.isOpen, answer: state.answer }

  // Assert
  expect(snapshot).toEqual({ isOpen: true, answer: null })
})

test('each answer puts the card away and remembers which answer it was', () => {
  // Arrange
  const open = initialSuggestionState('open')

  // Act
  const answers = (['yes', 'no', 'dismissed'] as const).map((answer) =>
    suggestionReducer(open, { type: 'answer', answer }),
  )

  // Assert
  expect(answers).toEqual([
    { isOpen: false, answer: 'yes' },
    { isOpen: false, answer: 'no' },
    { isOpen: false, answer: 'dismissed' },
  ])
})

test('asking again brings the card back and keeps the last answer for the line on the page', () => {
  // Arrange
  const answered = suggestionReducer(initialSuggestionState('open'), {
    type: 'answer',
    answer: 'no',
  })

  // Act
  const again = suggestionReducer(answered, { type: 'ask-again' })

  // Assert
  expect(again).toEqual({ isOpen: true, answer: 'no' })
})

test('a no is a full reply: the line says the app will not ask again today and that nothing else changed', () => {
  // Arrange
  const answer = 'no'

  // Act
  const words = outcomeWords(answer)

  // Assert
  expect(words).toBe(
    'Understood. Tallow will not ask again today, and the calendar is as it was.',
  )
})

test('before any answer the line is empty', () => {
  // Arrange
  const answer = null

  // Act
  const words = outcomeWords(answer)

  // Assert
  expect(words).toBe('')
})

test('the room of the outcome line is kept for the three outcomes the page can say', () => {
  // Arrange
  const expectedCount = 3

  // Act
  const sentences = OUTCOME_SENTENCES

  // Assert
  expect(sentences).toHaveLength(expectedCount)
  expect(sentences).toContain(
    'Understood. Tallow will not ask again today, and the calendar is as it was.',
  )
})
