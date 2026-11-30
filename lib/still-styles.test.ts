// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { fingerprintOf, LOOK_PROPERTIES, readLook } from './still-styles.ts'

test("gives one line for each element of the page, in its order, with the element's depth, name and styles", () => {
  // Arrange
  document.body.innerHTML =
    '<main style="opacity: 0.5"><p style="opacity: 1">Files</p></main><aside style="opacity: 0.25"></aside>'

  // Act
  const lines = readLook(['opacity'])

  // Assert
  expect(lines.slice(1)).toEqual([
    '1 main opacity:0.5',
    '2 p opacity:1',
    '1 aside opacity:0.25',
  ])
})

test('changes when one corner of one element does, which a picture compared with a tolerance would not show', () => {
  // Arrange
  document.body.innerHTML = '<span style="border-radius: 6px"></span>'
  const before = readLook(LOOK_PROPERTIES)

  // Act
  document.body.innerHTML = '<span style="border-radius: 16px"></span>'
  const after = readLook(LOOK_PROPERTIES)

  // Assert
  expect([before.length, after.length, before[1] === after[1]]).toEqual([
    2,
    2,
    false,
  ])
})

test('gives the same look the same fingerprint, and another look another one', () => {
  // Arrange
  const look = ['0 body display:block', '1 main border-radius:6px']
  const sameLook = ['0 body display:block', '1 main border-radius:6px']
  const otherLook = ['0 body display:block', '1 main border-radius:16px']

  // Act
  const fingerprints = [look, sameLook, otherLook].map((lines) =>
    fingerprintOf(lines),
  )

  // Assert
  expect([
    fingerprints[0] === fingerprints[1],
    fingerprints[0] === fingerprints[2],
    fingerprints[0]?.length,
  ]).toEqual([true, false, 16])
})
