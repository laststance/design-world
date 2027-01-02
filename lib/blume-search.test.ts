import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

import { expect, onTestFinished, test } from 'vitest'

import {
  listedOf,
  markedWords,
  previewOf,
  previewWindowOf,
  readBuiltSearch,
  searchRoutes,
  shownOf,
  snippetOf,
  suggestionsOf,
} from './blume-search.ts'
import {
  bagPiecesOf,
  embedMeaning,
  meaningDataOf,
  packMeaning,
  parseMeaning,
  quantiseVectors,
} from './search-meaning.ts'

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

test('finds pages by the first letters of a little word that is the whole of the query, which a reader types on the way to a longer word', async () => {
  // Arrange
  const documents = [
    pageOf('/things/animation', 'Animation', ['moving picture']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
    pageOf('/things/lantern', 'Lantern', ['glowing lamp']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['an'])

  // Assert
  expect(routes?.toSorted()).toEqual(['/things/anchor', '/things/animation'])
})

test('matches nothing for a little word that has a space after it, since the reader has finished the word', async () => {
  // Arrange
  const documents = [
    pageOf('/things/animation', 'Animation', ['moving picture']),
    pageOf('/things/lantern', 'Lantern', ['glowing lamp']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['an '])

  // Assert
  expect(routes).toEqual([])
})

test('finds the pages that begin with a little word typed whole, such as for, which a reader types on the way to form', async () => {
  // Arrange
  const documents = [
    pageOf('/things/form', 'Form', ['questionnaire']),
    pageOf('/things/lantern', 'Lantern', ['glowing lamp']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['for'])

  // Assert
  expect(routes).toEqual(['/things/form'])
})

test('finds the page that spells a word the British way for a question that spells it the American way', async () => {
  // Arrange
  const documents = [
    pageOf('/things/pencil', 'Pencil', ['grey']),
    pageOf('/things/rope', 'Rope', ['behaviour']),
    pageOf('/things/lantern', 'Lantern', ['glowing lamp']),
  ]

  // Act
  const [grayRoutes] = await searchRoutes(documents, ['gray'])
  const [behaviorRoutes] = await searchRoutes(documents, ['behavior'])

  // Assert
  expect({ grayRoutes, behaviorRoutes }).toEqual({
    grayRoutes: ['/things/pencil'],
    behaviorRoutes: ['/things/rope'],
  })
})

test('finds the page that spells a word the American way for a question that spells it the British way', async () => {
  // Arrange
  const documents = [
    pageOf('/things/pencil', 'Pencil', ['gray']),
    pageOf('/things/rope', 'Rope', ['behavior']),
    pageOf('/things/lantern', 'Lantern', ['glowing lamp']),
  ]

  // Act
  const [greyRoutes] = await searchRoutes(documents, ['grey'])
  const [behaviourRoutes] = await searchRoutes(documents, ['behaviour'])

  // Assert
  expect({ greyRoutes, behaviourRoutes }).toEqual({
    greyRoutes: ['/things/pencil'],
    behaviourRoutes: ['/things/rope'],
  })
})

test('marks a word of a result that the question spells the other way', () => {
  // Arrange
  const text = 'The grey colour of the centre.'

  // Act
  const marked = markedWords(text, 'gray color center')

  // Assert
  expect(marked).toEqual(['grey', 'colour', 'centre'])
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

// The ranking rules below are Blume's own, patched in scripts/patches/blume@2.3.2.patch: each test runs the search of the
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

test('finds the page that holds a verb ending in ed for a question that says it ending in ing', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rope', 'Rope', ['hovered', 'knot']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['hovering drawn'])

  // Assert
  expect(routes).toEqual(['/things/rope'])
})

test('finds the page that holds a verb ending in ing for a question that says it ending in ed', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rope', 'Rope', ['hovering', 'knot']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['hovered drawn'])

  // Assert
  expect(routes).toEqual(['/things/rope'])
})

test('finds the page that holds the bare verb for a question that doubles its last letter before ing, and the other way round', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rope', 'Rope', ['drag', 'knot']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]
  const reversed = [
    pageOf('/things/rope', 'Rope', ['dragging', 'knot']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]

  // Act
  const [forIng] = await searchRoutes(documents, ['dragging drawn'])
  const [forBare] = await searchRoutes(reversed, ['drag drawn'])

  // Assert
  expect(forIng).toEqual(['/things/rope'])
  expect(forBare).toEqual(['/things/rope'])
})

test('finds the page that holds a verb with its final e for a question that says it ending in ed', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rope', 'Rope', ['collapse', 'knot']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['collapsed drawn'])

  // Assert
  expect(routes).toEqual(['/things/rope'])
})

test('finds the page that holds a verb for a question that says the adjective made of it, such as scrollable and clickable', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rope', 'Rope', ['scroll', 'knot']),
    pageOf('/things/lamp', 'Lamp', ['click', 'bulb']),
    pageOf('/things/anchor', 'Anchor', ['mooring']),
  ]

  // Act
  const [scrollable, clickable] = await searchRoutes(documents, [
    'scrollable drawn',
    'clickable drawn',
  ])

  // Assert
  expect(scrollable).toEqual(['/things/rope'])
  expect(clickable).toEqual(['/things/lamp'])
})

test('keeps a short word whole, so that tapped meets tap and never tape', async () => {
  // Arrange
  const documents = [
    pageOf('/things/finger', 'Finger', ['tap', 'press']),
    pageOf('/things/ribbon', 'Ribbon', ['tape', 'sticky']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['tapped drawn'])

  // Assert
  expect(routes).toEqual(['/things/finger'])
})

test('keeps a word that only ends like a verb form, such as sacred, whole, so that it does not match the word it would fold to', async () => {
  // Arrange
  const documents = [
    pageOf('/things/temple', 'Temple', ['sacred', 'holy']),
    pageOf('/things/rope', 'Rope', ['sacr']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['sacred drawn'])

  // Assert
  expect(routes).toEqual(['/things/temple'])
})

test('puts the page that holds the very word of the question above a page that holds only another form of it', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rope', 'Rope', ['hovered']),
    pageOf('/things/lamp', 'Lamp', ['hovering']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['hovering drawn'])

  // Assert
  expect(routes).toEqual(['/things/lamp', '/things/rope'])
})

test('marks the word of a result that holds another form of the verb the question names', () => {
  // Arrange
  const text = 'The tip stays open while the pointer hovered over its control.'

  // Act
  const marked = markedWords(text, 'hovering tip')

  // Assert
  expect(marked).toEqual(['tip', 'hovered'])
})

test('puts the pages named dialog ahead of a page that only mentions dialogs, for the Japanese name of a dialog typed alone', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/elevation',
      'Elevation',
      ['shadow', 'dialog dialog dialog'],
      'Elevation lifts cards, menus and dialogs. A dialog sits above a dialog.',
    ),
    pageOf('/things/alert-dialog', 'Alert dialog', ['warning']),
    pageOf(
      '/things/modal',
      'Modal',
      ['blocking'],
      'A modal blocks the page.\nAlso called: Modal dialog, Dialog.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['ダイアログ'])

  // Assert
  expect(routes).toEqual([
    '/things/modal',
    '/things/alert-dialog',
    '/things/elevation',
  ])
})

test('puts the page that is also called the one word of the question ahead of a page that holds the word in its title', async () => {
  // Arrange
  const documents = [
    pageOf('/things/alert-dialog', 'Alert dialog', ['warning']),
    pageOf(
      '/things/modal',
      'Modal',
      ['blocking'],
      'A modal blocks the page.\nAlso called: Modal dialog, Dialog.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['dialog'])

  // Assert
  expect(routes).toEqual(['/things/modal', '/things/alert-dialog'])
})

test('lists, for a name written in Katakana and typed alone, the pages that write the name and not a page that holds only pairs of its letters', async () => {
  // Arrange
  const documents = [
    pageOf('/things/lamp', 'Lamp', ['light', 'ランプのあかり']),
    pageOf('/things/pager', 'Pager', [
      'beeper',
      'ランドセルを背負う',
      'インプットの欄',
    ]),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['ランプ'])

  // Assert
  expect(routes).toEqual(['/things/lamp'])
})

test('keeps the pairs of letters for a Katakana name that no page writes, as it does for a description', async () => {
  // Arrange
  const documents = [
    pageOf('/things/pager', 'Pager', [
      'beeper',
      'ランドセルを背負う',
      'インプットの欄',
    ]),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['ランプ'])

  // Assert
  expect(routes).toEqual(['/things/pager'])
})

test('shows the sentence about the thing under a result and not the line of its other names, though that line is where the word first stands', () => {
  // Arrange
  const document = {
    route: '/atlas/components/button',
    title: 'Button',
    description: 'A control that runs one action.',
    content:
      'A control that runs one action.\nAlso called: Push button, Command button.\nUsed for\nA button stands where a person commits to something.',
  }

  // Act
  const shown = shownOf(document, 'button')

  // Assert
  expect(shown.excerpt).toBe(
    'A <mark>button</mark> stands where a person commits to something.',
  )
})

test('shows the line of other names when it is the only line that holds the word', () => {
  // Arrange
  const document = {
    route: '/atlas/components/select',
    title: 'Select',
    description: 'A form control that opens a list of options.',
    content:
      'A form control that opens a list of options.\nAlso called: Dropdown, Select box.\nUsed for\nForms that need one answer.',
  }

  // Act
  const shown = shownOf(document, 'dropdown')

  // Assert
  expect(shown.excerpt).toBe('Also called: <mark>Dropdown</mark>, Select box.')
})

test('does not show a citation or a credit while a sentence about the thing holds the word', () => {
  // Arrange
  const document = {
    route: '/atlas/components/button',
    title: 'Button',
    description: '',
    content:
      'Read\nButton (The Component Gallery, Reference). Look for: the heading "Button" and the text under it.\nCheck\nThe button is at least 44 by 44 px.',
  }

  // Act
  const shown = shownOf(document, 'button')

  // Assert
  expect(shown.excerpt).toBe('The <mark>button</mark> is at least 44 by 44 px.')
})

test("shows the entry's own sentence under a result and not the line of what a design system calls it, though that line is where the word first stands (#843, pr836-wd-102)", () => {
  // Arrange
  const document = {
    route: '/atlas/components/button',
    title: 'Button',
    description: 'A control that runs one action.',
    content:
      'A control that runs one action.\nAlso called: Push button, Command button.\nIn design systems:\nApple Human Interface Guidelines: Buttons\nPrimer: Button\nUsed for\nA button stands where a person commits to something.',
  }

  // Act
  const shown = shownOf(document, 'button')

  // Assert
  expect(shown.excerpt).toBe(
    'A <mark>button</mark> stands where a person commits to something.',
  )
})

test("shows the line of a design system's name when it is the only line that holds the word, so that a row found by that name says why (#843)", () => {
  // Arrange
  const document = {
    route: '/atlas/components/toast',
    title: 'Toast',
    description: 'A short-lived message.',
    content:
      'A toast is a short-lived message laid over the page.\nAlso called: Snackbar.\nIn design systems:\nAtlassian Design System: Flag\nPrimer: no equivalent\nUsed for\nForms show a toast after an action finishes.',
  }

  // Act
  const shown = shownOf(document, 'flag')

  // Assert
  expect(shown.excerpt).toBe('Atlassian Design System: <mark>Flag</mark>')
})

test("puts the page a design system calls by the whole question first, ahead of the pages that only hold its word, many times or in their title's words (#842: Atlassian's Flag is a toast)", async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/trait',
      'Trait',
      ['flag'],
      'A trait is a flag on a control.\nUsed for\nA flag, a flag and a flag again.',
    ),
    pageOf(
      '/things/feature-switch',
      'Feature switch',
      ['flag'],
      'A feature switch turns a flag on.',
    ),
    pageOf(
      '/things/toast',
      'Toast',
      ['message'],
      'A toast is a short message.\nIn design systems:\nAtlassian Design System: Flag\nPrimer: no equivalent\nUsed for\nForms show a toast.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['Flag'])

  // Assert
  expect(routes?.[0]).toBe('/things/toast')
})

test("keeps a page whose own name is the question above the page a design system calls by it: the system's name comes below the page's title and its other names (#842)", async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/tag',
      'Tag',
      ['chip'],
      'A tag is a small word on a thing.\nIn design systems:\nPrimer: Label\nUsed for\nLists mark their rows with tags.',
    ),
    pageOf(
      '/things/caption',
      'Caption',
      ['words'],
      'A caption names a field.\nAlso called: Label.\nUsed for\nForms.',
    ),
    pageOf('/things/label', 'Label', ['words'], 'A label is a word.'),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['label'])

  // Assert
  expect(routes).toEqual(['/things/label', '/things/caption', '/things/tag'])
})

test('puts the page a design system calls by a name of several words first when that name is typed whole, a plural folded as the index folds it (#842)', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/drawer',
      'Drawer',
      ['panel'],
      'A drawer slides in.\nNot the same as:\nBottom sheet: rises from the bottom, where a drawer slides from a side and the sheets of a phone stay.',
    ),
    pageOf(
      '/things/bottom-sheet',
      'Half panel',
      ['rises'],
      'A half panel rises.\nIn design systems:\nMaterial Design: Bottom sheets\nUsed for\nPhones.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['bottom sheet'])

  // Assert
  expect(routes?.[0]).toBe('/things/bottom-sheet')
})

test('lists both pages first where two design systems give one name to two pages, ahead of a page that only holds the word (#842)', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/notice',
      'Notice',
      ['words'],
      'A notice says alerts, alerts and alerts.',
    ),
    pageOf(
      '/things/alert',
      'Inline note',
      ['words'],
      'An inline note stays.\nIn design systems:\nBootstrap: Alerts\nUsed for\nForms.',
    ),
    pageOf(
      '/things/alert-window',
      'Urgent window',
      ['words'],
      'An urgent window interrupts.\nIn design systems:\nApple Human Interface Guidelines: Alerts\nUsed for\nErrors.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['alerts'])

  // Assert
  expect(routes?.slice(0, 2).toSorted()).toEqual([
    '/things/alert',
    '/things/alert-window',
  ])
})

test("names no page by a system's line that says it has no equivalent (#842)", async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/rating',
      'Rating',
      ['stars'],
      'A rating is a row of stars.\nIn design systems:\nPrimer: no equivalent\nUsed for\nReviews.',
    ),
    pageOf(
      '/things/equivalence',
      'Equivalence',
      ['same'],
      'An equivalence says no equivalent exists, no equivalent at all.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['no equivalent'])

  // Assert
  expect(routes?.[0]).toBe('/things/equivalence')
})

test("shows a decision's row by its own words and never the address of its later layout, which only its copy for agents holds (#808, pr747-mi-101)", () => {
  // Arrange
  const document = {
    route: '/decisions/contents-beside-or-sections-folded',
    title: 'A long article: contents beside it, or its sections folded?',
    description: 'Contents beside a long article, or folded sections.',
    content:
      'Help list with one or several panels open\nChoose when: Each reader comes for one or two parts.\nAddress: https://design-world.example/atlas/components/accordion?variant=accordion--help-list\nData: https://design-world.example/variants/accordion--help-list.json\nLayout of this article: https://design-world.example/decisions/contents-beside-or-sections-folded/accordion--help-list\nUsed for\nAccordion: Help centres and product pages put many sections in a short space.',
  }

  // Act
  const shown = shownOf(document, 'accordion')

  // Assert
  expect(shown.excerpt).toBe(
    '<mark>Accordion</mark>: Help centres and product pages put many sections in a short space.',
  )
  expect(shown.content).not.toContain('/decisions/')
  expect(shown.content).not.toContain('Layout of this article')
})

test("shows a line of the variants' index without the address of the variant's data that ends it in the copy for agents (#808)", () => {
  // Arrange
  const document = {
    route: '/variants',
    title: 'Variants',
    description: 'Every variant of every entry, the newest first.',
    content:
      'Every variant of every entry, the newest first.\nJSON index: /variants.json\nAccordion · Help list with one or several panels open: Components, original, web, added 2026-12-06. Data: /variants/accordion--help-list.json',
  }

  // Act
  const shown = shownOf(document, 'accordion')

  // Assert
  expect(shown.excerpt).toBe(
    '<mark>Accordion</mark> · Help list with one or several panels open: Components, original, web, added 2026-12-06.',
  )
  expect(shown.content).toBe(
    'Every variant of every entry, the newest first.\nAccordion · Help list with one or several panels open: Components, original, web, added 2026-12-06.',
  )
})

test('keeps a line that a page shows, though it holds an address: a line that begins with the address, or says more after it', () => {
  // Arrange
  const document = {
    route: '/agents',
    title: 'For agents',
    description: 'Point a coding agent at this page.',
    content:
      "/llms.txt: Every page of the site with its one-line definition, section by section\nThe MCP server stands at /api/mcp on the site's address.",
  }

  // Act
  const shown = shownOf(document, 'mcp')

  // Assert
  expect(shown.content).toBe(document.content)
})

test('lists every page that a filter chip counts, the first twelve and the rest, for "All" and for a chosen section (#807, pr743-mi-102)', () => {
  // Arrange
  const pool = Array.from({ length: 48 }, (_, position) => ({
    ...pageOf(`/atlas/components/button-${position}`, `Button ${position}`, []),
    section: position < 33 ? 'Components' : 'Patterns',
  }))

  // Act
  const all = listedOf(pool, 'button')
  const components = listedOf(pool, 'button', 'Components')

  // Assert
  expect(all.counted).toEqual({ Components: 33, Patterns: 15 })
  expect(all.listed).toHaveLength(48)
  expect(components.listed).toHaveLength(33)
  expect(components.listed.at(-1)).toBe('/atlas/components/button-32')
})

/**
 * Makes the made-up meaning files of the tests below: "cat" and "feline" point along the first of two numbers, "dog"
 * along the second, "pet" between them, and each entry has the one text for its three vectors.
 *
 * @param entries - Each entry's route and the one text of its vectors.
 * @returns The parts of the files, before they are packed.
 */
function madeUpMeaningParts(
  entries: readonly { route: string; text: string }[],
) {
  const base = {
    bagPieces: [],
    bagScales: new Float32Array(0),
    bags: new Int8Array(0),
    dim: 2,
    pieces: [
      ['▁cat', -1],
      ['▁feline', -1],
      ['▁dog', -1],
      ['▁pet', -1],
    ] as const,
    routes: [],
    scales: new Float32Array([1 / 127, 1 / 127, 1 / 127, 1 / 127]),
    table: new Int8Array([127, 0, 120, 30, 0, 127, 90, 90]),
  }
  const data = meaningDataOf(base)
  const vectors = entries.flatMap(({ text }) =>
    [text, text, text].map((bag) => embedMeaning(data, bag)),
  )
  const { rows, scales } = quantiseVectors(vectors)
  return {
    ...base,
    bagPieces: entries.flatMap(({ text }) =>
      [text, text, text].map((bag) => bagPiecesOf(data.unigram, bag)),
    ),
    bagScales: scales,
    bags: rows,
    routes: entries.map(({ route }) => route),
  }
}

/**
 * Makes the meaning layer's files for a made-up site, read as the dialog reads them.
 *
 * @param entries - The entries, each with its route and the one word its three vectors are made of.
 * @returns The files, read as the dialog reads them.
 */
function madeUpMeaning(entries: readonly { route: string; text: string }[]) {
  return parseMeaning(packMeaning(madeUpMeaningParts(entries)))
}

test('puts the entry close in meaning ahead of an entry that the words rank first, when the words tell them apart by little', async () => {
  // Arrange
  const documents = [
    pageOf('/things/dog', 'Dog', ['pet', 'pet']),
    pageOf('/things/cat', 'Cat', ['pet']),
  ]
  const meaning = madeUpMeaning([
    { route: '/things/dog', text: 'dog' },
    { route: '/things/cat', text: 'cat' },
  ])

  // Act
  const [byWords] = await searchRoutes(documents, ['feline pet'])
  const [byMeaning] = await searchRoutes(documents, ['feline pet'], meaning)

  // Assert
  expect(byWords).toEqual(['/things/dog', '/things/cat'])
  expect(byMeaning).toEqual(['/things/cat', '/things/dog'])
})

test('lists no entry that no word of the question found, however close its vectors are to the question', async () => {
  // Arrange
  const documents = [
    pageOf('/things/pet-shop', 'Pet shop', ['pet']),
    pageOf('/things/tabby', 'Tabby', ['whiskers']),
    pageOf('/things/hound', 'Hound', ['bark']),
  ]
  const meaning = madeUpMeaning([
    { route: '/things/pet-shop', text: 'dog' },
    { route: '/things/tabby', text: 'cat' },
    { route: '/things/hound', text: 'dog' },
  ])

  // Act
  const [routes] = await searchRoutes(documents, ['feline pet'], meaning)

  // Assert
  expect(routes).toEqual(['/things/pet-shop'])
})

test('finds nothing for a sentence of little words even with the meaning layer, so that the site still says there is no match', async () => {
  // Arrange
  const documents = [pageOf('/things/dog', 'Dog', ['pet'])]
  const meaning = madeUpMeaning([{ route: '/things/dog', text: 'dog' }])

  // Act
  const [routes] = await searchRoutes(documents, ['the a of an'], meaning)

  // Assert
  expect(routes).toEqual([])
})

test('finds a page whose text has accents for a question typed without them, and a page of plain letters beside it, as the fold of ASCII text that is skipped must not hide an accent', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/test',
      'Test',
      ['proof'],
      'Die Prüfung gilt für die Straße.',
    ),
    pageOf(
      '/things/plain',
      'Plain',
      ['proof'],
      'The inspection holds for the street.',
    ),
  ]

  // Act
  const [accented] = await searchRoutes(documents, ['prufung strasse'])
  const [plain] = await searchRoutes(documents, ['inspection street'])

  // Assert
  expect(accented).toEqual(['/things/test'])
  expect(plain).toEqual(['/things/plain'])
})

test('indexes a word that stands many times in the text of the site the same each time, so that a page is found by it whichever page holds it first', async () => {
  // Arrange
  const documents = [
    pageOf('/things/first', 'First', ['hover'], 'A tip that hovers.'),
    pageOf('/things/second', 'Second', ['hovering'], 'A tip hovering again.'),
    pageOf('/things/third', 'Third', ['hovered'], 'Hover hover hover.'),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['hovered'])

  // Assert
  expect([...(routes ?? [])].sort()).toEqual([
    '/things/first',
    '/things/second',
    '/things/third',
  ])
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

test('puts the page that holds all four words of the question once above the page that holds two of them in its keywords and again in its text, because the share of the question a page holds counts squared', async () => {
  // Arrange
  const holdsTwoOften = {
    route: '/things/burner',
    title: 'Burner',
    description: 'Burner.',
    content:
      'A zeppelin has a wick. Zeppelin wick. Zeppelin wick. Zeppelin wick.',
    keywords: ['zeppelin', 'wick'],
  }
  const holdsAllFour = pageOf(
    '/things/lamp',
    'Lamp',
    ['lantern', 'zeppelin wick chimney glass'],
    'A lamp holds a zeppelin and a wick and a chimney of glass.',
  )
  const filler = [
    pageOf('/things/rope', 'Rope', ['cord']),
    pageOf('/things/mast', 'Mast', ['pole']),
    pageOf('/things/sail', 'Sail', ['canvas']),
    pageOf('/things/hull', 'Hull', ['keel']),
    pageOf('/things/deck', 'Deck', ['planks']),
  ]

  // Act
  const [routes] = await searchRoutes(
    [holdsTwoOften, holdsAllFour, ...filler],
    ['zeppelin wick chimney glass'],
  )

  // Assert
  expect(routes?.slice(0, 2)).toEqual(['/things/lamp', '/things/burner'])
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

test('marks the words of a result that a long question matches, and none of its little words or directions', () => {
  // Arrange
  const text = 'The dot on the icon sits by a number in a corner.'

  // Act
  const marked = markedWords(text, 'little dot on an icon showing a number')

  // Assert
  expect(marked).toEqual(['dot', 'icon', 'number'])
})

test('marks nothing for a question made only of little words', () => {
  // Arrange
  const text = 'The cat sat in a box, as a cat does.'

  // Act
  const marked = markedWords(text, 'the a of an in as')

  // Assert
  expect(marked).toEqual([])
})

test('marks the words that begin with a little word that is the whole of the question, and none of the little words themselves', () => {
  // Arrange
  const text = 'An anchor and an animation.'

  // Act
  const marked = markedWords(text, 'an')

  // Assert
  expect(marked).toEqual(['anchor', 'animation'])
})

test('marks a finished word of the question whole and never as the letters that begin a longer word', () => {
  // Arrange
  const text = 'A dotty line and a dot.'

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

test('shows a window of Japanese text as it is cut, since a Japanese phrase has no spaces to cut at, and puts no ellipsis after its full stop', () => {
  // Arrange
  const text = 'ボタンを押すとメニューが開く。画面の端から出てくる'

  // Act
  const snippet = snippetOf(text, 'メニュー', 12)

  // Assert
  expect(snippet).toBe('…を押すとメニューが開く。')
})

test('ends a window before a hyphenated word that the cut would split, so that the preview never ends in "signed-…"', () => {
  // Arrange
  const text =
    'The account menu gathers what a signed-in person needs in one place, and it opens from the avatar at the top.'

  // Act
  const snippet = snippetOf(text, 'gathers', 33)

  // Assert
  expect(snippet).toBe('…menu gathers what a…')
})

test('ends a window before an apostrophe word that the cut would split, so that no "person\'" or "person\'s" fragment shows', () => {
  // Arrange
  const text =
    "The panel keeps a person's place: it never moves the page when it opens."

  // Act
  const snippet = snippetOf(text, 'panel', 24)

  // Assert
  expect(snippet).toBe('The panel keeps a…')
})

test('puts no ellipsis after a window that ends on a full stop, since the sentence is whole there', () => {
  // Arrange
  const text =
    'A list of orders opens a panel. The person reads one row in context. A quick look beats a decision that must be answered first.'

  // Act
  const snippet = snippetOf(text, 'person', 48)

  // Assert
  expect(snippet).toBe('…a panel. The person reads one row in context.')
})

test('puts no ellipsis in front of a window that opens on a line of its own, and none after the full stop that ends the sentence before it', () => {
  // Arrange
  const lines = 'Used for\nA list of orders opens a panel from the screen edge.'
  const sentences =
    'A list of orders opens a panel. The person reads one row in context. A quick look beats a decision.'

  // Act
  const afterALine = snippetOf(lines, 'orders', 40)
  const afterAStop = snippetOf(sentences, 'person', 30)

  // Assert
  expect(afterALine).toBe('A list of orders opens a panel from…')
  expect(afterAStop).toBe('The person reads one row…')
})

test('opens the preview on the first word of the definition when the match stands in a later line, never on the tail of the definition ("…shows.")', () => {
  // Arrange
  const definition =
    'A split view shows two or more panes side by side, a list in the first and the item that is chosen in it in the second, and it keeps both in the layout so that nothing the reader has chosen is hidden while the next thing shows.'
  const text = `${definition}\nAlso called: Split pane, Two pane layout.\nNot the same as:\nDrawer: slides over the content and leaves.\nUsed for\nMail apps and file browsers.`

  // Act
  const preview = snippetOf(text, 'drawer', 600, true)
  const excerpt = snippetOf(text, 'drawer', 600)

  // Assert
  expect(preview.startsWith('A split view shows two or more panes')).toBe(true)
  expect(preview.split('\n')).toHaveLength(6)
  // The row's excerpt is one part of the entry and opens as it did
  expect(excerpt.startsWith('…')).toBe(true)
})

test("shows an entry's Used for whole in the preview, where the window of 600 characters cut it after a few words above an empty half of the pane (#808, pr743-mi-103, pr743-vl-105)", () => {
  // Arrange
  const definition =
    'An accordion is a set of sections on one page, each opened and closed by its own heading button, so that a long page stays short until the reader picks the part they need.'
  const usedFor =
    'Help centres, product pages with specifications, filter panels and settings screens use accordions to put many sections in a short space. A reader scans the headings and opens only the part they came for.'
  const text = `${definition}\nAlso called: Accordion Pattern, Sections With Show/Hide Functionality, Expansion panel, Collapsible list.\nNot the same as\nDisclosure: one control that opens one block, where an accordion is a set of them in one stack, and may close one when another opens\nTabs: labels in a row that swap one panel in one place, where an accordion lets every section keep its own place in the page\nUsed for\n${usedFor}\nVariants\nHelp list with one or several panels open`

  // Act
  const before = snippetOf(text, 'accordion', 600, true)
  const preview = previewWindowOf(text, 'accordion')

  // Assert
  expect(before).not.toContain(usedFor)
  expect(preview).toBe(text)
})

test("cuts the preview's window at a whole word with an ellipsis only past what the pane can show, 3,000 characters, so that the pane's fading foot is where a long page is cut (#808)", () => {
  // Arrange
  const text = `An accordion holds sections.\n${'each section opens under its heading and closes again and '.repeat(100)}`

  // Act
  const preview = previewWindowOf(text, 'accordion')

  // Assert
  expect(preview.length).toBeGreaterThan(2900)
  expect(preview.length).toBeLessThanOrEqual(3001)
  expect(preview.endsWith('…')).toBe(true)
  expect(preview.at(-2)).toMatch(/[a-z]/u)
  expect(text).toContain(preview.slice(0, -1))
})

test('opens the preview on the definition and goes on at the label of the part that holds the match, leaving out the lines between, never in the middle of a list with its label cut off (#843, pr824-wd-101: Close button under "drawer")', () => {
  // Arrange
  const definition =
    'A close button is a small X that sits at a corner of a dialog, panel or banner and dismisses that surface, doing nothing else.'
  const usedFor =
    'Dialogs, drawers, banners and toasts carry a close button in the corner furthest from their content.'
  const text = `${definition}\nAlso called: Dismiss button, X button, Close icon.\nIn design systems:\nBootstrap: Close button\nNot the same as:\nModal: the dialog that the button closes; the close button is only one control in its corner\nChip: a pill that holds a value, whose X removes that value and is named after it; a close button puts a whole surface away\nToast: the short message that disappears by itself; its close button lets the reader dismiss it sooner\nUsed for\n${usedFor}\nVariants\nIn a dialog, a toast and a chip`

  // Act
  const preview = previewWindowOf(text, 'drawer')

  // Assert
  expect(preview).toBe(
    `${definition}\nUsed for\n${usedFor}\nVariants\nIn a dialog, a toast and a chip`,
  )
})

test('keeps the lines between the definition and the part that holds the match when they are few, so that the preview reads on from the definition as the page does (#843: Bottom sheet under "drawer")', () => {
  // Arrange
  const text =
    'A bottom sheet is a surface that rises over the screen from its bottom edge.\nAlso called: Half sheet, Modal sheet.\nIn design systems:\nAstryx: Bottom Sheet\nMaterial Design: Bottom sheets\nNot the same as:\nAction sheet: a list of choices about an action just taken, with a Cancel row\nDrawer: slides in from a side edge; a bottom sheet comes up from the bottom\nUsed for\nPhone and tablet apps bring up a bottom sheet.'

  // Act
  const preview = previewWindowOf(text, 'drawer')

  // Assert
  expect(preview).toBe(text)
})

test('goes on from the label straight to the line of the match when many lines of its part stand between them, so that a long list keeps its label above the match (#843)', () => {
  // Arrange
  const sources = Array.from(
    { length: 6 },
    (_, index) =>
      `Source number ${String(index + 1)} (A publisher, Reference). Look for: the heading and the text under it.`,
  ).join('\n')
  const text = `A thing is a made-up part.\nUsed for\nForms use the thing.\nRead\n${sources}\nThe drawer page (Another publisher, Glossary). Look for: the drawer and its edge.\nCheck\nIt works.`

  // Act
  const preview = previewWindowOf(text, 'drawer')

  // Assert
  expect(preview).toBe(
    'A thing is a made-up part.\nUsed for\nForms use the thing.\nRead\nThe drawer page (Another publisher, Glossary). Look for: the drawer and its edge.\nCheck\nIt works.',
  )
})

test('keeps the match in view when the line that holds the window is too long to open on: the window opens inside the line, with an ellipsis', () => {
  // Arrange
  const longLine = `${'Words that say nothing about it '.repeat(30)}and then a drawer opens.`
  const text = `A short definition.\n${longLine}`

  // Act
  const preview = snippetOf(text, 'drawer', 600, true)

  // Assert
  expect(preview.startsWith('…')).toBe(true)
  expect(preview).toContain('drawer')
})

test('sets a label of the preview apart from its text with no colon: a label that stands alone heads its part, and a label before its text is white and the text grey', () => {
  // Arrange
  const text =
    'A drawer is a panel.\nAlso called: side panel, slide-over.\nNot the same as:\nModal: always blocks the page\nUsed for\nA list of orders.'

  // Act
  const html = previewOf(text, 'orders')

  // Assert
  expect(html).toBe(
    '<div data-preview-line>A drawer is a panel.</div>' +
      '<div data-preview-line="labelled"><span data-preview-label>Also called</span> side panel, slide-over.</div>' +
      '<div data-preview-line="heading"><span data-preview-label>Not the same as</span></div>' +
      '<div data-preview-line="labelled"><span data-preview-label>Modal</span> always blocks the page</div>' +
      '<div data-preview-line="heading"><span data-preview-label>Used for</span></div>' +
      '<div data-preview-line>A list of <mark>orders</mark>.</div>',
  )
})

test('takes a line that a window cut, or a long sentence, for text and never for a label', () => {
  // Arrange
  const text =
    '…gathers what a signed-in person\nThe account menu gathers what a signed-in person needs in one place of the page\nA list of orders…'

  // Act
  const html = previewOf(text, 'zzz')

  // Assert
  expect(html).toBe(
    '<div data-preview-line>…gathers what a signed-in person</div>' +
      '<div data-preview-line>The account menu gathers what a signed-in person needs in one place of the page</div>' +
      '<div data-preview-line>A list of orders…</div>',
  )
})

test('escapes the markup of a line of the preview, so that a page text can never write a tag into the dialog', () => {
  // Arrange
  const text = 'Tip: <img src=x onerror=alert(1)>'

  // Act
  const html = previewOf(text, 'zzz')

  // Assert
  expect(html).toBe(
    '<div data-preview-line="labelled"><span data-preview-label>Tip</span> &lt;img src=x onerror=alert(1)&gt;</div>',
  )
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

test('finds a page by the English words of a Japanese word people say instead of the technical name, such as 回る and ぐいっと', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/turntable',
      'Turntable',
      ['record player'],
      'A turntable rotates a record under a needle.',
    ),
    pageOf(
      '/things/lantern',
      'Lantern',
      ['glowing lamp'],
      'A lantern is a lamp with a handle that you carry in the dark.',
    ),
  ]

  // Act
  const [rotating] = await searchRoutes(documents, ['回るもの'])
  const [dragging] = await searchRoutes(
    [
      ...documents,
      pageOf('/things/rope', 'Rope', ['cord'], 'You drag a rope to pull it.'),
    ],
    ['ぐいっとするもの'],
  )

  // Assert
  expect({ rotating: rotating?.[0], dragging: dragging?.[0] }).toEqual({
    rotating: '/things/turntable',
    dragging: '/things/rope',
  })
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

test('marks only the words of the question, not the words that stand for them', () => {
  // Arrange
  const text = 'A big picture and a large photo.'

  // Act
  const marked = markedWords(text, 'large photo')

  // Assert
  expect(marked).toEqual(['large', 'photo'])
})

test('puts the page whose title is the whole question first, even when it is a list page that ranks at half the relevance', async () => {
  // Arrange
  const list = {
    ...pageOf('/things', 'Things', ['collection']),
    boost: 0.5,
  }
  const documents = [
    pageOf(
      '/things/thing-box',
      'Thing box',
      ['things', 'thing', 'things in a box'],
      'A thing box holds things. Things go in, things come out.',
    ),
    list,
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['things'])

  // Assert
  expect(routes).toEqual(['/things', '/things/thing-box'])
})

test('puts the page whose title is the whole question first when the question spells it the other way', async () => {
  // Arrange
  const list = { ...pageOf('/colour', 'Colour', ['hues']), boost: 0.5 }
  const documents = [
    pageOf(
      '/colour/colour-wheel',
      'Colour wheel',
      ['colour', 'colour', 'colour'],
      'A colour wheel orders every colour by hue.',
    ),
    list,
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['color'])

  // Assert
  expect(routes).toEqual(['/colour', '/colour/colour-wheel'])
})

test('marks the English words that a question typed in Japanese is asked as, so that a result found through them shows its reason', () => {
  // Arrange
  const text = 'A small blue dot with a number sits on the corner of an icon.'

  // Act
  const marked = markedWords(text, 'アイコンの右上についている赤い丸と数字')

  // Assert
  expect(marked).toEqual(['number', 'corner', 'icon'])
})

test('marks nothing in an English text for a Japanese question that shares no word of its vocabulary with it', () => {
  // Arrange
  const text = 'A panel anchored to an edge of the screen.'

  // Act
  const marked = markedWords(text, 'ぐるぐる回る待ち時間のマーク')

  // Assert
  expect(marked).toEqual([])
})

test('never marks a direction, a joining word or the number one, which the index reads but no reader takes for the reason of a result', () => {
  // Arrange
  const text =
    'A status dot shows a number on an icon, and up to one count, off to the side, over something.'

  // Act
  const marked = markedWords(
    text,
    'the little red dot with a number on an icon',
  )

  // Assert
  expect(marked).toEqual(['dot', 'number', 'icon'])
})

test('leaves out of the row and of the preview the two lines of an entry copy that are for a coding agent, its addresses, and keeps the credit under them', () => {
  // Arrange
  const document = {
    route: '/atlas/components/drawer',
    title: 'Drawer',
    description: '',
    content:
      'A drawer is a panel.\nVariants\nOverlay\nAddress: https://example.test/atlas/components/drawer?variant=drawer--overlay\nData: /variants/drawer--overlay.json\nCredit: Made for this site, November 2026',
  }

  // Act
  const shown = shownOf(document, 'overlay')

  // Assert
  expect(shown.content).toBe(
    'A drawer is a panel.\nVariants\nOverlay\nCredit: Made for this site, November 2026',
  )
  expect(shown.excerpt).toBe(
    '<mark>Overlay</mark> Credit: Made for this site, November 2026',
  )
})

test('keeps the excerpt of a row inside the one part of the entry that holds the match, so that it never runs the end of a part into the start of the next', () => {
  // Arrange
  const document = {
    route: '/atlas/components/modal',
    title: 'Modal',
    description: '',
    content:
      'A modal blocks the page until it is answered.\nA close button lets the reader dismiss it sooner\nUsed for\nDialogs, drawers, banners and toasts carry a close button in the corner.',
  }

  // Act
  const shown = shownOf(document, 'dismiss')

  // Assert
  expect(shown.excerpt).toBe(
    'A close button lets the reader <mark>dismiss</mark> it sooner',
  )
})

test('puts the ellipsis of a row’s excerpt only where its part goes on, and none where the window reaches the start or the end of the part', () => {
  // Arrange
  const document = {
    route: '/atlas/components/drawer',
    title: 'Drawer',
    description: '',
    content:
      'A drawer is a panel.\nUsed for\nA list of orders, a set of filters or the menu of a small screen opens a panel from the screen edge, and the page stays in sight behind it. The person reads or edits one row in context, without losing their place in the list. A drawer fits a quick look better than a decision that must be answered first.',
  }

  // Act
  const inTheMiddle = shownOf(document, 'context')
  const atTheStart = shownOf(document, 'panel')

  // Assert
  expect(inTheMiddle.excerpt).toBe(
    '…behind it. The person reads or edits one row in <mark>context</mark>, without losing their place in the list. A drawer fits a quick look better than a decision that…',
  )
  expect(atTheStart.excerpt).toBe('A drawer is a <mark>panel</mark>.')
})

test('goes on from a label that stands alone into the line under it, so that a row never shows a bare label, and keeps the two lines after it apart', () => {
  // Arrange
  const document = {
    route: '/atlas/components/drawer',
    title: 'Drawer',
    description: '',
    content:
      'A drawer is a panel.\nUsed for\nA list of orders opens a panel from the screen edge.\nVariants\nOverlay',
  }

  // Act
  const shown = shownOf(document, 'used')

  // Assert
  expect(shown.excerpt).toBe(
    '<mark>Used</mark> for A list of orders opens a panel from the screen edge.',
  )
})

test('shows a label that stands alone and ends the page as it is, since no line stands under it', () => {
  // Arrange
  const document = {
    route: '/atlas/components/drawer',
    title: 'Drawer',
    description: '',
    content: 'A drawer is a panel.\nUsed for',
  }

  // Act
  const shown = shownOf(document, 'used')

  // Assert
  expect(shown.excerpt).toBe('<mark>Used</mark> for')
})

test('shows the head of the first part, cut between words, for a query that matches nowhere in a page with no description', () => {
  // Arrange
  const document = {
    route: '/atlas/components/drawer',
    title: 'Drawer',
    description: '',
    content:
      'A drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view, and it can be pushed aside again.\nAlso called: side panel.',
  }

  // Act
  const shown = shownOf(document, 'zzzz')

  // Assert
  expect(shown.excerpt).toBe(
    'A drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view, and it…',
  )
})

test('marks the word that a typed word of a direction begins, though it never marks the direction itself', () => {
  // Arrange
  const text =
    'An overlay opens over the page, and a toast goes up after a while.'

  // Act
  const typingOver = markedWords(text, 'over')
  const typingToa = markedWords(text, 'to toa')

  // Assert
  expect(typingOver).toEqual(['overlay'])
  expect(typingToa).toEqual(['toast'])
})

test('ends a window before a token that a dot or a colon joins, so that "4.5:1" and "llms-full.txt" never show in halves', () => {
  // Arrange
  const text =
    'Body text keeps a contrast of 4.5:1 or more against its ground, and the file llms-full.txt holds the whole site.'

  // Act
  const insideRatio = snippetOf(text, 'contrast', 24)
  const insideFileName = snippetOf(text, 'file', 21)

  // Assert
  expect(insideRatio).toBe('…keeps a contrast of…')
  expect(insideFileName).toBe('…the file…')
})

test('puts the page whose Japanese keyword is the whole question first, ahead of a page that repeats the name inside its own phrases', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rail', 'Rail', [
      'narrow strip',
      'ケトルより細い、ケトルの代わりの縦の帯',
      'ケトルを出さずに切り替えられる列',
      'ケトルの中身をいつも見せておく帯',
    ]),
    pageOf('/things/kettle', 'Pot with a spout', [
      'ケトル',
      '注ぎ口のついた、湯を沸かす入れ物',
      '火にかけて使う金属の道具',
      '朝のお茶のために使う台所の道具',
      '取っ手を持って傾けて注ぐもの',
    ]),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['ケトル'])

  // Assert
  expect(routes).toEqual(['/things/kettle', '/things/rail'])
})

test('reads a Japanese name the same with a middle dot, a space or nothing between its words', async () => {
  // Arrange
  const documents = [
    pageOf('/things/rail', 'Rail', [
      'narrow strip',
      'ドラッグ・アンド・ドロップより細い、ドラッグ・アンド・ドロップの代わりの帯',
      'ドラッグ・アンド・ドロップを出さずに切り替えられる列',
    ]),
    pageOf('/things/moving', 'Moving things', [
      'ドラッグ・アンド・ドロップ',
      '持ち上げて別の場所へ運ぶ操作',
      'つかんで離して置き直す動き',
      '指やマウスで物の場所を変える',
    ]),
  ]

  // Act
  const answers = await searchRoutes(documents, [
    'ドラッグ・アンド・ドロップ',
    'ドラッグ アンド ドロップ',
    'ドラッグアンドドロップ',
  ])

  // Assert
  expect(answers.map((routes) => routes[0])).toEqual([
    '/things/moving',
    '/things/moving',
    '/things/moving',
  ])
})

test('names no page for a question that is only part of one long Japanese phrase, which only a name can equal', async () => {
  // Arrange
  const documents = [
    pageOf('/things/lid', 'Lid', [
      'cover',
      'ケトルのふたが外れないとき',
      'ケトルのふたをしっかり閉める',
    ]),
    pageOf('/things/kettle', 'Pot with a spout', [
      'ケトル',
      '注ぎ口のついた、湯を沸かす入れ物',
    ]),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['ケトルのふた'])

  // Assert
  expect(routes?.[0]).toBe('/things/lid')
})

test('does not name a page for an English question that equals one of its English keywords, since only a Japanese keyword can be a name', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/pump',
      'Pump',
      ['pump', 'kettle', 'kettle'],
      'A pump moves water. It can fill a kettle.',
    ),
    pageOf(
      '/things/kettle',
      'Kettle pot',
      ['teapot'],
      'A kettle pot boils water. The kettle sits on a stove. The kettle whistles.',
    ),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['kettle'])

  // Assert
  expect(routes?.[0]).toBe('/things/kettle')
})

test('counts a word that only the text of a page holds for half, so that a page which lifts itself with a boost and only mentions the words does not outrank the page that names them', async () => {
  // Arrange
  const mentionsThem = {
    ...pageOf(
      '/things/log',
      'Log of the day',
      ['diary'],
      'A log lists what happened. A shelf, a rack and a hook are named in it.',
    ),
    boost: 10,
  }
  const namesThem = pageOf(
    '/things/rack',
    'Rack',
    ['shelf', 'rack', 'hook'],
    'A rack holds coats by the door.',
  )
  const filler = [
    pageOf('/things/rope', 'Rope', ['cord']),
    pageOf('/things/mast', 'Mast', ['pole']),
    pageOf('/things/sail', 'Sail', ['canvas']),
  ]

  // Act
  const [routes] = await searchRoutes(
    [mentionsThem, namesThem, ...filler],
    ['shelf rack hook'],
  )

  // Assert
  expect(routes).toEqual(['/things/rack', '/things/log'])
})

test('still finds a page by a word that only its text holds, when no other page holds more of the question', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/log',
      'Log of the day',
      ['diary'],
      'A log of the day lists what happened. A lantern hangs by the door.',
    ),
    pageOf('/things/rack', 'Rack', ['shelf', 'hook']),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['lantern'])

  // Assert
  expect(routes).toEqual(['/things/log'])
})

test('asks a Japanese name written as a compound of loan words in English as well, so that a question that holds the whole name finds the page about the thing', async () => {
  // Arrange
  const documents = [
    pageOf(
      '/things/sheet',
      'Action sheet',
      ['bottom menu'],
      'An action sheet lists choices.',
    ),
    pageOf('/things/clock', 'Clock', ['wall clock'], 'A clock shows the time.'),
  ]

  // Act
  const [routes] = await searchRoutes(documents, ['アクションシートが出る'])

  // Assert
  expect(routes?.[0]).toBe('/things/sheet')
})

/**
 * Makes an empty folder for one test and removes it when the test ends, passed or failed, so that a run leaves nothing
 * in the machine's temporary folder. The tests of {@link readBuiltSearch} call it, most through {@link builtSiteOf}.
 *
 * @returns The folder.
 */
function folderOfTheTest(): string {
  const folder = mkdtempSync(join(tmpdir(), 'built-search-'))
  onTestFinished(() => {
    rmSync(folder, { force: true, recursive: true })
  })
  return folder
}

/**
 * Writes the files a build leaves for the search into a new folder: the index and, when given, the meaning layer's two
 * files.
 *
 * @param documents - The pages of the index.
 * @param meaningEntries - The entries of the meaning layer's file; none leaves the file out.
 * @returns The project's folder, with its `dist/`.
 */
function builtSiteOf(
  documents: readonly ReturnType<typeof pageOf>[],
  meaningEntries?: readonly { route: string; text: string }[],
): string {
  const root = folderOfTheTest()
  mkdirSync(join(root, 'dist'))
  writeFileSync(
    join(root, 'dist', 'blume-search.json'),
    JSON.stringify(documents),
  )
  // A build that wrote the layer's files leaves them beside the index, gzipped (the made-up table stands for both)
  if (meaningEntries !== undefined) {
    // The layer's file and the Japanese table's, each the same made-up table
    for (const name of ['search-meaning.bin.gz', 'search-meaning-ja.bin.gz']) {
      writeFileSync(
        join(root, 'dist', name),
        gzipSync(packMeaning(madeUpMeaningParts(meaningEntries))),
      )
    }
  }
  return root
}

test('reads the index and the meaning layer of a build and ranks with both as the dialog does once the layer has arrived, the one path that the proof and the development set share', async () => {
  // Arrange
  const root = builtSiteOf(
    [
      pageOf('/things/dog', 'Dog', ['pet', 'pet']),
      pageOf('/things/cat', 'Cat', ['pet']),
    ],
    [
      { route: '/things/dog', text: 'dog' },
      { route: '/things/cat', text: 'cat' },
    ],
  )

  // Act
  const built = readBuiltSearch(root)
  const [routes] = await searchRoutes(
    built.documents,
    ['feline pet'],
    built.meaning,
  )

  // Assert
  expect(built.ranking).toBe('words and meaning')
  expect(routes).toEqual(['/things/cat', '/things/dog'])
})

test('reads the index alone for the words, as the dialog ranks until the layer has arrived, and needs no file beside it', async () => {
  // Arrange
  const root = builtSiteOf([
    pageOf('/things/dog', 'Dog', ['pet', 'pet']),
    pageOf('/things/cat', 'Cat', ['pet']),
  ])

  // Act
  const built = readBuiltSearch(root, 'words')
  const [routes] = await searchRoutes(
    built.documents,
    ['feline pet'],
    built.meaning,
  )

  // Assert
  expect(built.ranking).toBe('words')
  expect(built.meaning).toBeUndefined()
  expect(routes).toEqual(['/things/dog', '/things/cat'])
})

test('says to build first when the build left no index, and when it left no meaning layer for a ranking that needs it', () => {
  // Arrange
  const empty = folderOfTheTest()
  const withoutLayer = builtSiteOf([pageOf('/things/dog', 'Dog', ['pet'])])

  // Act
  const withoutIndex = () => readBuiltSearch(empty)
  const withoutMeaning = () => readBuiltSearch(withoutLayer)

  // Assert
  expect(withoutIndex).toThrow(
    'dist/blume-search.json is missing: run pnpm build first.',
  )
  expect(withoutMeaning).toThrow(
    'dist/search-meaning.bin.gz is missing: run pnpm build first.',
  )
})

test('says to build first when the build left the meaning layer but not the Japanese table, so that no Japanese question of the proof is ranked without the table a reader fetches', () => {
  // Arrange
  const root = builtSiteOf(
    [pageOf('/things/dog', 'Dog', ['pet'])],
    [{ route: '/things/dog', text: 'dog' }],
  )
  rmSync(join(root, 'dist', 'search-meaning-ja.bin.gz'))

  // Act
  const withoutJapanese = () => readBuiltSearch(root)

  // Assert
  expect(withoutJapanese).toThrow(
    'dist/search-meaning-ja.bin.gz is missing: run pnpm build first.',
  )
})

test('keeps a page whose title starts with the typed prefix ahead of non-title matches even when the meaning layer favors another page', async () => {
  // Arrange
  const root = builtSiteOf(
    [
      pageOf('/things/catnip', 'Catnip', ['herb'], 'A catnip toy.'),
      pageOf('/things/pet', 'Pet', ['cat', 'feline'], 'A catnip pet toy.'),
    ],
    [
      { route: '/things/catnip', text: 'dog' },
      { route: '/things/pet', text: 'cat' },
    ],
  )

  // Act
  const built = readBuiltSearch(root)
  const [routes] = await searchRoutes(built.documents, ['catn'], built.meaning)

  // Assert
  expect(routes).toEqual(['/things/catnip', '/things/pet'])
})

/**
 * The pages of a made-up index that carry the site's own names for the parts of #532's misspellings, with the other
 * pages whose names lie within two edits of one of them (`Scroller`, `Dropdown menu`, `Blend mode`, `Color model`) and
 * the pages that the name Modal names as another name (`Alert modal`, `Modal sheet`): each title and each line of other
 * names as the site's entry copy writes it.
 *
 * @returns The pages, as `blume-search.json` writes them.
 */
function pagesNamedLikeTheSite() {
  return [
    pageOf(
      '/atlas/components/accordion',
      'Accordion',
      [],
      'Accordion is a made-up page.\nAlso called: Accordion Pattern, Expansion panel, Collapsible list.',
    ),
    pageOf(
      '/atlas/components/carousel',
      'Carousel',
      [],
      'Carousel is a made-up page.\nAlso called: Content slider, Slideshow, Image rotator.',
    ),
    pageOf(
      '/atlas/components/select',
      'Select',
      [],
      'Select is a made-up page.\nAlso called: Dropdown, Drop-down list, Select box, Select menu, Dropdown list.',
    ),
    pageOf(
      '/atlas/components/dropdown-menu',
      'Dropdown menu',
      [],
      'Dropdown menu is a made-up page.\nAlso called: Menu button.',
    ),
    pageOf(
      '/atlas/components/avatar',
      'Avatar',
      [],
      'Avatar is a made-up page.\nAlso called: Profile Picture, Profile Image, User Picture.',
    ),
    pageOf(
      '/atlas/components/avatar-group',
      'Avatar group',
      [],
      'Avatar group is a made-up page.\nAlso called: Facepile, Avatar stack, Stacked avatars.',
    ),
    pageOf(
      '/atlas/components/pagination',
      'Pagination',
      [],
      'Pagination is a made-up page.\nAlso called: Pager, Paging controls, Page numbers.',
    ),
    pageOf(
      '/atlas/components/tooltip',
      'Tooltip',
      [],
      'Tooltip is a made-up page.\nAlso called: Tool tip.',
    ),
    pageOf(
      '/atlas/components/skeleton',
      'Skeleton',
      [],
      'Skeleton is a made-up page.\nAlso called: Skeleton screen, Skeleton loader, Placeholder loader.',
    ),
    pageOf(
      '/atlas/components/modal',
      'Modal',
      [],
      'Modal is a made-up page.\nAlso called: modal dialog, dialog.',
    ),
    pageOf(
      '/atlas/components/alert-dialog',
      'Alert dialog',
      [],
      'Alert dialog is a made-up page.\nAlso called: Alert modal, Confirm dialog.',
    ),
    pageOf(
      '/atlas/components/sheet',
      'Sheet',
      [],
      'Sheet is a made-up page.\nAlso called: Modal sheet, Bottom sheet.',
    ),
    pageOf(
      '/atlas/color/blend-mode',
      'Blend mode',
      [],
      'Blend mode is a made-up page.\nAlso called: mix-blend-mode, Layer blending.',
    ),
    pageOf(
      '/atlas/color/dark-mode',
      'Dark mode',
      [],
      'Dark mode is a made-up page.\nAlso called: Dark theme, Night mode.',
    ),
    pageOf(
      '/atlas/layout/css-box-model',
      'CSS box model',
      [],
      'CSS box model is a made-up page.\nAlso called: Box model.',
    ),
    pageOf(
      '/atlas/color/color-space',
      'Color space',
      [],
      'Color space is a made-up page.\nAlso called: Color model.',
    ),
    pageOf(
      '/atlas/components/scrollbar',
      'Scrollbar',
      [],
      'Scrollbar is a made-up page.\nAlso called: Scroll bar, Scroller.',
    ),
    pageOf(
      '/atlas/color/scrollbar-color',
      'Scrollbar color',
      [],
      'Scrollbar color is a made-up page.\nAlso called: Scrollbar thumb, Custom scrollbar.',
    ),
    pageOf(
      '/atlas/components/switch',
      'Switch',
      [],
      'Switch is a made-up page.\nAlso called: Toggle switch, Toggle, On-off switch.',
    ),
    pageOf(
      '/atlas/components/toggle-group',
      'Toggle group',
      [],
      'Toggle group is a made-up page.\nAlso called: Toggle button group, Button toggle.',
    ),
    pageOf(
      '/atlas/components/checkbox',
      'Checkbox',
      [],
      'Checkbox is a made-up page.\nAlso called: Check box, Tick box.',
    ),
    pageOf(
      '/atlas/components/progress-bar',
      'Progress bar',
      [],
      'Progress bar is a made-up page.\nAlso called: Progress meter.',
    ),
  ]
}

// Each is a misspelling a reader typed into the deployed box that found nothing (#532): the dialog offers the name the
// site spells, and the search of it lists the entry that the name typed right lists first
for (const [misspelt, offered, entry] of [
  ['accordian', 'accordion', '/atlas/components/accordion'],
  ['carousal', 'carousel', '/atlas/components/carousel'],
  ['dropdwon', 'dropdown', '/atlas/components/select'],
  ['avtar', 'avatar', '/atlas/components/avatar'],
  ['pagnation', 'pagination', '/atlas/components/pagination'],
  ['tooltp', 'tooltip', '/atlas/components/tooltip'],
  ['skeleten', 'skeleton', '/atlas/components/skeleton'],
  ['scrollbr', 'scrollbar', '/atlas/components/scrollbar'],
  ['toggel', 'toggle', '/atlas/components/switch'],
  ['checkbx', 'checkbox', '/atlas/components/checkbox'],
] as const) {
  test(`offers "${offered}" for the misspelt "${misspelt}", which finds nothing, and the search of it lists ${entry} first`, async () => {
    // Arrange
    const documents = pagesNamedLikeTheSite()

    // Act
    const [found] = await searchRoutes(documents, [misspelt])
    const [suggestion] = await suggestionsOf(documents, [misspelt])
    const [routes] = await searchRoutes(documents, [suggestion ?? ''])

    // Assert
    expect(found).toEqual([])
    expect(suggestion).toBe(offered)
    expect(routes?.[0]).toBe(entry)
  })
}

test('offers "modal" for the misspelt "modle", the name that keeps its letters\' shape and names the most pages, before "mode", one edit away but a letter short, and "model", which names fewer pages (#808)', async () => {
  // Arrange
  const documents = pagesNamedLikeTheSite()

  // Act
  const [suggestion] = await suggestionsOf(documents, ['modle'])
  const [routes] = await searchRoutes(documents, [suggestion ?? ''])

  // Assert
  expect(suggestion).toBe('modal')
  expect(routes?.[0]).toBe('/atlas/components/modal')
})

test('offers "model" for the misspelt "modle" where more pages are named by "model" than by "modal": of the names that keep the word\'s shape, the one that names the most pages comes first, and no name is preferred for itself (#808)', async () => {
  // Arrange
  const documents = [
    pageOf('/atlas/components/modal', 'Modal', []),
    pageOf('/atlas/layout/css-box-model', 'CSS box model', []),
    pageOf('/atlas/color/rgb-color-model', 'RGB color model', []),
    pageOf('/atlas/color/blend-mode', 'Blend mode', []),
  ]

  // Act
  const [suggestion] = await suggestionsOf(documents, ['modle'])

  // Assert
  expect(suggestion).toBe('model')
})

test('offers the nearest name for a consonant dropped, though a name of the typed word\'s length shares its consonants: "scoll" gets "scroll", not "scale" (#808, the review of the pull request)', async () => {
  // Arrange
  const documents = [
    pageOf('/atlas/layout/scale', 'Scale', []),
    pageOf('/atlas/components/scroll-view', 'Scroll view', []),
  ]

  // Act
  const [suggestion] = await suggestionsOf(documents, ['scoll bar'])

  // Assert
  expect(suggestion).toBe('scroll bar')
})

test('offers a name one edit away that keeps the shape of the misspelt word before a name of its length that does not: "scrol" in "scrol bar" gets "scroll", not "scrim" (#808)', async () => {
  // Arrange
  const documents = [
    pageOf('/atlas/components/scrim', 'Scrim', []),
    pageOf('/atlas/components/scroll-view', 'Scroll view', []),
  ]

  // Act
  const [suggestion] = await suggestionsOf(documents, ['scrol bar'])

  // Assert
  expect(suggestion).toBe('scroll bar')
})

test('replaces only the misspelt words of a question and keeps the rest as typed', async () => {
  // Arrange
  const documents = pagesNamedLikeTheSite()

  // Act
  const [suggestion] = await suggestionsOf(documents, ['Accordian toggel '])

  // Assert
  expect(suggestion).toBe('accordion toggle ')
})

test('offers nothing for a question that finds a page, though one of its words is misspelt', async () => {
  // Arrange
  const documents = pagesNamedLikeTheSite()

  // Act
  const [routes] = await searchRoutes(documents, ['progres bar'])
  const [suggestion] = await suggestionsOf(documents, ['progres bar'])

  // Assert
  expect(routes?.length).toBeGreaterThan(0)
  expect(suggestion).toBeUndefined()
})

test('offers nothing for a question that finds nothing when no name lies within two edits of its words, or its words are under five letters or little words', async () => {
  // Arrange
  const documents = pagesNamedLikeTheSite()

  // Act
  const suggestions = await suggestionsOf(documents, [
    'xqzvbnm',
    'avtr',
    'the a of an',
  ])

  // Assert
  expect(suggestions).toEqual([undefined, undefined, undefined])
})
