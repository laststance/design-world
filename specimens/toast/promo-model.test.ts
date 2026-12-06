import { expect, test } from 'vitest'

import {
  PROMO_SENTENCES,
  initialPromoState,
  promoNoteWords,
  promoReducer,
} from './promo-model.ts'

test('a card that is dismissed stays dismissed until the page brings it back', () => {
  // Arrange
  const shown = initialPromoState('open')

  // Act
  const dismissed = promoReducer(shown, 'dismiss')
  const back = promoReducer(dismissed, 'bring-back')

  // Assert
  expect([dismissed.isDismissed, back.isDismissed]).toEqual([true, false])
})

test('pressing the call to action leaves the card where it is and says what a real page would do', () => {
  // Arrange
  const shown = initialPromoState('open')

  // Act
  const accepted = promoReducer(shown, 'accept')

  // Assert
  expect(accepted.isDismissed).toBe(false)
  expect(promoNoteWords(accepted.note)).toBe(
    'In a real page the button opens the sign-up for the trial.',
  )
})

test('the closed state starts dismissed with nothing to say', () => {
  // Arrange
  const state = initialPromoState('closed')

  // Act
  const words = promoNoteWords(state.note)

  // Assert
  expect(state.isDismissed).toBe(true)
  expect(words).toBe('')
})

test('the room of the note line is kept for the three sentences the page can say', () => {
  // Arrange
  const expectedCount = 3

  // Act
  const sentences = PROMO_SENTENCES

  // Assert
  expect(sentences).toHaveLength(expectedCount)
  expect(sentences).toContain('The card is back, and the choice is forgotten.')
})
