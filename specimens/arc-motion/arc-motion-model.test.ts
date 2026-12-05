import { expect, test } from 'vitest'

import {
  ACROSS_CURVE,
  RISE_CURVE,
  STRAIGHT_CURVE,
  arcMotionCss,
  curveText,
  dotsOf,
  progressAt,
  statusOf,
} from './arc-motion-model.ts'

test('a curve is written as CSS writes it, with its spaces', () => {
  // Arrange
  // Act
  const text = curveText([0.4, 0, 1, 1])

  // Assert
  expect(text).toBe('cubic-bezier(0.4, 0, 1, 1)')
})

test('the dots of the straight path stand where cubic-bezier(0.4, 0, 0.2, 1) puts the card after each eighth of its time', () => {
  // Arrange
  // Act
  const dots = dotsOf(STRAIGHT_CURVE)

  // Assert
  expect(dots).toEqual([0, 0.043, 0.237, 0.56, 0.776, 0.894, 0.959, 0.991, 1])
})

test('the dots of the sideways move of the arc stand where cubic-bezier(0, 0, 0.2, 1) puts the card, 0.359 at the first, not the 0.199 of the ease-out keyword', () => {
  // Arrange
  // Act
  const dots = dotsOf(ACROSS_CURVE)

  // Assert
  expect(dots).toEqual([0, 0.359, 0.578, 0.73, 0.839, 0.915, 0.964, 0.991, 1])
})

test('the dots of the rise of the arc stand where cubic-bezier(0.4, 0, 1, 1) puts the card', () => {
  // Arrange
  // Act
  const dots = dotsOf(RISE_CURVE)

  // Assert
  expect(dots).toEqual([0, 0.028, 0.099, 0.2, 0.325, 0.469, 0.63, 0.807, 1])
})

test('a curve starts at 0 and ends at 1, and the middle of a linear one is the middle', () => {
  // Arrange
  const linear: readonly [number, number, number, number] = [0, 0, 1, 1]

  // Act
  const start = progressAt(STRAIGHT_CURVE, 0)
  const end = progressAt(STRAIGHT_CURVE, 1)
  const middle = progressAt(linear, 0.5)

  // Assert
  expect(start).toBeCloseTo(0, 9)
  expect(end).toBeCloseTo(1, 9)
  expect(middle).toBeCloseTo(0.5, 9)
})

test('the status line says the cards are at their start, at their goals under reduced motion, or for how long they move', () => {
  // Arrange
  const atRest = { phase: 'rest', run: 0, speed: 'normal' } as const
  const moved = { phase: 'moved', run: 1, speed: 'normal' } as const
  const slow = { phase: 'moved', run: 2, speed: 'slow' } as const

  // Act
  const restWords = statusOf(atRest, false)
  const reducedWords = statusOf(moved, true)
  const normalWords = statusOf(moved, false)
  const slowWords = statusOf(slow, false)

  // Assert
  expect(restWords).toBe('The cards are at their start.')
  expect(reducedWords).toBe('The cards are at their goals.')
  expect(normalWords).toBe('The cards move for 1000 ms each.')
  expect(slowWords).toBe('The cards move for 4000 ms each.')
})

test('the style plays each card on the curve its caption names, and only under no-preference', () => {
  // Arrange
  // Act
  const css = arcMotionCss()
  const [, motionBlock] = css.split(
    '@media (prefers-reduced-motion: no-preference)',
  )

  // Assert
  expect(motionBlock).toContain(
    '.am-straight { animation: am-diagonal var(--am-duration) cubic-bezier(0.4, 0, 0.2, 1) both; }',
  )
  expect(motionBlock).toContain(
    '.am-x { animation: am-across var(--am-duration) cubic-bezier(0, 0, 0.2, 1) both; }',
  )
  expect(motionBlock).toContain(
    '.am-y { animation: am-up var(--am-duration) cubic-bezier(0.4, 0, 1, 1) both; }',
  )
  expect(motionBlock).toContain(
    '.am-flat { animation: am-across var(--am-duration) cubic-bezier(0.4, 0, 0.2, 1) both; }',
  )
  // No animation stands outside the block
  expect(
    css.split('@media (prefers-reduced-motion: no-preference)')[0],
  ).not.toMatch(/animation:/u)
})

test('the style holds each card at its goal in the moved phase, so that a reader who asked for less motion sees the end at once', () => {
  // Arrange
  // Act
  const css = arcMotionCss()

  // Assert
  expect(css).toContain(
    "[data-am-phase='moved'] .am-straight { transform: translate(calc(100cqw - 64px), -110px); }",
  )
  expect(css).toContain(
    "[data-am-phase='moved'] .am-y { transform: translateY(-110px); }",
  )
})
