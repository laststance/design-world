import { expect, test } from 'vitest'

import {
  flagOf,
  flaggedQuestions,
  isNearRepeat,
  nearRepeatsOf,
  replacementBriefOf,
} from './search-proof-guards.ts'

/** An entry with nothing written: each test gives the entry only the texts it holds a question against. */
const NO_TEXTS = {
  otherNames: [],
  namesJa: [],
  describedAs: [],
  describedAsJa: [],
  definition: '',
  usedFor: '',
  checks: [],
  notTheSameAs: [],
  read: [],
  see: [],
}

test('flags a question that is no more than a name of the entry: its title, another name or a Japanese name', () => {
  // Arrange
  const entry = {
    ...NO_TEXTS,
    id: 'drawer',
    title: 'Drawer',
    otherNames: ['Side panel'],
    namesJa: [{ name: 'ドロワー', url: 'https://example.test/drawer' }],
  }
  const question = (text: string, language: 'en' | 'ja') => ({
    entry: 'drawer',
    language,
    text,
  })

  // Act
  const rules = [
    flagOf(question('Drawer', 'en'), entry, []),
    flagOf(question('side-panel', 'en'), entry, []),
    flagOf(question('ドロワー', 'ja'), entry, []),
  ]

  // Assert
  expect(rules).toEqual(['is-only-a-name', 'is-only-a-name', 'is-only-a-name'])
})

test('flags a question that holds the entry’s title or another name as whole words, a plural and an American spelling included, and not one that holds only a part of a name', () => {
  // Arrange
  const entry = {
    ...NO_TEXTS,
    id: 'tooltip',
    title: 'Tooltip',
    otherNames: ['Colour picker'],
  }
  const question = (text: string) => ({
    entry: 'tooltip',
    language: 'en' as const,
    text,
  })

  // Act
  const rules = [
    flagOf(
      question('the little tooltips that wait for the pointer'),
      entry,
      [],
    ),
    flagOf(question('a small colour picker for the page'), entry, []),
    flagOf(question('a small color picker for the page'), entry, []),
    flagOf(question('the picker of a colour'), entry, []),
    flagOf(question('a tool that tips over'), entry, []),
  ]

  // Assert
  expect(rules).toEqual([
    'holds-a-name',
    'holds-a-name',
    'holds-a-name',
    undefined,
    undefined,
  ])
})

test('flags a Japanese question that holds a name Japanese pages write for the entry, after the fold of width, spaces and marks, and not a one-character name', () => {
  // Arrange
  const entry = {
    ...NO_TEXTS,
    id: 'drag-and-drop',
    title: 'Drag and drop',
    namesJa: [
      { name: 'ドラッグ・アンド・ドロップ', url: 'https://example.test/dnd' },
      { name: '枠', url: 'https://example.test/frame' },
    ],
  }
  const question = (text: string) => ({
    entry: 'drag-and-drop',
    language: 'ja' as const,
    text,
  })

  // Act
  const rules = [
    flagOf(question('ファイルを ドラッグアンドドロップ で入れる'), entry, []),
    flagOf(question('ｱｲｺﾝを枠の中へ運ぶ'), entry, []),
  ]

  // Assert
  expect(rules).toEqual(['holds-a-japanese-name', undefined])
})

test('flags a Japanese question whose words the site’s vocabulary turns into the entry’s name, though no page writes that name for the entry', () => {
  // Arrange
  const entry = { ...NO_TEXTS, id: 'button', title: 'Button' }
  const question = {
    entry: 'button',
    language: 'ja' as const,
    text: '押すと何かが起きるボタンのこと',
  }

  // Act
  const rule = flagOf(question, entry, [])

  // Assert
  expect(rule).toBe('holds-a-name-by-the-vocabulary')
})

test('flags a question that repeats four words of a text the development sets read and the proof did not: a source’s line, a variant’s reason, a difference from a near entry', () => {
  // Arrange
  const entry = {
    ...NO_TEXTS,
    id: 'badge',
    title: 'Badge',
    notTheSameAs: [
      {
        entry: 'tag',
        difference: 'one names while the other counts what waits',
      },
    ],
    see: [
      {
        title: 'A page',
        url: 'https://example.test/see',
        publisher: 'Example',
        kind: 'article',
        lookFor: 'the dot beside the avatar changes colour',
      },
    ],
  }
  const variants = [
    { title: 'Dot', keptBecause: 'it never needs room for any digits' },
  ]
  const question = (text: string) => ({
    entry: 'badge',
    language: 'en' as const,
    text,
  })

  // Act
  const rules = [
    flagOf(question('one names while the other shows a number'), entry, []),
    flagOf(question('the dot beside the avatar changes with news'), entry, []),
    flagOf(
      question('it never needs room for any digits at all'),
      entry,
      variants,
    ),
    flagOf(question('it never needs room for digits'), entry, []),
  ]

  // Assert
  expect(rules).toEqual([
    'copies-a-run',
    'copies-a-run',
    'copies-a-run',
    undefined,
  ])
})

test('judges only the questions whose entry is on the site, and lists each flagged one as an id, a language and a rule', () => {
  // Arrange
  const entry = { ...NO_TEXTS, id: 'tooltip', title: 'Tooltip' }
  const questions = [
    {
      entry: 'tooltip',
      language: 'en' as const,
      text: 'a tooltip with a hint',
    },
    { entry: 'badge', language: 'en' as const, text: 'a badge with a number' },
    {
      entry: 'tooltip',
      language: 'ja' as const,
      text: 'ホバーで出る小さな説明',
    },
  ]

  // Act
  const flagged = flaggedQuestions(questions, (id) =>
    id === 'tooltip' ? { entry, variants: [] } : undefined,
  )

  // Assert
  expect(flagged).toEqual([
    { entryId: 'tooltip', language: 'en', rule: 'holds-a-name' },
  ])
})

test('briefs a replacement writer with the entry’s title, its area’s title and the language, and nothing else of the entry', () => {
  // Arrange
  const flagged = [
    {
      entryId: 'tooltip',
      language: 'en' as const,
      rule: 'holds-a-name' as const,
    },
    {
      entryId: 'swatch',
      language: 'ja' as const,
      rule: 'copies-a-run' as const,
    },
  ]
  const entries = new Map([
    ['tooltip', { title: 'Tooltip', area: 'components' as const }],
    ['swatch', { title: 'Swatch', area: 'color' as const }],
  ])

  // Act
  const brief = replacementBriefOf(flagged, (id) => entries.get(id))

  // Assert
  expect(brief).toEqual([
    {
      entryId: 'tooltip',
      language: 'en',
      title: 'Tooltip',
      area: 'Components',
    },
    { entryId: 'swatch', language: 'ja', title: 'Swatch', area: 'Colour' },
  ])
})

test('refuses to brief a writer about a flagged question whose entry is not on the site', () => {
  // Arrange
  const flagged = [
    { entryId: 'gone', language: 'en' as const, rule: 'holds-a-name' as const },
  ]

  // Act
  const briefing = () => replacementBriefOf(flagged, () => undefined)

  // Assert
  expect(briefing).toThrow('The entry gone is not on the site.')
})

test('takes two English questions for a near-repeat when they share a run of four words, or when one holds 0.6 of the other’s content words, and not when they only share a topic', () => {
  // Arrange
  const proof = {
    entry: 'badge',
    language: 'en' as const,
    text: 'tiny red bubble with a count glued onto an app icon',
  }

  // Act
  const results = [
    isNearRepeat(proof, 'a count glued onto an app corner'),
    isNearRepeat(proof, 'red bubble showing a count on an icon'),
    isNearRepeat(proof, 'something small on a phone'),
    isNearRepeat(proof, 'an app icon'),
  ]

  // Assert
  expect(results).toEqual([true, true, false, false])
})

test('takes two Japanese questions for a near-repeat when they share eight characters in a row, or 0.6 of the shorter one’s character pairs', () => {
  // Arrange
  const proof = {
    entry: 'drawer',
    language: 'ja' as const,
    text: '画面の端からすっと出てくる板のようなもの',
  }

  // Act
  const results = [
    isNearRepeat(proof, 'すっと出てくる板のようなものが画面にある'),
    isNearRepeat(proof, '端から板がすっと出てくる画面のようなもの'),
    isNearRepeat(proof, 'ボタンを押すと一時的に出る小さな通知'),
  ]

  // Assert
  expect(results).toEqual([true, true, false])
})

test('finds the development questions that nearly repeat a proof question of the same entry and language, as ids', () => {
  // Arrange
  const proof = [
    {
      entry: 'badge',
      language: 'en' as const,
      text: 'tiny red bubble with a count glued onto an app icon',
    },
  ]
  const development = [
    {
      id: 'en-001',
      entry: 'badge',
      language: 'en' as const,
      question: 'a count glued onto an app corner',
    },
    {
      id: 'en-002',
      entry: 'badge',
      language: 'en' as const,
      question: 'something small on a phone',
    },
    {
      id: 'en-003',
      entry: 'tag',
      language: 'en' as const,
      question: 'a count glued onto an app corner',
    },
    {
      id: 'ja-001',
      entry: 'badge',
      language: 'ja' as const,
      question: 'a count glued onto an app corner',
    },
  ]

  // Act
  const pairs = nearRepeatsOf(proof, development)

  // Assert
  expect(pairs).toEqual([
    { entryId: 'badge', language: 'en', developmentId: 'en-001' },
  ])
})
