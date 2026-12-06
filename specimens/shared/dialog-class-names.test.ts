import { expect, test } from 'vitest'

import {
  DIALOG_DANGER_BUTTON_CLASS,
  DIALOG_QUIET_BUTTON_CLASS,
  DIALOG_STRONG_BUTTON_CLASS,
} from './dialog-class-names.ts'

test('every button of the dialogs is 40px tall with a mouse and 44px under a finger', () => {
  // Arrange
  const buttons = [
    DIALOG_QUIET_BUTTON_CLASS,
    DIALOG_STRONG_BUTTON_CLASS,
    DIALOG_DANGER_BUTTON_CLASS,
  ]

  // Act
  const heights = buttons.map((classes) =>
    classes
      .split(' ')
      .filter((name) => name.includes('min-h-') && !name.includes('aria-'))
      .join(' '),
  )

  // Assert
  expect(heights).toEqual([
    'min-h-10 any-pointer-coarse:min-h-11',
    'min-h-10 any-pointer-coarse:min-h-11',
    'min-h-10 any-pointer-coarse:min-h-11',
  ])
})
