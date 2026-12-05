import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { readFrontmatter } from './lib/catalog.ts'
import { SITE_DESCRIPTION } from './lib/site.ts'

/**
 * The most characters a card's sentence may have: Blume cuts a longer one at 140 and ends it with "…" wherever the cut
 * falls, inside a word too (`truncate(description, 140)` in Blume's `og/card.ts`). One less, so that the sentence is
 * whole and keeps its last character.
 */
const MOST_CHARACTERS = 139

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
    'Interface patterns for developers who build UI with a coding agent: each entry names a pattern and says what it is used for.',
  )
})
