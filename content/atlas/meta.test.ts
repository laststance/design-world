import { readdirSync } from 'node:fs'

import { expect, test } from 'vitest'

import atlasFolderMeta from './meta.ts'

// A card: protects = the page tree lists the areas in the order of every other list of them (Home, the Atlas index,
// the search dialog's "Browse by area", the Variants filter); fails_when = Blume's own sort (by name, Accessibility
// first) comes back, or an area with an entry is left out of the folder's `pages`; no_claim = how Blume orders the tree
// from `pages` (tests/site/page-tree.spec.ts reads the built tree).
test('the Atlas folder hands Blume the areas that have an entry, in the order of the areas, so that the page tree and every list of areas agree', () => {
  // Arrange
  const meta = atlasFolderMeta()

  // Act
  const orderOfTheAreas = [
    'components',
    'patterns',
    'interactions',
    'layout',
    'typography',
    'color',
    'motion',
    'effects',
    'styles',
    'pages',
    'ux',
    'accessibility',
    'devices',
    'systems',
  ]
  const [first, ...areaPages] = meta.pages
  const positions = areaPages.map((area) => orderOfTheAreas.indexOf(area))

  // Assert
  expect(first).toBe('a-z')
  expect(areaPages.length).toBeGreaterThan(5)
  expect(positions).not.toContain(-1)
  expect(positions).toEqual(
    positions.toSorted((firstIndex, secondIndex) => firstIndex - secondIndex),
  )
  expect(areaPages.slice(0, 4)).toEqual([
    'components',
    'patterns',
    'interactions',
    'layout',
  ])
})

test('every folder of content/atlas that holds an entry is named by the folder’s meta, so that no area with entries stands outside the order the page tree is given', () => {
  // Arrange
  const foldersWithAnEntry = readdirSync(new URL('./', import.meta.url), {
    withFileTypes: true,
  })
    .filter((folder) => folder.isDirectory())
    .filter((folder) =>
      readdirSync(new URL(`./${folder.name}/`, import.meta.url)).some(
        (file) => file.endsWith('.mdx') && file !== 'index.mdx',
      ),
    )
    .map((folder) => folder.name)

  // Act
  // The folder's meta reads the whole catalog, so it is asked for once
  const { pages } = atlasFolderMeta()
  const foldersOutsideTheOrder = foldersWithAnEntry.filter(
    (folder) => !pages.includes(folder),
  )

  // Assert
  expect(foldersWithAnEntry.length).toBeGreaterThan(5)
  expect(foldersOutsideTheOrder).toEqual([])
})

test('leaves the Atlas to the rule of every group of the tree, which is open where the page is in it and closed elsewhere, so that a page outside the Atlas opens on its own group', () => {
  // Arrange
  const meta: Record<string, unknown> = { ...atlasFolderMeta() }

  // Act
  const keys = Object.keys(meta)

  // Assert
  // Only the order of the areas is handed over: a `collapsed` of any value would hold the Atlas open or shut on every page
  expect(keys).toEqual(['pages'])
})
