// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'

import {
  BOXED_ELEMENTS,
  fingerprintOf,
  LOOK_PROPERTIES,
  readLook,
} from './still-styles.ts'

test("gives one line for each element of the page, in its order, with the element's depth, name and styles", () => {
  // Arrange
  document.body.innerHTML =
    '<main style="opacity: 0.5"><p style="opacity: 1">Files</p></main><aside style="opacity: 0.25"></aside>'

  // Act
  const lines = readLook({ properties: ['opacity'], boxed: 'never' })

  // Assert
  expect(lines.slice(1).map((line) => line.split(';')[0])).toEqual([
    '1 main opacity:0.5',
    '2 p opacity:1',
    '1 aside opacity:0.25',
  ])
})

test('changes when one corner of one element does, which a picture compared with a tolerance would not show', () => {
  // Arrange
  document.body.innerHTML = '<span style="border-radius: 6px"></span>'
  const before = readLook({ properties: LOOK_PROPERTIES, boxed: 'never' })

  // Act
  document.body.innerHTML = '<span style="border-radius: 16px"></span>'
  const after = readLook({ properties: LOOK_PROPERTIES, boxed: 'never' })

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

test('gives the whole box of what has no words or a set width, the height alone of what words make wide, and nothing of a run of words', () => {
  // Arrange
  document.body.innerHTML =
    '<main><ul><li><i style="display: block"></i><span style="display: inline">Files</span><p>Edited Monday</p></li></ul></main><aside data-specimen-overlay=""><h2>Release notes</h2><textarea></textarea></aside>'
  const boxes = vi
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(663.6, 12.2, 360.4, 576))

  // Act
  const lines = readLook({
    properties: ['opacity'],
    boxed: BOXED_ELEMENTS,
  })
  boxes.mockRestore()

  // Assert
  expect(
    lines.map((line) => `${line.split(' ')[1]} ${line.split('; ')[1] ?? '-'}`),
  ).toEqual([
    'body band:12,576',
    'main box:664,12,360,576',
    'ul band:12,576',
    'li box:664,12,360,576',
    'i box:664,12,360,576',
    'span -',
    'p band:12,576',
    'aside box:664,12,360,576',
    'h2 box:664,12,360,576',
    'textarea box:664,12,360,576',
  ])
})
