import { expect, test } from 'vitest'

import {
  replyStatusOf,
  shadowOffsetOf,
  shadowTransform,
} from './keepsake-model.ts'

test('puts the shadow straight below a flat card, so that nothing leans yet', () => {
  // Arrange
  const flat = { rotateX: 0, rotateY: 0 }

  // Act
  const offset = shadowOffsetOf(flat)

  // Assert
  expect(offset).toEqual({ x: 0, y: 20 })
})

test('slides the shadow to the left when the right edge goes away, so that it moves the other way from the lean', () => {
  // Arrange
  const leaningRight = { rotateX: 0, rotateY: 10 }

  // Act
  const offset = shadowOffsetOf(leaningRight)

  // Assert
  expect(offset).toEqual({ x: -16, y: 20 })
})

test('slides the shadow down when the top edge goes away, so that it moves the other way from the lean', () => {
  // Arrange
  const leaningUp = { rotateX: 10, rotateY: 0 }

  // Act
  const offset = shadowOffsetOf(leaningUp)

  // Assert
  expect(offset).toEqual({ x: 0, y: 36 })
})

test('writes the shadow place as a translate with no layout, so that only a transform moves', () => {
  // Arrange
  const tilt = { rotateX: 5, rotateY: -10 }

  // Act
  const transform = shadowTransform(tilt)

  // Assert
  expect(transform).toBe('translate3d(16px, 28px, 0)')
})

test('refuses a reply with no name and says what to add', () => {
  // Arrange
  const name = '   '

  // Act
  const status = replyStatusOf(name)

  // Assert
  expect(status).toEqual({ isValid: false, message: 'Add your name first.' })
})

test('notes a reply with a name and thanks that name without the spaces round it', () => {
  // Arrange
  const name = '  Ines '

  // Act
  const status = replyStatusOf(name)

  // Assert
  expect(status).toEqual({
    isValid: true,
    message: 'Your reply is noted, Ines.',
  })
})
