import { expect, test } from 'vitest'

import { placeTip } from './tip-placement.ts'
import type { TipPlacementInput } from './tip-placement.ts'

/** The window of a phone, with the term in the middle of it, as a base for each test to change. */
const PHONE: TipPlacementInput = {
  trigger: { left: 150, top: 300, width: 90, height: 40 },
  tip: { width: 300, height: 90 },
  bounds: { left: 0, top: 0, width: 390, height: 800 },
  gutter: 8,
  gap: 10,
  arrowInset: 16,
}

test('a tip stands above its term, centred on it, with its arrow in the middle', () => {
  // Arrange
  const input: TipPlacementInput = {
    ...PHONE,
    tip: { width: 200, height: 80 },
    trigger: { left: 150, top: 300, width: 90, height: 40 },
  }

  // Act
  const placement = placeTip(input)

  // Assert
  expect(placement).toEqual({ side: 'top', left: 95, top: 210, arrowLeft: 100 })
})

test('a tip of a term near the left edge keeps the gutter and its arrow still points at the term', () => {
  // Arrange
  const input: TipPlacementInput = {
    ...PHONE,
    trigger: { left: 10, top: 300, width: 60, height: 40 },
    tip: { width: 300, height: 90 },
  }

  // Act
  const placement = placeTip(input)

  // Assert
  expect(placement.left).toBe(8)
  expect(placement.arrowLeft).toBe(32)
})

test('a tip of a term near the right edge keeps the gutter and its arrow moves toward the right corner', () => {
  // Arrange
  const input: TipPlacementInput = {
    ...PHONE,
    trigger: { left: 320, top: 300, width: 60, height: 40 },
    tip: { width: 300, height: 90 },
  }

  // Act
  const placement = placeTip(input)

  // Assert
  expect(placement.left).toBe(82)
  expect(placement.arrowLeft).toBe(268)
})

test('a tip with no room above its term goes below it', () => {
  // Arrange
  const input: TipPlacementInput = {
    ...PHONE,
    trigger: { left: 150, top: 60, width: 90, height: 40 },
  }

  // Act
  const placement = placeTip(input)

  // Assert
  expect(placement.side).toBe('bottom')
  expect(placement.top).toBe(110)
})

test('the arrow never hangs off a corner of the tip, even for a term at the very edge', () => {
  // Arrange
  const input: TipPlacementInput = {
    ...PHONE,
    trigger: { left: 0, top: 300, width: 20, height: 40 },
  }

  // Act
  const placement = placeTip(input)

  // Assert
  expect(placement.arrowLeft).toBe(16)
})

test('a tip wider than its room starts at the gutter', () => {
  // Arrange
  const input: TipPlacementInput = {
    ...PHONE,
    bounds: { left: 0, top: 0, width: 342, height: 800 },
    tip: { width: 400, height: 90 },
  }

  // Act
  const placement = placeTip(input)

  // Assert
  expect(placement.left).toBe(8)
})
