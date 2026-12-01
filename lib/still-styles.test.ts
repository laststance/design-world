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

test("changes when an element's shape or paint does and its box does not: a clip, a mask, a turn, an icon's fill and stroke, its letters' case", () => {
  // Arrange
  const styles = [
    'width: 28px; height: 28px',
    'width: 28px; height: 28px; clip-path: circle(50%)',
    'width: 28px; height: 28px; mask-image: linear-gradient(black, transparent)',
    'width: 28px; height: 28px; transform: rotate(90deg)',
    'width: 28px; height: 28px; rotate: 90deg',
    'width: 28px; height: 28px; background-position: 50% 50%',
    'width: 28px; height: 28px; background-size: cover',
    'width: 28px; height: 28px; object-fit: cover',
    'width: 28px; height: 28px; fill: rgb(255, 0, 0)',
    'width: 28px; height: 28px; stroke: rgb(255, 0, 0)',
    'width: 28px; height: 28px; stroke-width: 2px',
    'width: 28px; height: 28px; text-transform: uppercase',
  ]

  // Act
  const lines = styles.map((style) => {
    const icon = document.createElement('span')
    icon.setAttribute('style', style)
    document.body.replaceChildren(icon)
    return readLook({ properties: LOOK_PROPERTIES, boxed: 'never' })[1]
  })

  // Assert
  expect(new Set(lines).size).toBe(12)
})

test("reads a picture of the page's own origin by its path, so that the same look served on another port reads the same, and a picture of another origin whole", () => {
  // Arrange
  // A browser names the picture by its whole address, in double quotes
  const ownPicture = document.createElement('span')
  ownPicture.setAttribute(
    'style',
    `mask-image: url("${location.origin}/assets/mask.svg")`,
  )
  const otherPicture = document.createElement('i')
  otherPicture.setAttribute(
    'style',
    'mask-image: url("https://pictures.example/mask.svg")',
  )
  document.body.replaceChildren(ownPicture, otherPicture)

  // Act
  const lines = readLook({ properties: ['mask-image'], boxed: 'never' })

  // Assert
  expect(lines.slice(1).map((line) => line.split('; ')[0])).toEqual([
    '1 span mask-image:url("/assets/mask.svg")',
    '1 i mask-image:url("https://pictures.example/mask.svg")',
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
