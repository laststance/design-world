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

test('finds a page by a Japanese question that shares only some of the pairs of characters of its keyword phrase', async () => {
  // Arrange
  const documents = [
    pageOf('/atlas/components/badge', 'Badge', [
      'count badge',
      'アイコンの角に付く数字',
    ]),
    pageOf('/atlas/components/drawer', 'Drawer', [
      'side panel',
      '画面の端からスライドして開くメニュー',
    ]),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['画面の端から開く'])

  // Assert
  expect(routes).toEqual(['/atlas/components/drawer'])
})

test('finds a page by a Japanese question that ends the key word another way than its keyword phrase does', async () => {
  // Arrange
  const documents = [
    pageOf('/atlas/components/tag', 'Tag', ['label', '小さな分類の札']),
    pageOf('/atlas/effects/border-radius', 'Rounded corners', [
      'pill',
      '角が丸い箱',
    ]),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['角を丸くする'])

  // Assert
  expect(routes).toEqual(['/atlas/effects/border-radius'])
})

test('ranks an English page the same whether or not its keywords also hold Japanese phrases', async () => {
  // Arrange
  const withJapanese = pageOf('/atlas/components/badge', 'Badge', [
    'counter',
    'アイコンの角に付く数字',
    '通知の数を知らせる小さな丸',
    'アプリの上にある赤い数',
  ])
  const withoutJapanese = pageOf('/atlas/components/tag', 'Tag', ['counter'])

  // Act
  const [routes] = await searchRoutes(
    [withJapanese, withoutJapanese],
    ['counter'],
  )

  // Assert
  expect(routes).toEqual(['/atlas/components/badge', '/atlas/components/tag'])
})

test('matches nothing for a sentence made only of little words, which would otherwise match every page by their first letters', async () => {
  // Arrange
  const documents = [
    pageOf('/atlas/components/alert', 'Alert', ['notification']),
    pageOf('/atlas/components/badge', 'Badge', ['red number', 'counter']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['the a of an'])

  // Assert
  expect(routes).toEqual([])
})

test('finds the page a sentence is about by its meaningful words, whatever little words stand between them', async () => {
  // Arrange
  const documents = [
    pageOf('/atlas/components/alert', 'Alert', ['notification']),
    pageOf('/atlas/components/badge', 'Badge', ['red number', 'counter']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, [
    'the red number on an app icon',
  ])

  // Assert
  expect(routes?.[0]).toBe('/atlas/components/badge')
})
