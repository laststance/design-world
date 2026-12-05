import { expect, test } from 'vitest'

import { searchRoutes } from './blume-search.ts'

/** A page of a made-up index, as `blume-search.json` writes one. */
function pageOf(
  route: string,
  title: string,
  keywords: string[],
  content: string = `${title} is a made-up page.`,
) {
  return {
    route,
    title,
    description: `${title} is a made-up page.`,
    content,
    keywords,
  }
}

test('finds the page whose Japanese keyword shares pairs of characters with a Japanese question', async () => {
  // Arrange
  const documents = [
    pageOf('/things/clock', 'Clock', ['wall clock', '壁にかかっている時計']),
    pageOf('/things/kettle', 'Kettle', ['teapot', 'お湯を沸かす道具']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['湯を沸かしてくれる器具'])

  // Assert
  expect(routes).toEqual(['/things/kettle'])
})

test('finds the page whose Japanese keyword shares a Han character with a question that ends the word another way', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rose', 'Rose', ['bloom', '赤い花']),
    pageOf('/things/sky', 'Sky', ['blue', '青い空']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['赤く咲く'])

  // Assert
  expect(routes).toEqual(['/things/rose'])
})

test('finds the page whose Japanese keyword holds a word in Katakana', async () => {
  // Arrange
  const documents = [
    pageOf('/things/lamp', 'Lamp', ['bulb', 'ランプのあかり']),
    pageOf('/things/clock', 'Clock', ['wall clock', '壁にかかっている時計']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['ランプ'])

  // Assert
  expect(routes).toEqual(['/things/lamp'])
})

test('ranks an English page the same whether or not its keywords also hold Japanese phrases', async () => {
  // Arrange
  const withJapanese = pageOf('/things/lantern-a', 'Lantern A', [
    'lantern',
    '手に持って運ぶあかり',
    '暗い道を照らす小さな灯り',
    '持ち手のついた古い明かり',
  ])
  const withoutJapanese = pageOf('/things/lantern-b', 'Lantern B', ['lantern'])

  // Act
  const [routes] = await searchRoutes(
    [withJapanese, withoutJapanese],
    ['lantern'],
  )

  // Assert
  expect(routes).toEqual(['/things/lantern-a', '/things/lantern-b'])
})

test('matches nothing for a sentence made only of little words, which would otherwise match every page by their first letters', async () => {
  // Arrange
  const documents = [
    pageOf('/things/anchor', 'Anchor', ['mooring']),
    pageOf('/things/lantern', 'Lantern', ['glowing lamp']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['the a of an'])

  // Assert
  expect(routes).toEqual([])
})

test('ranks by the meaningful words of a sentence, whatever little words stand between them', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/archway',
      'Archway',
      ['stone arch'],
      'An archway is a curved opening that a path goes through. A visitor walks under the arch and into a courtyard at the end of the path.',
    ),
    pageOf(
      '/things/lantern',
      'Lantern',
      ['glowing lamp'],
      'A lantern is a lamp with a handle that you carry in the dark.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, [
    'a lamp that you carry in the dark',
  ])

  // Assert
  expect(routes?.[0]).toBe('/things/lantern')
})
