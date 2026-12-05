import { expect, test } from 'vitest'

import { namesToCheck, pageHoldsName } from './japanese-name-check.ts'

test('finds a name in the title of a page, whatever the spaces and the width of the letters', () => {
  // Arrange
  const page =
    '<html><title>ナビゲーション バー  |  Jetpack Compose</title></html>'

  // Act
  const verdicts = [
    pageHoldsName(page, 'ナビゲーションバー'),
    pageHoldsName(page, 'ナビゲーション バー'),
    pageHoldsName('<p>ＡＢＣ</p>', 'abc'),
  ]

  // Assert
  expect(verdicts).toEqual([true, true, true])
})

test('reads the entities of a page as the letters they stand for', () => {
  // Arrange
  const page =
    '<h1>ドラッグ&amp;ドロップ</h1><p>&#12489;&#x30ed;&#12527;&#12540;</p>'

  // Act
  const verdicts = [
    pageHoldsName(page, 'ドラッグ&ドロップ'),
    pageHoldsName(page, 'ドラッグ＆ドロップ'),
    pageHoldsName(page, 'ドロワー'),
  ]

  // Assert
  expect(verdicts).toEqual([true, true, true])
})

test('does not find a name that only a tag of the page holds, nor a name the page does not hold', () => {
  // Arrange
  const page =
    '<a href="/ドロワー">パネル</a><script>var x = "スケルトン"</script>'

  // Act
  const verdicts = [
    pageHoldsName('<p class="ドロワー">パネル</p>', 'ドロワー'),
    pageHoldsName(page, 'トースト'),
  ]

  // Assert
  expect(verdicts).toEqual([false, false])
})

test('lists each name of each entry with its entry and its address, in order', () => {
  // Arrange
  const entries = [
    {
      id: 'drawer',
      namesJa: [
        { name: 'ドロワー', url: 'https://example.com/a' },
        { name: 'ナビゲーション ドロワー', url: 'https://example.com/b' },
      ],
    },
    { id: 'modal', namesJa: [] },
    {
      id: 'toast',
      namesJa: [{ name: 'トースト', url: 'https://example.com/c' }],
    },
  ]

  // Act
  const names = namesToCheck(entries)

  // Assert
  expect(names).toEqual([
    { entry: 'drawer', name: 'ドロワー', url: 'https://example.com/a' },
    {
      entry: 'drawer',
      name: 'ナビゲーション ドロワー',
      url: 'https://example.com/b',
    },
    { entry: 'toast', name: 'トースト', url: 'https://example.com/c' },
  ])
})
