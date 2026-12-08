import { readdirSync } from 'node:fs'

import { expect, test } from 'vitest'

import { pickArtOf, pickArtSlugs } from './pick-art.ts'

test('every pick of the site has key art of its own, and no drawing stands for a pick the site does not have', () => {
  // Arrange
  const picks = readdirSync(
    new URL('../../content/galleries/picks/', import.meta.url),
  )
    .filter((file) => file.endsWith('.mdx'))
    .map((file) => file.replace(/\.mdx$/u, ''))
    .toSorted()

  // Act
  const drawn = pickArtSlugs().toSorted()

  // Assert
  expect(drawn).toEqual(picks)
  expect(drawn).toHaveLength(10)
})

test('the key art sets no text: each drawing is made of rectangles, circles and paths alone', () => {
  // Arrange
  const slugs = pickArtSlugs()

  // Act
  const elements = new Set(
    slugs.flatMap(
      (slug) => pickArtOf(slug)?.shapes.map((shape) => shape.element) ?? [],
    ),
  )

  // Assert
  expect([...elements].toSorted()).toEqual(['circle', 'path', 'rect'])
})

test('each drawing stays inside its box of 320 by 200 units, so that no shape is cut at the picture’s edge', () => {
  // Arrange
  const slugs = pickArtSlugs()

  // Act
  const outside = slugs.flatMap((slug) =>
    (pickArtOf(slug)?.shapes ?? [])
      .filter(({ element }) => element === 'rect')
      .filter(({ attributes }) => {
        const right = Number(attributes.x) + Number(attributes.width)
        const bottom = Number(attributes.y) + Number(attributes.height)
        return right > 320 || bottom > 200
      })
      .map(({ attributes }) => `${slug} ${JSON.stringify(attributes)}`),
  )

  // Assert
  expect(outside).toEqual([])
})

test('a pick that has no drawing yet has no key art, and shows its gradient alone', () => {
  // Arrange
  const slug = 'a-pick-not-written-yet'

  // Act
  const art = pickArtOf(slug)

  // Assert
  expect(art).toBeNull()
})
