import { expect, test } from 'vitest'

import { namesToCheck, verdictOf } from './japanese-name-check.ts'

test('passes a name that stands in the title of its page, whatever the spaces and the width of the letters', async () => {
  // Arrange
  const page = {
    html: '<html><head><title>ナビゲーション バー  |  Jetpack Compose</title></head><body><h1>Compose</h1></body></html>',
    served:
      'https://developer.android.com/develop/ui/compose/components/navigation-bar',
  }
  const url =
    'https://developer.android.com/develop/ui/compose/components/navigation-bar?hl=ja'

  // Act
  const verdicts = await Promise.all([
    verdictOf(
      { entry: 'navigation-bar', name: 'ナビゲーションバー', url },
      page,
    ),
    verdictOf(
      { entry: 'navigation-bar', name: 'ナビゲーション　バー', url },
      page,
    ),
  ])

  // Assert
  expect(verdicts).toEqual([
    { holds: true, place: 'title' },
    { holds: true, place: 'title' },
  ])
})

test('passes a name that stands in the first heading of the main part, or in the lead under it', async () => {
  // Arrange
  const page = {
    html: '<title>Components</title><header><h1>Site</h1></header><main><h1>ドロワー</h1><p>画面の端から引き出すパネルを、ここではサイドシートとも呼びます。</p><h2>使い方</h2><p>オーバーレイ</p></main>',
    served: 'https://example.com/drawer',
  }
  const url = 'https://example.com/drawer'

  // Act
  const verdicts = await Promise.all([
    verdictOf({ entry: 'drawer', name: 'ドロワー', url }, page),
    verdictOf({ entry: 'drawer', name: 'サイドシート', url }, page),
  ])

  // Assert
  expect(verdicts).toEqual([
    { holds: true, place: 'first heading' },
    { holds: true, place: 'lead' },
  ])
})

test('passes a name that stands in the section its fragment names, with the section own subsections, decoded from the address', async () => {
  // Arrange
  const page = {
    html: '<title>position</title><h1>position</h1><p>要素の配置方法を設定します。</p><h2 id="例">例</h2><h3 id="相対位置指定">相対位置指定</h3><p>relative</p><h3 id="固定位置指定">固定位置指定</h3><h4 id="結果">結果</h4><p>画面に固定された見出し</p><h3 id="粘着位置指定">粘着位置指定</h3>',
    served:
      'https://developer.mozilla.org/ja/docs/Web/CSS/Reference/Properties/position',
  }
  const url =
    'https://developer.mozilla.org/ja/docs/Web/CSS/position#%E5%9B%BA%E5%AE%9A%E4%BD%8D%E7%BD%AE%E6%8C%87%E5%AE%9A'

  // Act
  const verdicts = await Promise.all([
    verdictOf({ entry: 'fixed-positioning', name: '固定位置指定', url }, page),
    verdictOf(
      { entry: 'fixed-positioning', name: '固定された見出し', url },
      page,
    ),
  ])

  // Assert
  expect(verdicts).toEqual([
    { holds: true, place: 'section' },
    { holds: true, place: 'section' },
  ])
})

test('flags a name that stands only in a menu, a sidebar, a list or the foot between the first heading and the next, or only in a sidebar of a cited section', async () => {
  // Arrange
  const page = {
    html: '<title>部品一覧</title><main><h1>部品一覧</h1><nav><ul><li>トースト</li></ul></nav><aside><p>スケルトン</p></aside><p>ボタンとリンク。</p><ul><li>バッジ</li></ul><footer><p>ドロワー</p></footer><h2 id="通知">通知</h2><p>短い知らせ。</p><aside><p>スナックバー</p></aside><h2 id="次">次</h2></main>',
    served: 'https://example.com/components',
  }
  const url = 'https://example.com/components'

  // Act
  const verdicts = await Promise.all([
    ...['トースト', 'スケルトン', 'バッジ', 'ドロワー'].map(async (name) =>
      verdictOf({ entry: 'toast', name, url }, page),
    ),
    verdictOf(
      { entry: 'snackbar', name: 'スナックバー', url: `${url}#通知` },
      page,
    ),
  ])

  // Assert
  expect(verdicts).toEqual([
    { holds: false, fault: 'elsewhere' },
    { holds: false, fault: 'elsewhere' },
    { holds: false, fault: 'elsewhere' },
    { holds: false, fault: 'elsewhere' },
    { holds: false, fault: 'elsewhere' },
  ])
})

test('flags a name that stands only in a footnote below the lead, or only in the data of a script', async () => {
  // Arrange
  const page = {
    html: '<title>ボタン - Wikipedia</title><main><h1>ボタン</h1><p>押して操作する部品。</p><h2 id="脚注">脚注</h2><ol><li>トグルボタンとも。</li></ol></main><script>var data = { "title": "スイッチ" }</script>',
    served: 'https://ja.wikipedia.org/wiki/ボタン',
  }
  const url = 'https://ja.wikipedia.org/wiki/ボタン'

  // Act
  const verdicts = await Promise.all(
    ['トグルボタン', 'スイッチ'].map(async (name) =>
      verdictOf({ entry: 'button', name, url }, page),
    ),
  )

  // Assert
  expect(verdicts).toEqual([
    { holds: false, fault: 'elsewhere' },
    { holds: false, fault: 'elsewhere' },
  ])
})

test('flags a page served under the name that is a redirect to another page, whose notice is the only place of the name', async () => {
  // Arrange
  const page = {
    html: '<head><title>マウスポインタ - Wikipedia</title><link rel="canonical" href="https://ja.wikipedia.org/wiki/%E3%83%9E%E3%82%A6%E3%82%B9%E3%83%9D%E3%82%A4%E3%83%B3%E3%82%BF"></head><body><main><h1>マウスポインタ</h1><div id="contentSub"><span class="mw-redirectedfrom">（マウスポインターから転送）</span></div><p>マウスポインタは画面上の位置を示す記号。</p></main></body>',
    served: 'https://ja.wikipedia.org/wiki/マウスポインター',
  }

  // Act
  const verdict = await verdictOf(
    {
      entry: 'pointer',
      name: 'マウスポインター',
      url: 'https://ja.wikipedia.org/wiki/マウスポインター',
    },
    page,
  )

  // Assert
  expect(verdict).toEqual({ holds: false, fault: 'redirect' })
})

test('passes a page whose canonical address is the one that served it, in percent-encoding or after the server moved the cited address', async () => {
  // Arrange
  const page = {
    html: '<head><title>ツールチップ - Wikipedia</title><link rel="canonical" href="https://ja.wikipedia.org/wiki/%E3%83%84%E3%83%BC%E3%83%AB%E3%83%81%E3%83%83%E3%83%97"></head><body><h1>ツールチップ</h1></body>',
    served: 'https://ja.wikipedia.org/wiki/ツールチップ/',
  }

  // Act
  const verdicts = await Promise.all([
    verdictOf(
      {
        entry: 'tooltip',
        name: 'ツールチップ',
        url: 'https://ja.wikipedia.org/wiki/%E3%83%84%E3%83%BC%E3%83%AB%E3%83%81%E3%83%83%E3%83%97',
      },
      page,
    ),
    verdictOf(
      {
        entry: 'tooltip',
        name: 'ツールチップ',
        url: 'https://ja.wikipedia.org/wiki/Tooltip',
      },
      page,
    ),
  ])

  // Assert
  expect(verdicts).toEqual([
    { holds: true, place: 'title' },
    { holds: true, place: 'title' },
  ])
})

test('passes a translation whose canonical address is its original on another site', async () => {
  // Arrange
  const page = {
    html: '<head><title>Web Content Accessibility Guidelines (WCAG) 2.2 (日本語訳)</title><link rel="canonical" href="https://www.w3.org/TR/WCAG22/"></head><body><h1>WCAG 2.2</h1><section id="focus-visible"><h4>達成基準 2.4.7 フォーカスの可視化</h4><p>キーボード操作のインタフェースでは…</p></section></body>',
    served: 'https://waic.jp/translations/WCAG22/',
  }

  // Act
  const verdict = await verdictOf(
    {
      entry: 'focus-visible',
      name: 'フォーカスの可視化',
      url: 'https://waic.jp/translations/WCAG22/#focus-visible',
    },
    page,
  )

  // Assert
  expect(verdict).toEqual({ holds: true, place: 'section' })
})

test('flags a page that only lists the meanings of the name, even with the name as its title', async () => {
  // Arrange
  const page = {
    html: '<head><title>タブ - Wikipedia</title><meta property="mw:PageProp/disambiguation"></head><body><h1>タブ</h1><p>タブ</p><ul><li>タブ (GUI) - 画面の部品</li><li>タブ文字</li></ul></body>',
    served: 'https://ja.wikipedia.org/wiki/タブ',
  }

  // Act
  const verdict = await verdictOf(
    { entry: 'tabs', name: 'タブ', url: 'https://ja.wikipedia.org/wiki/タブ' },
    page,
  )

  // Assert
  expect(verdict).toEqual({ holds: false, fault: 'list of meanings' })
})

test('flags a fragment that names no element of the page, and a name that stands only outside the section its fragment names', async () => {
  // Arrange
  const page = {
    html: '<title>組版</title><h1>組版</h1><p>文字を並べて紙面を作る作業。</p><h2 id="歴史">歴史</h2><p>活字</p><h2 id="組版の用語">組版の用語</h2><dl><dt>字間</dt><dd>文字と文字の間</dd></dl>',
    served: 'https://ja.wikipedia.org/wiki/組版',
  }

  // Act
  const verdicts = await Promise.all([
    verdictOf(
      {
        entry: 'letter-spacing',
        name: '字間',
        url: 'https://ja.wikipedia.org/wiki/組版#用語',
      },
      page,
    ),
    verdictOf(
      {
        entry: 'letter-spacing',
        name: '字間',
        url: 'https://ja.wikipedia.org/wiki/組版#歴史',
      },
      page,
    ),
    verdictOf(
      {
        entry: 'letter-spacing',
        name: '字間',
        url: 'https://ja.wikipedia.org/wiki/組版#組版の用語',
      },
      page,
    ),
  ])

  // Assert
  expect(verdicts).toEqual([
    { holds: false, fault: 'missing fragment' },
    { holds: false, fault: 'elsewhere' },
    { holds: true, place: 'section' },
  ])
})

test('flags a fragment that names a menu item, the first heading or the part that holds the whole text, and passes one that names a part wrapping one section', async () => {
  // Arrange
  const page = {
    html: '<title>部品</title><nav><a id="メニュー" href="/toast">トースト</a></nav><main id="content"><h1 id="部品">部品</h1><p>画面の部品。</p><h2 id="一覧">一覧</h2><p>トーストとスナックバー。</p><section id="通知"><h2>通知</h2><p>スナックバーは短い知らせ。</p></section></main>',
    served: 'https://example.com/parts',
  }
  const url = 'https://example.com/parts'

  // Act
  const verdicts = await Promise.all([
    verdictOf(
      { entry: 'toast', name: 'トースト', url: `${url}#メニュー` },
      page,
    ),
    verdictOf(
      { entry: 'toast', name: 'トースト', url: `${url}#content` },
      page,
    ),
    verdictOf({ entry: 'toast', name: 'トースト', url: `${url}#部品` }, page),
    verdictOf(
      { entry: 'snackbar', name: 'スナックバー', url: `${url}#通知` },
      page,
    ),
  ])

  // Assert
  expect(verdicts).toEqual([
    { holds: false, fault: 'elsewhere' },
    { holds: false, fault: 'elsewhere' },
    { holds: false, fault: 'elsewhere' },
    { holds: true, place: 'section' },
  ])
})

test('flags a name that the page does not hold, and a page that never answered', async () => {
  // Arrange
  const url = 'https://example.com/toast'

  // Act
  const verdicts = await Promise.all([
    verdictOf(
      { entry: 'toast', name: 'トースト', url },
      {
        html: '<title>通知</title><h1>通知</h1><p>短い知らせ。</p>',
        served: url,
      },
    ),
    verdictOf(
      { entry: 'toast', name: 'トースト', url },
      { html: '', served: url },
    ),
  ])

  // Assert
  expect(verdicts).toEqual([
    { holds: false, fault: 'absent' },
    { holds: false, fault: 'absent' },
  ])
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
