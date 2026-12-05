import { expect, test } from 'vitest'

import { searchRoutes } from './blume-search.ts'

/** A page of a made-up index, as `blume-search.json` writes one. */
function pageOf(route: string, title: string, keywords: string[]) {
  return {
    route,
    title,
    description: `${title} is a made-up page.`,
    content: `${title} is a made-up page.`,
    keywords,
  }
}

test('ranks the page that holds the typed word in its keywords above a page that does not', async () => {
  // Arrange
  const documents = [
    pageOf('/atlas/components/alert', 'Alert', ['notification']),
    pageOf('/atlas/components/badge', 'Badge', ['counter', 'bubble']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['counter'])

  // Assert
  expect(routes).toEqual(['/atlas/components/badge'])
})

test('gives an empty list for a search that matches nothing, and one list for each search in the order asked', async () => {
  // Arrange
  const documents = [pageOf('/atlas/components/badge', 'Badge', ['counter'])]

  // Act
  const answers = await searchRoutes(documents, ['zzzz', 'counter'])

  // Assert
  expect(answers).toEqual([[], ['/atlas/components/badge']])
})
