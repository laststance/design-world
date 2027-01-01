import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

/** The content folder, whose paths the test below reads. */
const CONTENT = new URL('../../../content/', import.meta.url)

/**
 * Reads a page file's `search.boost`, Blume's multiplier of the page's relevance.
 *
 * @param path - The file's path inside the content folder.
 * @returns The boost the page's frontmatter sets; `undefined` when it sets none.
 */
function boostOf(path: string): number | undefined {
  const text = readFileSync(new URL(path, CONTENT), 'utf8')
  const frontmatter = /^---\n(?<yaml>[\s\S]*?)\n---\n/u.exec(text)?.groups?.yaml
  return parse(frontmatter ?? '')?.search?.boost
}

test('the home page, the Atlas index, the exhibitions index, every area index and the systems’ index rank at half the relevance of the entries they list, so that a question lands on an entry and not on a list of entries', () => {
  // Arrange
  const areas = readdirSync(new URL('atlas/', CONTENT), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  const listPages = [
    'index.mdx',
    'atlas/index.mdx',
    'atlas/a-z.mdx',
    'decisions/index.mdx',
    'variants.mdx',
    'exhibitions/index.mdx',
    'systems/index.mdx',
    ...areas.map((area) => `atlas/${area}/index.mdx`),
  ]

  // Act
  const withoutHalfBoost = listPages.filter((path) => boostOf(path) !== 0.5)

  // Assert
  // An area added without the two lines of frontmatter is named here
  expect(withoutHalfBoost).toEqual([])
  expect(listPages).toContain('atlas/motion/index.mdx')
})
