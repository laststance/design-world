import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { CONTENT_FOLDER, readFrontmatter } from '../../../lib/catalog.ts'
import { SITE_DESCRIPTION } from '../../../lib/site.ts'

/**
 * The most characters a card's sentence may have: Blume cuts a longer one before its 140th character, at the last whole
 * word, and ends it with "…" (`truncate(description, 140)` in Blume's `og/card.ts`, as the repository's patch has it).
 * One less, so that the sentence is whole and keeps its last character.
 */
const MOST_CHARACTERS = 139

/** The length at which Blume's card cuts a page's sentence (`truncate(description, 140)` in Blume's `og/card.ts`). */
const CARD_CUT = 140

/** Blume's code that draws a social card, with the repository's patch (`scripts/patches/`). */
const BLUME_OG_CARD = new URL(
  '../../../node_modules/blume/src/og/card.ts',
  import.meta.url,
)

/** A page's file of the content: Blume draws a card for each, from its `description`. */
const PAGE_FILE = /\.mdx?$/u

/** A letter or a digit: the sentence ends inside a word when one stands on each side of the cut. */
const WORD_CHARACTER = /[\p{L}\p{N}]/u

/**
 * Reads the `description` a page's frontmatter says, which Blume gives the page's social card as its sentence.
 *
 * @param path - The page's file, from the project root.
 * @returns The description.
 */
function descriptionOf(path: string): string {
  const description = readFrontmatter(
    path,
    readFileSync(path, 'utf8'),
  ).description
  // A front door without a description would have Blume draw its card from the site's subtitle
  if (typeof description !== 'string') {
    throw new Error(`${path} has no description.`)
  }
  return description
}

// protects=the card of a link to the site ends its sentence on a whole word; fails_when=the site's sentence is longer
// than Blume's cut, which ends a card "… the varia…"; no_claim=what the card looks like
test('the site’s sentence, which a card without a sentence of its own and llms.txt carry, fits a card whole', () => {
  // Arrange
  const sentence = SITE_DESCRIPTION

  // Act
  const characters = [...sentence].length

  // Assert
  expect(characters).toBeLessThanOrEqual(MOST_CHARACTERS)
  expect(sentence.endsWith('.')).toBe(true)
})

// protects=the card of a link to the home page says the home page's own sentence, whole; fails_when=the home page's
// description is longer than Blume's cut; no_claim=the lead on the page, which `home-view.test.ts` ties to it
test('the home page’s description fits a card whole', () => {
  // Arrange
  const path = 'content/index.mdx'

  // Act
  const characters = [...descriptionOf(path)].length

  // Assert
  expect(characters).toBeLessThanOrEqual(MOST_CHARACTERS)
})

// protects=the card of a link to the Atlas says the Atlas's own sentence, whole; fails_when=the Atlas index's
// description is longer than Blume's cut; no_claim=that the route is mounted by the integration, which
// `blume-config.test.ts` and the build's card hold
test('the Atlas index’s description fits a card whole and is not the site’s sentence', () => {
  // Arrange
  const path = 'content/atlas/index.mdx'

  // Act
  const description = descriptionOf(path)

  // Assert
  expect([...description].length).toBeLessThanOrEqual(MOST_CHARACTERS)
  expect(description).not.toBe(
    'Seen something on a screen that you cannot name? Describe it in your own words and find the name to give a coding agent.',
  )
})

/**
 * Says whether a card's sentence stops inside a word of the description it was cut from.
 *
 * @param description - The page's description, whole.
 * @param sentence - The sentence the card shows: the description, or a start of it with "…".
 * @returns Whether the sentence keeps a part of a word and drops the rest of it, or is no start of the description.
 *
 * @example
 * ```ts
 * endsInsideAWord('Moves the card to another column.', 'Moves the card to anothe…') // => true
 * endsInsideAWord('Moves the card to another column.', 'Moves the card to…') // => false
 * ```
 */
function endsInsideAWord(description: string, sentence: string): boolean {
  // A sentence that is the whole description ends where the description does
  if (sentence === description) {
    return false
  }
  const kept = sentence.replace(/…$/u, '')
  const lastKept = [...kept].at(-1) ?? ''
  const firstDropped = [...description.slice(kept.length)][0] ?? ''
  return (
    !description.startsWith(kept) ||
    (WORD_CHARACTER.test(lastKept) && WORD_CHARACTER.test(firstDropped))
  )
}

// protects=the card of a link to any page ends its sentence on a whole word, as the card of the accordion did not
// ("… and the s…", #494); fails_when=Blume's card cuts a page's description inside a word; no_claim=the pictures a build
// has kept from an earlier build, which `scripts/patches/blume-patch.test.ts` holds through the cards' cache key
test('every page’s card ends its sentence on a whole word, however long the page’s description', async () => {
  // Arrange
  const card: { truncate: (value: string, max: number) => string } =
    await import(BLUME_OG_CARD.href)
  const descriptions = readdirSync(CONTENT_FOLDER, { recursive: true })
    .map(String)
    .filter((file) => PAGE_FILE.test(file))
    .map((file) => ({
      file,
      description: descriptionOf(`${CONTENT_FOLDER}/${file}`),
    }))

  // Act
  const cutInsideAWord = descriptions
    .filter(({ description }) =>
      endsInsideAWord(description, card.truncate(description, CARD_CUT)),
    )
    .map(({ file }) => file)
  const longerThanTheCut = descriptions.filter(
    ({ description }) => [...description].length > CARD_CUT,
  )

  // Assert
  expect(longerThanTheCut.length).toBeGreaterThan(0)
  expect(cutInsideAWord).toEqual([])
})
