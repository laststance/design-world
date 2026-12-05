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

test('names no card for a page that asks for none, though the site has an address', () => {
  // Arrange
  const siteUrl = 'https://design-world.example'

  // Act
  const card = socialCardOf('/404', siteUrl, false)

  // Assert
  expect(card).toEqual({ canonical: null, ogImage: null, isGenerated: false })
})
