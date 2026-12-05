import { expect, test } from 'vitest'

import {
  cssOf,
  curveNamed,
  EASING_CURVES,
  progressAt,
  trailOf,
} from './easing-curves.ts'

test('holds twelve curves, each named once, so that the exhibition shows twelve different ones', () => {
  // Arrange
  const names = EASING_CURVES.map((curve) => curve.name)

  // Act
  const distinctNames = new Set(names)

  // Assert
  expect(names).toHaveLength(12)
  expect(distinctNames.size).toBe(12)
})

test('names the curves by the words of MDN and easings.net: the five CSS keywords, then seven curves of easings.net', () => {
  // Arrange
  const fromMdn = EASING_CURVES.filter((curve) => curve.source === 'MDN')
  const fromEasingsNet = EASING_CURVES.filter(
    (curve) => curve.source === 'easings.net',
  )

  // Act
  const names = {
    mdn: fromMdn.map((curve) => curve.name),
    easingsNet: fromEasingsNet.map((curve) => curve.name),
  }

  // Assert
  expect(names).toEqual({
    mdn: ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out'],
    easingsNet: [
      'easeInSine',
      'easeOutQuad',
      'easeOutQuart',
      'easeInOutCubic',
      'easeOutExpo',
      'easeInBack',
      'easeOutBack',
    ],
  })
})

test('gives every curve its first and its last moment: nothing covered at the start, everything at the end', () => {
  // Arrange
  const curves = EASING_CURVES

  // Act
  const ends = curves.map((curve) => [
    progressAt(curve, 0),
    progressAt(curve, 1),
  ])

  // Assert
  expect(ends.every(([start, end]) => start === 0 && end === 1)).toBe(true)
})

test('moves at constant speed on linear: 30 percent of the time covers 30 percent of the distance', () => {
  // Arrange
  const linear = curveNamed('linear')

  // Act
  const covered = progressAt(linear, 0.3)

  // Assert
  expect(covered).toBeCloseTo(0.3, 5)
})

test('covers 80 percent of the distance by the middle of the time on ease, as CSS draws it', () => {
  // Arrange
  const ease = curveNamed('ease')

  // Act
  const covered = progressAt(ease, 0.5)

  // Assert
  expect(covered).toBeCloseTo(0.8024, 3)
})

test('covers less than half by the middle on ease-in and more than half on ease-out, and exactly half on ease-in-out', () => {
  // Arrange
  const names = ['ease-in', 'ease-out', 'ease-in-out']

  // Act
  const covered = names.map((name) => progressAt(curveNamed(name), 0.5))

  // Assert
  expect(covered[0]).toBeCloseTo(0.3154, 3)
  expect(covered[1]).toBeCloseTo(0.6846, 3)
  expect(covered[2]).toBeCloseTo(0.5, 5)
})

test('covers 49 percent of the distance in the first tenth of the time on easeOutExpo, the curve this site moves on', () => {
  // Arrange
  const easeOutExpo = curveNamed('easeOutExpo')

  // Act
  const covered = progressAt(easeOutExpo, 0.1)

  // Assert
  expect(covered).toBeCloseTo(0.4944, 3)
})

test('leaves the range 0 to 1 on the Back curves: easeInBack pulls back below 0 and easeOutBack goes beyond 1', () => {
  // Arrange
  const easeInBack = curveNamed('easeInBack')
  const easeOutBack = curveNamed('easeOutBack')

  // Act
  const pulledBack = progressAt(easeInBack, 0.2)
  const overshoot = progressAt(easeOutBack, 0.8)

  // Assert
  expect(pulledBack).toBeCloseTo(-0.0425, 3)
  expect(overshoot).toBeCloseTo(1.0425, 3)
})

test('holds a time outside 0 to 1 to the nearest end, so that a late frame never draws the dot past its track', () => {
  // Arrange
  const easeOutQuart = curveNamed('easeOutQuart')

  // Act
  const before = progressAt(easeOutQuart, -0.5)
  const after = progressAt(easeOutQuart, 1.5)

  // Assert
  expect(before).toBe(0)
  expect(after).toBe(1)
})

test('lists the distance covered at equally spaced moments: linear gives equal steps, ease-out gives big steps first', () => {
  // Arrange
  const linear = curveNamed('linear')
  const easeOut = curveNamed('ease-out')

  // Act
  const linearTrail = trailOf(linear, 5)
  const easeOutTrail = trailOf(easeOut, 3)

  // Assert
  expect(linearTrail).toHaveLength(5)
  expect(linearTrail[0]).toBe(0)
  expect(linearTrail[1]).toBeCloseTo(0.25, 6)
  expect(linearTrail[2]).toBeCloseTo(0.5, 6)
  expect(linearTrail[3]).toBeCloseTo(0.75, 6)
  expect(linearTrail[4]).toBe(1)
  expect(easeOutTrail[1]).toBeCloseTo(0.6846, 3)
})

test('writes the keyword for a curve CSS names and the cubic-bezier of the numbers for one easings.net names', () => {
  // Arrange
  const keyword = curveNamed('ease-in-out')
  const named = curveNamed('easeOutExpo')

  // Act
  const written = [cssOf(keyword), cssOf(named)]

  // Assert
  expect(written).toEqual(['ease-in-out', 'cubic-bezier(0.16, 1, 0.3, 1)'])
})

test('falls back to linear for a name that is none of the twelve', () => {
  // Arrange
  const unknownName = 'easeInOutElastic'

  // Act
  const curve = curveNamed(unknownName)

  // Assert
  expect(curve.name).toBe('linear')
})
