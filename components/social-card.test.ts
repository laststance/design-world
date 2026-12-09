import { expect, test } from 'vitest'

import { socialCardOf } from './social-card.ts'

test('names the card of the home page index.png, so that a link to the site keeps its preview', () => {
  // Arrange
  const siteUrl = 'https://design-world.example'

  // Act
  const card = socialCardOf('/', siteUrl, true)

  // Assert
  expect(card).toEqual({
    canonical: 'https://design-world.example/',
    ogImage: 'https://design-world.example/og/index.png',
    isGenerated: true,
  })
})

test('names the card of the Atlas index after its address', () => {
  // Arrange
  const siteUrl = 'https://design-world.example'

  // Act
  const card = socialCardOf('/atlas', siteUrl, true)

  // Assert
  expect(card).toEqual({
    canonical: 'https://design-world.example/atlas',
    ogImage: 'https://design-world.example/og/atlas.png',
    isGenerated: true,
  })
})

test('names no address and no card while no domain is chosen, as Blume writes none', () => {
  // Arrange
  const siteUrl = undefined

  // Act
  const card = socialCardOf('/atlas', siteUrl, true)

  // Assert
  expect(card).toEqual({ canonical: null, ogImage: null, isGenerated: false })
})

test('names the card of a page of pages/ that stands in for a content page, such as A to Z and a decision, after its address', () => {
  // Arrange
  const siteUrl = 'https://design-world.example'

  // Act
  const aToZ = socialCardOf('/atlas/a-z', siteUrl, true)
  const decision = socialCardOf(
    '/decisions/drawer-over-or-beside',
    siteUrl,
    true,
  )

  // Assert
  expect(aToZ).toEqual({
    canonical: 'https://design-world.example/atlas/a-z',
    ogImage: 'https://design-world.example/og/atlas/a-z.png',
    isGenerated: true,
  })
  expect(decision).toEqual({
    canonical: 'https://design-world.example/decisions/drawer-over-or-beside',
    ogImage:
      'https://design-world.example/og/decisions/drawer-over-or-beside.png',
    isGenerated: true,
  })
})

test('names no card and no address for a page kept out of search, though the site has an address', () => {
  // Arrange
  const siteUrl = 'https://design-world.example'

  // Act
  const card = socialCardOf('/404', siteUrl, false)

  // Assert
  expect(card).toEqual({ canonical: null, ogImage: null, isGenerated: false })
})
