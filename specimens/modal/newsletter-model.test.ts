import { expect, test } from 'vitest'

import {
  EMPTY_NEWSLETTER_STATE,
  emailLookOf,
  hintOf,
  newsletterReducer,
} from './newsletter-model.ts'

test('an empty field looks empty, so the button stays dim and the hint says what lights it', () => {
  // Arrange
  const state = EMPTY_NEWSLETTER_STATE

  // Act
  const look = emailLookOf(state)

  // Assert
  expect(look).toBe('empty')
  expect(hintOf(look)).toBe(
    'The button lights once the field holds a whole address.',
  )
})

test('an address that is not whole yet is called on its way while the reader types, not wrong', () => {
  // Arrange
  const typed = newsletterReducer(EMPTY_NEWSLETTER_STATE, {
    type: 'type',
    text: 'reader@',
  })

  // Act
  const look = emailLookOf(typed)

  // Assert
  expect(look).toBe('partial')
})

test('a press on the dim button marks an address that is not whole as wrong and sends nothing', () => {
  // Arrange
  const typed = newsletterReducer(EMPTY_NEWSLETTER_STATE, {
    type: 'type',
    text: 'reader@mail',
  })

  // Act
  const pressed = newsletterReducer(typed, { type: 'submit' })

  // Assert
  expect(emailLookOf(pressed)).toBe('invalid')
  expect(pressed.isSubmitted).toBe(false)
})

test('typing again takes the wrong mark away, so that mending an address is not scolded', () => {
  // Arrange
  const wrong = newsletterReducer(
    newsletterReducer(EMPTY_NEWSLETTER_STATE, { type: 'type', text: 'a@b' }),
    { type: 'check' },
  )

  // Act
  const mending = newsletterReducer(wrong, { type: 'type', text: 'a@b.' })

  // Assert
  expect(emailLookOf(wrong)).toBe('invalid')
  expect(emailLookOf(mending)).toBe('partial')
})

test('a whole address lights the button and is sent by a submit', () => {
  // Arrange
  const typed = newsletterReducer(EMPTY_NEWSLETTER_STATE, {
    type: 'type',
    text: 'reader@mail.test',
  })

  // Act
  const sent = newsletterReducer(typed, { type: 'submit' })

  // Assert
  expect(emailLookOf(typed)).toBe('valid')
  expect(sent.isSubmitted).toBe(true)
})

test('a reset empties the field and forgets that anything was sent', () => {
  // Arrange
  const sent = {
    text: 'reader@mail.test',
    isChecked: false,
    isSubmitted: true,
  }

  // Act
  const reset = newsletterReducer(sent, { type: 'reset' })

  // Assert
  expect(reset).toEqual({ text: '', isChecked: false, isSubmitted: false })
})
