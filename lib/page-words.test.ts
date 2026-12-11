import { expect, test } from 'vitest'

import {
  pageWritingProblems,
  variantWritingProblems,
  wordsOfBody,
  writtenTextsOf,
} from './page-words.ts'

test('names the file, the key and the fix for an entry whose title is in Title Case', () => {
  // Arrange
  const keys = { type: 'term', title: 'Bar Chart' }

  // Act
  const problems = pageWritingProblems(
    'content/atlas/components/bar-chart.mdx',
    keys,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW3101',
      file: 'content/atlas/components/bar-chart.mdx',
      key: 'title',
      message:
        'is "Bar Chart": write "Bar chart". A title is in sentence case: its first word starts with a capital, and the others do not unless they are initialisms or part of a proper name. A proper name goes into PROPER_NAMES in lib/writing-rules.ts, with the reason it is one. "pnpm writing:fix" writes the sentence case.',
    },
  ])
})

test('judges the title of a decision, a pick and an exhibition like an entry, and leaves the title of a system as its maker gives it', () => {
  // Arrange
  const titles = ['decision', 'pick', 'exhibition', 'system'].map((type) => ({
    type,
    title: 'Apple Human Interface',
  }))

  // Act
  const problems = titles.map(
    (keys) => pageWritingProblems('content/x.mdx', keys).length,
  )

  // Assert
  expect(problems).toEqual([1, 1, 1, 0])
})

test('passes a title in sentence case, with an initialism, a proper name and a colon', () => {
  // Arrange
  const titles = [
    'Drawer',
    "Fitts's law",
    'HUD panel',
    'Material Design',
    'Easing drawn: twelve curves',
  ]

  // Act
  const problems = titles.flatMap((title) =>
    pageWritingProblems('content/x.mdx', { type: 'term', title }),
  )

  // Assert
  expect(problems).toEqual([])
})

test('names the key of a curly apostrophe in a check and quotes the words around it', () => {
  // Arrange
  const keys = {
    type: 'term',
    title: 'Drawer',
    checks: ['Escape closes it.', 'The person’s place is kept.'],
  }

  // Act
  const problems = pageWritingProblems(
    'content/atlas/components/drawer.mdx',
    keys,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW3102',
      file: 'content/atlas/components/drawer.mdx',
      key: 'checks[1]',
      message:
        'holds ’ in "The person’s place is kept.": write the straight mark (\'), as a keyboard gives it and as the search takes it. "pnpm writing:fix" writes it.',
    },
  ])
})

test('holds the phrases a searcher types to the same marks, so that a curly apostrophe cannot hide an entry from the search', () => {
  // Arrange
  const keys = {
    type: 'term',
    title: 'Drawer',
    describedAs: ['the user’s side panel'],
  }

  // Act
  const problems = pageWritingProblems('content/x.mdx', keys)

  // Assert
  expect(problems.map(({ code, key }) => `${code} ${key}`)).toEqual([
    'DW3102 describedAs[0]',
  ])
})

test('counts the other curly marks of one text in one problem, so that a text is named once', () => {
  // Arrange
  const keys = {
    type: 'term',
    title: 'Drawer',
    usedFor: 'It’s the “name” of a person’s page.',
  }

  // Act
  const problems = pageWritingProblems('content/x.mdx', keys)

  // Assert
  expect(problems.map(({ message }) => message.slice(0, 60))).toEqual([
    'holds ’ in "It’s the “name” of a person…" (and 3 more in thi',
  ])
})

test('names the line of a curly mark in the body of a page, and leaves a mark inside a fence and a code span', () => {
  // Arrange
  const body =
    'First line.\n\nThe entry’s name.\n\n```\nthe “sample”\n```\n\nand `it’s` here\n'

  // Act
  const problems = pageWritingProblems(
    'content/decisions/x.mdx',
    { type: 'decision', title: 'Over or beside?' },
    body,
  )

  // Assert
  expect(problems.map(({ code, key }) => `${code} ${key}`)).toEqual([
    'DW3102 body, line 3',
  ])
})

test('names the British word for an American spelling in a check, and quotes the words around it', () => {
  // Arrange
  const keys = {
    type: 'term',
    title: 'Badge',
    checks: ['The badge has enough color contrast.'],
  }

  // Act
  const problems = pageWritingProblems(
    'content/atlas/components/badge.mdx',
    keys,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW3103',
      file: 'content/atlas/components/badge.mdx',
      key: 'checks[0]',
      message:
        'holds "color" in "The badge has enough color contrast.": the site\'s own sentences are British: write "colour" for "color". A CSS name with hyphens (accent-color) and a term between double quotes keep the spelling of their source; a title, an other name and a source\'s title are names, and the rule is not asked of them. "pnpm writing:fix" writes it.',
    },
  ])
})

test('leaves the spelling of a name: the title, the other names, the kinds, a source title and a publisher, and a search phrase', () => {
  // Arrange
  const keys = {
    type: 'term',
    title: 'Accent color',
    otherNames: ['accent colors'],
    kinds: ['Centered color'],
    describedAs: ['the color of a link'],
    read: [
      {
        title: 'Color and contrast',
        publisher: 'Color Foundation',
        kind: 'Reference',
        lookFor: 'the heading "Use of Color"',
      },
    ],
  }

  // Act
  const problems = pageWritingProblems('content/x.mdx', keys)

  // Assert
  expect(problems).toEqual([])
})

test('flags the page’s own title where its sentences repeat it, and leaves the title and the source title themselves', () => {
  // Arrange
  const keys = {
    type: 'term',
    title: 'Accent color',
    description: 'An accent color is one color that stands out.',
    read: [
      { title: 'The accent color', lookFor: 'how the accent color is chosen' },
    ],
  }

  // Act
  const problems = pageWritingProblems('content/x.mdx', keys)

  // Assert
  expect(problems.map(({ code, key }) => `${code} ${key}`)).toEqual([
    'DW3103 description',
    'DW3103 read[0].lookFor',
  ])
})

test('flags an American spelling in the body of a page by its line, and none in a code span, a tag or a link address', () => {
  // Arrange
  const body =
    'A `color` and <Tag color="x" /> and [a](https://example.test/color) stay.\n\nThe color of the page.\n'

  // Act
  const problems = pageWritingProblems(
    'content/about.mdx',
    { title: 'About' },
    body,
  )

  // Assert
  expect(problems.map(({ code, key }) => `${code} ${key}`)).toEqual([
    'DW3103 body, line 3',
  ])
})

test('names the file and the key of a variant whose reason holds a curly mark or an American spelling, and judges its title as a sentence of the site’s own', () => {
  // Arrange
  const data = {
    id: 'color-well--states',
    title: 'Color well states',
    credit: 'Made for this site, December 2026',
    keptBecause: 'The well’s four colors stand side by side.',
  }

  // Act
  const problems = variantWritingProblems(
    'variants/color-well/color-well--states.json',
    data,
  )

  // Assert
  expect(problems.map(({ code, key }) => `${code} ${key}`)).toEqual([
    'DW3103 title',
    'DW3102 keptBecause',
    'DW3103 keptBecause',
  ])
})

test('lists the texts of a frontmatter with their keys and what each is, and none of an address or a day', () => {
  // Arrange
  const keys = {
    title: 'Drawer',
    date: '2026-12-03',
    otherNames: ['side panel'],
    describedAsJa: ['右から出てくるパネル'],
    read: [{ url: 'https://example.test', lookFor: 'the close button' }],
  }

  // Act
  const texts = writtenTextsOf(keys)

  // Assert
  expect(texts).toEqual([
    { key: 'title', text: 'Drawer', role: 'name' },
    { key: 'otherNames[0]', text: 'side panel', role: 'name' },
    { key: 'describedAsJa[0]', text: '右から出てくるパネル', role: 'search' },
    { key: 'read[0].lookFor', text: 'the close button', role: 'prose' },
  ])
})

test('blanks code, tags and addresses from a body and keeps its length and its line breaks', () => {
  // Arrange
  const body =
    'A `code` <Tag a="b" />\n```\nfence\n```\n[link](https://e.test) text'

  // Act
  const lines = wordsOfBody(body).split('\n')

  // Assert
  expect(lines).toEqual([
    `A ${' '.repeat(6)} ${' '.repeat(13)}`,
    '   ',
    '     ',
    '   ',
    `[link${' '.repeat(17)} text`,
  ])
})
