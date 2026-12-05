import { expect, test } from 'vitest'

import {
  bounceCss,
  bounceStops,
  reboundHeights,
  reboundMarks,
  statusOf,
} from './bounce-model.ts'

test('the bounce falls from 100 pixels, rebounds to 25 and then 6.25, and lands at 40, 80 and 100 percent of its time', () => {
  // Arrange
  // Act
  const stops = bounceStops()

  // Assert
  expect(stops).toEqual([
    { percent: 0, lift: 100 },
    { percent: 40, lift: 0 },
    { percent: 60, lift: 25 },
    { percent: 80, lift: 0 },
    { percent: 90, lift: 6.25 },
    { percent: 100, lift: 0 },
  ])
})

test('no point of the bounce is below the line it lands on, so that every rebound comes back from above', () => {
  // Arrange
  // Act
  const lifts = bounceStops().map((stop) => stop.lift)

  // Assert
  expect(Math.min(...lifts)).toBe(0)
})

test('the style drops each ball from 100 pixels, which is what a ball held up stands at', () => {
  // Arrange
  // Act
  const css = bounceCss()

  // Assert
  expect(css).toContain('.bn-ball { transform: translateY(-100px); }')
  expect(css).toContain("[data-bn-phase='moved'] .bn-ball { transform: none; }")
  expect(css).toContain(
    '0% { transform: translateY(-100px); animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45); }',
  )
  expect(css).toContain(
    '60% { transform: translateY(-25px); animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45); }',
  )
  expect(css).toContain('100% { transform: translateY(0px); }')
})

test('the style runs the ease-out ball on the curve its caption names, and every animation stands under no-preference', () => {
  // Arrange
  // Act
  const css = bounceCss()
  const [outside, motionBlock] = css.split(
    '@media (prefers-reduced-motion: no-preference)',
  )

  // Assert
  expect(motionBlock).toContain(
    '.bn-ease { animation: bn-ease var(--bn-ease) cubic-bezier(0, 0, 0.2, 1) both; }',
  )
  expect(motionBlock).toContain(
    '.bn-bounce { animation: bn-bounce var(--bn-bounce) linear both; }',
  )
  expect(outside).not.toMatch(/animation:/u)
})

test('the status line says the balls are held up, on the line under reduced motion, or for how long each falls', () => {
  // Arrange
  const held = { phase: 'rest', run: 0, speed: 'normal' } as const
  const dropped = { phase: 'moved', run: 1, speed: 'normal' } as const
  const slow = { phase: 'moved', run: 2, speed: 'slow' } as const

  // Act
  const heldWords = statusOf(held, false)
  const reducedWords = statusOf(dropped, true)
  const normalWords = statusOf(dropped, false)
  const slowWords = statusOf(slow, false)

  // Assert
  expect(heldWords).toBe('The balls are held up.')
  expect(reducedWords).toBe('The balls are on the line.')
  expect(normalWords).toBe('The balls fall: 600, 700 and 300 ms.')
  expect(slowWords).toBe('The balls fall: 2400, 2800 and 1200 ms.')
})

test('the dashed marks stand at the tops of the two rebounds: 25 and 6.25 pixels above the top of a ball on the line', () => {
  // Arrange
  // Act
  const marks = reboundMarks()

  // Assert
  expect(marks).toEqual([85, 66.25])
})

test('the rebounds are a quarter of the height and a quarter of that', () => {
  // Arrange
  // Act
  const heights = reboundHeights()

  // Assert
  expect(heights).toEqual([25, 6.25])
})
