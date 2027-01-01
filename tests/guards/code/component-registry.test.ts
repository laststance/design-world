import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/** A quoted string in TypeScript source: where an import or a path given to Blume names a file. */
const QUOTED_TEXT = /(?<quote>['"`])(?<text>(?:(?!\k<quote>).)*)\k<quote>/gu

/** A path with a `specimens` folder in it, at the start or after a slash. */
const SPECIMEN_PATH = /(?:^|\/)specimens\//u

/**
 * Lists every quoted path in a registry's source that points into a `specimens/` folder: a specimen registered as
 * an MDX component would be a tag that any page could render.
 *
 * @param registrySource - The text of components.ts.
 * @returns The specimen paths it names, in order.
 */
function specimenPathsIn(registrySource: string): string[] {
  return [...registrySource.matchAll(QUOTED_TEXT)]
    .map((match) => match.groups?.text ?? '')
    .filter((text) => SPECIMEN_PATH.test(text))
}

test("Blume's component registry names no file under specimens/", () => {
  // Arrange
  const registrySource = readFileSync(
    new URL('../../../components.ts', import.meta.url),
    'utf8',
  )

  // Act
  const specimenPaths = specimenPathsIn(registrySource)

  // Assert
  expect(specimenPaths).toEqual([])
})

test('the registry guard catches a specimen named by an import or by a path', () => {
  // Arrange
  const registrySource = [
    "import Overlay from './specimens/drawer/Overlay.astro'",
    'export default defineComponents({',
    '  mdx: { Overlay, Push: "./specimens/drawer/Push.astro", EntryPage },',
    '})',
  ].join('\n')

  // Act
  const specimenPaths = specimenPathsIn(registrySource)

  // Assert
  expect(specimenPaths).toEqual([
    './specimens/drawer/Overlay.astro',
    './specimens/drawer/Push.astro',
  ])
})

/** The tags of one block of a source text: the names at the start of the lines between the block's braces. */
const TAG_LINE = /^\s+(?<tag>[A-Z][A-Za-z]+)\b/gmu

/**
 * Lists the tags a block of a source text names, each at the start of a line of its own.
 *
 * @param source - The source text.
 * @param opening - The line that opens the block, as `mdx: {`.
 * @returns The tags, in the order they are written.
 */
function tagsOfBlock(source: string, opening: string): string[] {
  const start = source.indexOf(opening)
  const block = source.slice(start + opening.length, source.indexOf('}', start))
  return [...block.matchAll(TAG_LINE)].map((match) => match.groups?.tag ?? '')
}

test('every tag the site adds to MDX has a Markdown serializer in the configuration, so that no copy of a page carries a component tag', () => {
  // Arrange
  const registrySource = readFileSync(
    new URL('../../../components.ts', import.meta.url),
    'utf8',
  )
  const configurationSource = readFileSync(
    new URL('../../../blume.config.ts', import.meta.url),
    'utf8',
  )

  // Act
  const tags = tagsOfBlock(registrySource, 'mdx: {')
  const serialized = tagsOfBlock(configurationSource, 'markdownComponents: {')

  // Assert
  expect(tags).toEqual([
    'EntryPage',
    'DecisionPage',
    'HomePage',
    'AtlasAreas',
    'AreaEntries',
    'LicenceLinks',
    'GalleryRows',
    'PickRows',
    'PickPage',
    'AgentAddresses',
    'Changelog',
    'ExhibitionPage',
    'ExhibitionPiece',
    'ExhibitionsIndex',
    'SystemPage',
    'SystemsIndex',
    'DecisionsIndex',
    'VariantsIndex',
    'AToZ',
  ])
  expect(serialized).toEqual(tags)
})
