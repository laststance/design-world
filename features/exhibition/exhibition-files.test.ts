import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** The folder of the exhibitions' files. */
const EXHIBITIONS_FOLDER = 'content/exhibitions'

/** A tag that places a piece in an article: `<ExhibitionPiece id="…" />`. */
const PIECE_TAG = /<ExhibitionPiece\s+id="(?<id>[^"]+)"\s*\/>/gu

/** A second-level heading line of an article. */
const SECOND_LEVEL_HEADING = /^## /u

/**
 * Reads the body of an exhibition's file: the text after its frontmatter.
 *
 * @param slug - The exhibition's file name.
 * @returns The body.
 */
function bodyOf(slug: string): string {
  const text = readFileSync(`${EXHIBITIONS_FOLDER}/${slug}.mdx`, 'utf8')
  return text.replace(/^---\n[\s\S]*?\n---\n/u, '')
}

test('places every piece an exhibition holds in its article exactly once, and no piece it does not hold', () => {
  // Arrange
  const exhibitions = catalogOnce().exhibitions

  // Act
  const placements = exhibitions.map((exhibition) => ({
    id: exhibition.id,
    placed: [...bodyOf(exhibition.id).matchAll(PIECE_TAG)].map(
      (match) => match.groups?.id,
    ),
    held: exhibition.pieces.map(({ id }) => id),
  }))

  // Assert
  expect(exhibitions.length).toBeGreaterThanOrEqual(3)
  // Each exhibition places exactly the pieces its frontmatter holds
  for (const { placed, held } of placements) {
    expect(placed).toEqual(held)
  }
})

test('puts a second-level heading before each piece, so that a piece’s own title is never a heading out of order', () => {
  // Arrange
  const exhibitions = catalogOnce().exhibitions

  // Act
  const piecesBeforeAHeading = exhibitions.flatMap((exhibition) => {
    const lines = bodyOf(exhibition.id).split('\n')
    let hasHeading = false
    return lines.flatMap((line) => {
      // A heading seen opens the section that the pieces after it stand in
      if (SECOND_LEVEL_HEADING.test(line)) {
        hasHeading = true
      }
      return line.includes('<ExhibitionPiece') && !hasHeading ? [line] : []
    })
  })

  // Assert
  expect(piecesBeforeAHeading).toEqual([])
})

test('wraps every article in the exhibition tag, and writes no link inside a sentence, since a link in a sentence is no 44px target', () => {
  // Arrange
  const exhibitions = catalogOnce().exhibitions

  // Act
  const articles = exhibitions.map((exhibition) => ({
    id: exhibition.id,
    body: bodyOf(exhibition.id),
  }))

  // Assert
  for (const { body } of articles) {
    expect(body.trim().startsWith('<ExhibitionPage>')).toBe(true)
    expect(body.trim().endsWith('</ExhibitionPage>')).toBe(true)
    expect(body).not.toMatch(/\]\((?:https?:|\/)/u)
    expect(body).not.toMatch(/<a\s/u)
  }
})

test('keeps the retired words out of every exhibition: no label or heading "Say", and never the word the site retired', () => {
  // Arrange
  const exhibitions = catalogOnce().exhibitions

  // Act
  const files = exhibitions.map((exhibition) =>
    readFileSync(`${EXHIBITIONS_FOLDER}/${exhibition.id}.mdx`, 'utf8'),
  )

  // Assert
  for (const text of files) {
    expect(text).not.toMatch(/prompt/iu)
    expect(text).not.toMatch(/^(?:#+\s+)?Say:?\s*$/mu)
  }
})

test('has the index file say what the index page says: the sentence under its heading is its description, and its body is the one tag', () => {
  // Arrange
  const text = readFileSync(`${EXHIBITIONS_FOLDER}/index.mdx`, 'utf8')

  // Act
  const description = /^description: '(?<words>.+)'$/mu.exec(text)?.groups
    ?.words

  // Assert
  expect(description).toBe(
    'Long pages with live pieces: each takes one part of interface design apart, so that you can turn it, play it and compare it with a mouse, a keyboard or a finger.',
  )
  expect(text.replace(/^---\n[\s\S]*?\n---\n/u, '').trim()).toBe(
    '<ExhibitionsIndex />',
  )
})

test('holds no page in the exhibitions’ folder but the index and the exhibitions the catalog reads', () => {
  // Arrange
  const files = readdirSync(EXHIBITIONS_FOLDER).filter((name) =>
    name.endsWith('.mdx'),
  )

  // Act
  const ids = files.map((name) => name.replace(/\.mdx$/u, ''))
  const exhibitionIds = catalogOnce().exhibitions.map(({ id }) => id)

  // Assert
  expect(ids.toSorted()).toEqual(['index', ...exhibitionIds].toSorted())
})
