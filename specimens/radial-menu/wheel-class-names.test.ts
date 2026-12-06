import { expect, test } from 'vitest'

import { ITEM_CLASS } from './wheel-class-names.ts'
import { WHEEL_MOVE_MS } from './wheel-model.ts'

test('the items travel for the time the closed wheel stays drawn, so that none is cut off while it goes back', () => {
  // Arrange
  // Act
  const classes = ITEM_CLASS.split(' ')

  // Assert
  expect(WHEEL_MOVE_MS).toBe(200)
  expect(classes).toContain('motion-safe:duration-200')
})

test('the items move their place, fade and ease their hover and press colours only where motion is welcome, never with an `all` transition', () => {
  // Arrange
  // Act
  const classes = ITEM_CLASS.split(' ')

  // Assert
  expect(classes).toContain(
    'motion-safe:transition-[translate,opacity,border-color,background-color]',
  )
  expect(classes.filter((name) => name.startsWith('transition'))).toEqual([])
})
