import { expect, test } from 'vitest'

import {
  DIALOG_BACKDROP_CLASS,
  DIALOG_ERROR_ROOM_CLASS,
  DIALOG_POPUP_CLASS,
} from './social-class-names.ts'

test('the providers dialog and its scrim fade over 200ms on the ease-out curve, so that the card is never half there while the scrim is gone', () => {
  // Arrange
  const fade = ['motion-safe:duration-200', 'motion-safe:ease-out']

  // Act
  const scrimHolds = fade.map((name) =>
    DIALOG_BACKDROP_CLASS.split(' ').includes(name),
  )
  const cardHolds = fade.map((name) =>
    DIALOG_POPUP_CLASS.split(' ').includes(name),
  )

  // Assert
  expect(scrimHolds).toEqual([true, true])
  expect(cardHolds).toEqual([true, true])
})

test('the room of a box error is one line of 20px, so that Log in stays where it was pressed', () => {
  // Arrange
  const room = DIALOG_ERROR_ROOM_CLASS

  // Act
  const classes = room.split(' ')

  // Assert
  expect(classes).toEqual(['min-h-5'])
})
