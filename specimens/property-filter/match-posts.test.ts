import { expect, test } from 'vitest'

import { EMPTY_FORM } from './filter-fields.ts'
import { EMPTY_QUERY, readForm } from './filter-form.ts'
import type { Query } from './filter-form.ts'
import {
  highlightText,
  matchCountOf,
  resultCountsLine,
  searchPosts,
} from './match-posts.ts'
import { POSTS } from './posts.ts'
import { parseQueryLine } from './query-line.ts'

/**
 * Searches the board with a query line and lists the ids of what it finds.
 *
 * @param line - A query line that can be read.
 * @returns The ids of the matching posts, newest first.
 * @throws When the line cannot be read.
 */
function idsFor(line: string): string[] {
  const parsed = parseQueryLine(line)
  // A line that cannot be read is a mistake in the test
  if (!parsed.ok) {
    throw new Error(parsed.message)
  }
  return searchPosts(POSTS, readForm(parsed.form).query).map((post) => post.id)
}

test('the board holds forty posts, thirty in English, five in Japanese and five in Spanish, each with its own id', () => {
  // Arrange
  const posts = POSTS

  // Act
  const ids = new Set(posts.map((post) => post.id))
  const languages = posts.map((post) => post.language)

  // Assert
  expect(posts).toHaveLength(40)
  expect(ids.size).toBe(40)
  expect(languages.filter((language) => language === 'en')).toHaveLength(30)
  expect(languages.filter((language) => language === 'ja')).toHaveLength(5)
  expect(languages.filter((language) => language === 'es')).toHaveLength(5)
})

test('the brief’s example finds the three posts of ana since January, newest first, and leaves out the one with a modal and the one from December', () => {
  // Arrange
  const line =
    'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01'

  // Act
  const ids = idsFor(line)

  // Assert
  expect(ids).toEqual(['p03', 'p13', 'p24'])
})

test('all of these words finds posts that hold every word, in any order, and not a longer word that holds one', () => {
  // Arrange
  const lines = ['design system', 'form', 'system design']

  // Act
  const found = lines.map(idsFor)

  // Assert
  expect(found[0]).toEqual([
    'p03',
    'p08',
    'p13',
    'p17',
    'p19',
    'p22',
    'p24',
    'p26',
    'p32',
  ])
  expect(found[1]).toEqual(['p31'])
  expect(found[2]).toEqual(found[0])
})

test('an exact phrase finds the words side by side only, whatever the letter case', () => {
  // Arrange
  const line = '"focus ring"'

  // Act
  const ids = idsFor(line)

  // Assert
  expect(ids).toEqual(['p01', 'p03', 'p13', 'p16', 'p22', 'p23', 'p24', 'p26'])
  expect(idsFor('"ring focus"')).toEqual([])
})

test('any of these words keeps a post with at least one of them, and none of these words leaves out a post with one of them', () => {
  // Arrange
  const anyLine = '"focus ring" (button OR link)'
  const noneLine = '"focus ring" -modal'

  // Act
  const withAny = idsFor(anyLine)
  const withNone = idsFor(noneLine)

  // Assert
  // Of the eight posts with the phrase, p01 holds neither word, and p16 and p22 hold the word modal
  expect(withAny).toEqual(['p03', 'p13', 'p23', 'p24', 'p26'])
  expect(withNone).toEqual(['p01', 'p03', 'p13', 'p23', 'p24', 'p26'])
})

test('a Japanese word matches where it stands, since Japanese is written without spaces', () => {
  // Arrange
  const line = 'フォーカス'

  // Act
  const ids = idsFor(line)

  // Assert
  expect(ids).toEqual(['p07'])
})

test('tags must all be carried, and the language filter keeps only the posts in that language', () => {
  // Arrange
  const tagLines = ['#a11y', '#a11y #motion']

  // Act
  const tagged = tagLines.map(idsFor)

  // Assert
  expect(tagged[0]).toEqual([
    'p01',
    'p03',
    'p04',
    'p07',
    'p13',
    'p16',
    'p22',
    'p23',
    'p24',
    'p30',
  ])
  expect(tagged[1]).toEqual(['p01', 'p30'])
  expect(idsFor('lang:ja')).toEqual(['p07', 'p18', 'p29', 'p34', 'p40'])
  expect(idsFor('lang:es')).toEqual(['p04', 'p14', 'p25', 'p33', 'p35'])
})

test('from, to and mentioning each match the author, the account replied to and the accounts named', () => {
  // Arrange
  const lines = ['from:@fay', 'to:@bo', '@cy', '@ana']

  // Act
  const found = lines.map(idsFor)

  // Assert
  expect(found).toEqual([
    ['p01', 'p07', 'p14', 'p20', 'p28', 'p34', 'p40'],
    ['p09'],
    ['p05', 'p23'],
    ['p10'],
  ])
})

test('a minimum count keeps the posts that have at least that many, a count of 0 keeps every post', () => {
  // Arrange
  const lines = [
    'min-replies:15',
    'min-likes:60 min-shares:20',
    'min-shares:0 #a11y',
  ]

  // Act
  const found = lines.map(idsFor)

  // Assert
  expect(found[0]).toEqual(['p10', 'p11', 'p21', 'p30', 'p31'])
  expect(found[1]).toEqual(['p02', 'p10', 'p11', 'p21', 'p30', 'p31'])
  expect(found[2]).toHaveLength(10)
})

test('a date range counts both of its days in, and one day is a range of one', () => {
  // Arrange
  const lines = [
    'since:2026-10-01 until:2026-11-30',
    'since:2026-10-19 until:2026-10-19',
    'until:2025-06-13',
  ]

  // Act
  const found = lines.map(idsFor)

  // Assert
  expect(found[0]).toEqual(['p01', 'p02', 'p03', 'p04'])
  expect(found[1]).toEqual(['p03'])
  expect(found[2]).toEqual(['p39', 'p40'])
})

test('a query that nothing satisfies finds no post', () => {
  // Arrange
  const line = 'design lang:ja from:@ana'

  // Act
  const ids = idsFor(line)

  // Assert
  expect(ids).toEqual([])
})

test('an empty query finds every post, newest day first and, on one day, by id', () => {
  // Arrange
  const query = readForm(EMPTY_FORM).query

  // Act
  const found = searchPosts(POSTS, query)
  const days = found.map((post) => post.day)

  // Assert
  expect(found).toHaveLength(40)
  expect(days).toEqual([...days].toSorted().toReversed())
  expect(found[0]?.id).toBe('p01')
  expect(found[39]?.id).toBe('p40')
})

test('posts of one day are listed by id', () => {
  // Arrange
  const sameDay = POSTS.slice(0, 2).map((post, index) => ({
    ...post,
    id: index === 0 ? 'b' : 'a',
    day: '2026-01-01',
  }))

  // Act
  const found = searchPosts(sameDay, EMPTY_QUERY)

  // Assert
  expect(found.map((post) => post.id)).toEqual(['a', 'b'])
})

test('the words and the phrase found are cut out of the text as matches, and the words between stay plain', () => {
  // Arrange
  const query: Query = {
    ...EMPTY_QUERY,
    all: ['design'],
    phrase: 'focus ring',
    any: ['link'],
    none: ['modal'],
  }
  const text = 'Design: the focus ring of a link, not a modal.'

  // Act
  const segments = highlightText(text, query)

  // Assert
  expect(segments).toEqual([
    { text: 'Design', isMatch: true },
    { text: ': the ', isMatch: false },
    { text: 'focus ring', isMatch: true },
    { text: ' of a ', isMatch: false },
    { text: 'link', isMatch: true },
    { text: ', not a modal.', isMatch: false },
  ])
  expect(matchCountOf(segments)).toBe(3)
})

test('a text with no word searched for is one plain piece, and the pieces of a text join back into it', () => {
  // Arrange
  const text = 'The design of a design system.'

  // Act
  const plain = highlightText(text, EMPTY_QUERY)
  const marked = highlightText(text, { ...EMPTY_QUERY, all: ['design'] })

  // Assert
  expect(plain).toEqual([{ text, isMatch: false }])
  expect(marked.map((segment) => segment.text).join('')).toBe(text)
  expect(matchCountOf(marked)).toBe(2)
})

test('a phrase is marked as one piece even when one of its words is also searched alone', () => {
  // Arrange
  const query: Query = { ...EMPTY_QUERY, all: ['focus'], phrase: 'focus ring' }

  // Act
  const segments = highlightText('A focus ring is a focus mark.', query)

  // Assert
  expect(segments.filter((segment) => segment.isMatch)).toEqual([
    { text: 'focus ring', isMatch: true },
    { text: 'focus', isMatch: true },
  ])
})

test('a word is not marked inside a longer word', () => {
  // Arrange
  const query: Query = { ...EMPTY_QUERY, all: ['art'] }

  // Act
  const segments = highlightText('A start of art.', query)

  // Assert
  expect(segments.filter((segment) => segment.isMatch)).toEqual([
    { text: 'art', isMatch: true },
  ])
  expect(matchCountOf(segments)).toBe(1)
})

test('a word with a regular-expression mark in it is searched for as written', () => {
  // Arrange
  const query: Query = { ...EMPTY_QUERY, all: ['v1.2'] }

  // Act
  const segments = highlightText('Use v1.2 and v1x2.', query)

  // Assert
  expect(matchCountOf(segments)).toBe(1)
})

test('the line under a result counts its replies, likes, shares and marked words with each noun in the singular at one', () => {
  // Arrange
  const none = { replies: 0, likes: 0, shares: 0 }
  const one = { replies: 1, likes: 1, shares: 1 }
  const two = { replies: 2, likes: 2, shares: 2 }

  // Act
  const lines = [
    resultCountsLine(none, 0),
    resultCountsLine(one, 1),
    resultCountsLine(two, 2),
  ]

  // Assert
  expect(lines).toEqual([
    '0 replies · 0 likes · 0 shares',
    '1 reply · 1 like · 1 share · 1 word marked',
    '2 replies · 2 likes · 2 shares · 2 words marked',
  ])
})
