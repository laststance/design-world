import { expect, test } from 'vitest'

import { markedWords, searchRoutes, snippetOf } from './blume-search.ts'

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

// The ranking rules below are Blume's own, patched in scripts/patches/blume@2.2.7.patch: each test runs the search of the
// site's box on a small made-up index and fails when its rule is taken out

test('ranks a page by the whole of its keywords, so that a page whose last keyword is only a little word does not outrank a page with a shorter keyword list', async () => {
  // Arrange
  const endsInLittleWord = pageOf('/things/pot', 'Pot', [
    'cooking pot',
    'boil',
    'lid',
    'handle',
    'stove',
    'them',
  ])
  const shortList = pageOf('/things/kettle', 'Kettle', ['boil'])

  // Act
  const [routes] = await searchRoutes([endsInLittleWord, shortList], ['boil'])

  // Assert
  expect(routes).toEqual(['/things/kettle', '/things/pot'])
})

test('does not match a finished word of the question by the first letters of a longer word', async () => {
  // Arrange
  const documents = [
    pageOf('/things/leading', 'Leading', ['line height', 'spacing']),
    pageOf('/things/gradient', 'Gradient', ['linear gradient', 'blend']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['line spacing'])

  // Assert
  expect(routes).toEqual(['/things/leading'])
})

test('offers the page while its name is typed letter by letter, because the last word of a query still matches by its first letters', async () => {
  // Arrange
  const documents = [
    pageOf('/things/drawer', 'Drawer', ['side panel']),
    pageOf('/things/divider', 'Divider', ['thin line']),
    pageOf('/things/alert', 'Alert', ['message']),
  ]

  // Act
  const typed = await searchRoutes(documents, [
    'dra',
    'draw',
    'drawe',
    'drawer',
  ])

  // Assert
  expect(typed.map((routes) => routes[0])).toEqual([
    '/things/drawer',
    '/things/drawer',
    '/things/drawer',
    '/things/drawer',
  ])
})

test('matches a plural in the question to the singular on the page', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rope', 'Rope', ['knot', 'line']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['lines drawn'])

  // Assert
  expect(routes).toEqual(['/things/rope'])
})

test('matches a singular in the question to the plural on the page', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rope', 'Rope', ['knots', 'lines']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['knot drawn'])

  // Assert
  expect(routes).toEqual(['/things/rope'])
})

test('keeps a word that only looks like a plural, such as a status, whole, so that it does not match the word it would fold to', async () => {
  // Arrange
  const documents = [
    pageOf('/things/badge', 'Badge', ['status', 'dot']),
    pageOf('/things/rope', 'Rope', ['statu']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['status drawn'])

  // Assert
  expect(routes).toEqual(['/things/badge'])
})

test('puts the page that holds two of the three words of the question above a page that holds one of them in every field', async () => {
  // Arrange
  const holdsOneEverywhere = {
    route: '/things/zeppelin',
    title: 'Zeppelin',
    description: 'A zeppelin, the zeppelin.',
    content: 'A zeppelin is a zeppelin. Zeppelin zeppelin.',
    keywords: ['zeppelin', 'zeppelin ride'],
  }
  const holdsTwo = pageOf(
    '/things/lamp',
    'Lamp',
    ['light'],
    'A lamp hangs from a ceiling hook and lights the room below.',
  )

  // Act
  const [routes] = await searchRoutes(
    [holdsOneEverywhere, holdsTwo],
    ['zeppelin lamp hangs'],
  )

  // Assert
  expect(routes).toEqual(['/things/lamp', '/things/zeppelin'])
})

test('puts the page that holds the one rare word of the question above pages that hold only the words most pages hold', async () => {
  // Arrange
  const documents = [
    pageOf('/things/airship', 'Airship', ['zeppelin']),
    pageOf('/things/console', 'Console', ['screen', 'button', 'window']),
    pageOf('/things/dialog', 'Dialog', ['screen', 'button', 'window']),
    pageOf('/things/toolbar', 'Toolbar', ['screen', 'button', 'window']),
    pageOf('/things/palette', 'Palette', ['screen', 'button', 'window']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, [
    'zeppelin screen button window',
  ])

  // Assert
  expect(routes?.[0]).toBe('/things/airship')
})

test('does not put a page with a one-word keyword list above the page that holds the word in a long keyword list and in its description', async () => {
  // Arrange
  const longList = {
    ...pageOf('/things/kettle', 'Kettle', [
      'boil',
      'alpha',
      'bravo',
      'charlie',
      'delta',
      'echo',
      'foxtrot',
      'golf',
      'hotel',
      'india',
      'juliet',
      'kilo',
      'lima',
      'mike',
      'november',
    ]),
    description: 'A vessel made to boil water.',
  }
  const shortList = pageOf('/things/pot', 'Pot', ['boil'])

  // Act
  const [routes] = await searchRoutes([shortList, longList], ['boil'])

  // Assert
  expect(routes).toEqual(['/things/kettle', '/things/pot'])
})

test('ranks a page that asks for a lower rank (search.boost below 1) below a page that holds the same words', async () => {
  // Arrange
  const entry = pageOf('/things/lamp', 'Lamp', ['lantern'])
  const list = { ...pageOf('/things', 'Things', ['lantern']), boost: 0.5 }

  // Act
  const [routes] = await searchRoutes([list, entry], ['lantern'])

  // Assert
  expect(routes).toEqual(['/things/lamp', '/things'])
})

test('marks the words of a result that a long question matches, and none of its little words', () => {
  // Arrange
  const text = 'The dot on the icon shows a number in a corner.'

  // Act
  const marked = markedWords(text, 'little dot on an icon showing a number')

  // Assert
  expect(marked).toEqual(['dot', 'on', 'icon', 'number'])
})

test('marks nothing for a question made only of little words', () => {
  // Arrange
  const text = 'The cat sat in a box, as a cat does.'

  // Act
  const marked = markedWords(text, 'the a of an in as')

  // Assert
  expect(marked).toEqual([])
})

test('marks a finished word of the question whole and never as the letters that begin a longer word', () => {
  // Arrange
  const text = 'A dotted line and a dot.'

  // Act
  const marked = markedWords(text, 'dot line')

  // Assert
  expect(marked).toEqual(['line', 'dot'])
})

test('marks the whole word that the last word of the question, still being typed, begins', () => {
  // Arrange
  const text = 'A drawer slides over the page.'

  // Act
  const marked = markedWords(text, 'dra')

  // Assert
  expect(marked).toEqual(['drawer'])
})

test('marks a word of the result in the number that the question does not use', () => {
  // Arrange
  const text = 'One line and one grid, then three lines and three grids.'

  // Act
  const marked = markedWords(text, 'lines of grids')

  // Assert
  expect(marked).toEqual(['line', 'grid', 'lines', 'grids'])
})

test('marks a word whose accents the question leaves out', () => {
  // Arrange
  const text = 'Die Prüfung gilt für die Straße.'

  // Act
  const marked = markedWords(text, 'prufung strasse')

  // Assert
  expect(marked).toEqual(['Prüfung', 'Straße'])
})

test('marks a Japanese phrase of the question where the result writes it', () => {
  // Arrange
  const text = 'ボタンを押すとメニューが開く。'

  // Act
  const marked = markedWords(text, 'ボタン どこ')

  // Assert
  expect(marked).toEqual(['ボタン'])
})

test('shows a window of the result text that starts and ends at a whole word, so that no fragment of a word is shown or marked', () => {
  // Arrange
  const text =
    'Pagination is a set of controls that splits a long list into numbered pages and lets a person move through them one at a time.'

  // Act
  const snippet = snippetOf(text, 'numbered', 60)

  // Assert
  expect(snippet).toBe(
    '…a long list into numbered pages and lets a person move…',
  )
})

test('shows the head of the result text, cut at a whole word, when the query matches nowhere in it', () => {
  // Arrange
  const text =
    'Pagination is a set of controls that splits a long list into numbered pages'

  // Act
  const snippet = snippetOf(text, 'zzz', 30)

  // Assert
  expect(snippet).toBe('Pagination is a set of…')
})

test('shows a window of Japanese text as it is cut, since a Japanese phrase has no spaces to cut at', () => {
  // Arrange
  const text = 'ボタンを押すとメニューが開く。画面の端から出てくる'

  // Act
  const snippet = snippetOf(text, 'メニュー', 12)

  // Assert
  expect(snippet).toBe('…を押すとメニューが開く。…')
})

test('does not mark the letters of an entity that the result text turns into', () => {
  // Arrange
  const text = 'Fish & chips'

  // Act
  const marked = markedWords(text, 'amp')

  // Assert
  expect(marked).toEqual([])
})

test('finds the page that says picture for a question that says photo, since the two words stand for each other', async () => {
  // Arrange
  const documents = [
    pageOf('/things/frame', 'Frame', ['a picture hung on a wall']),
    pageOf('/things/clock', 'Clock', ['a dial hung on a wall']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['photo on a wall'])

  // Assert
  expect(routes?.[0]).toBe('/things/frame')
})

test('ranks the page that holds the very word of the question above the page that holds only a word standing for it', async () => {
  // Arrange
  const documents = [
    pageOf('/things/frame', 'Frame', ['a picture hung on a wall']),
    pageOf('/things/album', 'Album', ['a photo kept in a book']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['photo'])

  // Assert
  expect(routes).toEqual(['/things/album', '/things/frame'])
})

test('does not make two parts a reader tells apart one word: a badge is not found by tag', async () => {
  // Arrange
  const documents = [
    pageOf('/things/badge', 'Badge', ['small count on an icon']),
    pageOf('/things/tag', 'Tag', ['small label on a post']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['tag'])

  // Assert
  expect(routes).toEqual(['/things/tag'])
})

test('finds a page by the English text of its content for a question typed in Japanese', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/switch',
      'Switch',
      ['light'],
      'A control that turns one setting on or off.',
    ),
    pageOf(
      '/things/clock',
      'Clock',
      ['wall clock'],
      'A dial that tells the time.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['設定をオンかオフにする'])

  // Assert
  expect(routes?.[0]).toBe('/things/switch')
})

test('finds a page by the English word of a Japanese word of the question and the words that stand for it', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/frame',
      'Frame',
      ['hung on a wall'],
      'A picture in a wooden border.',
    ),
    pageOf(
      '/things/clock',
      'Clock',
      ['wall clock'],
      'A dial that tells the time.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['写真'])

  // Assert
  expect(routes?.[0]).toBe('/things/frame')
})

test('marks a word of the result that stands for a word of the question', () => {
  // Arrange
  const text = 'A big picture and a small one.'

  // Act
  const marked = markedWords(text, 'large photo')

  // Assert
  expect(marked).toEqual(['big', 'picture'])
})

test('marks the English word of the result that a Japanese word of the question stands for', () => {
  // Arrange
  const text = 'A button that opens a menu.'

  // Act
  const marked = markedWords(text, 'ボタン')

  // Assert
  expect(marked).toEqual(['button'])
})
