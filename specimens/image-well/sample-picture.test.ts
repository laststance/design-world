import { expect, test } from 'vitest'

import { makeSamplePicture } from './sample-picture.ts'

/**
 * Reads the SVG text out of a sample's data address.
 *
 * @param url - The data address.
 * @returns The SVG markup.
 */
function svgOf(url: string): string {
  return decodeURIComponent(url.slice(url.indexOf(',') + 1))
}

test('a sample is a drawn SVG picture of 320 by 320 pixels with no file size and a name of its number', () => {
  // Arrange
  const index = 4

  // Act
  const picture = makeSamplePicture(index)

  // Assert
  expect(picture.url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true)
  expect(picture.name).toBe('sample-4.svg')
  expect([picture.width, picture.height, picture.bytes]).toEqual([
    320,
    320,
    null,
  ])
  expect(picture.source).toBe('sample')
  expect(svgOf(picture.url)).toContain('width="320" height="320"')
})

test('each number of sample has its own colours, and the same number is drawn the same way twice', () => {
  // Arrange
  const first = makeSamplePicture(1)
  const second = makeSamplePicture(2)

  // Act
  const again = makeSamplePicture(1)

  // Assert
  expect(first.url).not.toBe(second.url)
  expect(again.url).toBe(first.url)
  expect(svgOf(first.url)).toContain('hsl(67 70% 72%)')
  expect(svgOf(second.url)).toContain('hsl(134 70% 72%)')
})
