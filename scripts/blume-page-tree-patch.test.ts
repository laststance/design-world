import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/** Blume's page tree, as installed (with the patch in `scripts/patches/` applied). */
const NAV_TREE = readFileSync(
  new URL(
    '../node_modules/blume/src/components/layout/NavTree.astro',
    import.meta.url,
  ),
  'utf8',
)

/** The markup of a group in the `group` display: from its `<details>` to the end of its `<summary>`. */
const SUMMARY_OF_A_GROUP =
  /<details open=\{open\}>\s*<summary class="blume-nav-summary">(?<summary>[\s\S]*?)<\/summary>/u

// A card: protects = a group of the page tree is one control to the keyboard and to a screen reader, and axe finds no
// interactive element inside another (`nested-interactive`, a serious violation on every page of the site); fails_when =
// Blume's own markup comes back (a link to the group's page inside the summary), as a Blume that the patch no longer
// applies to would write it; no_claim = how the page looks (tests/site/page-tree.spec.ts and the axe specs).
test('a group of Blume’s page tree has no link inside its summary: the summary is one control, which opens and closes the group', () => {
  // Arrange
  const summary = SUMMARY_OF_A_GROUP.exec(NAV_TREE)?.groups?.summary

  // Act
  const linksInTheSummary = [...(summary ?? '').matchAll(/<a[\s>]/gu)]

  // Assert
  // A summary that the pattern did not find would pass on nothing
  expect(summary).toContain('{item.label}')
  expect(linksInTheSummary).toEqual([])
})

test('a group of Blume’s page tree shows its own page as the first row inside the group, named Overview, and not twice where its index page is listed among its children', () => {
  // Arrange
  const group = NAV_TREE.slice(
    NAV_TREE.indexOf('<details open={open}>'),
    NAV_TREE.indexOf('</details>'),
  )

  // Act
  const isRowBeforeChildren =
    group.indexOf('Overview') > 0 &&
    group.indexOf('Overview') < group.indexOf('{!open && fragmentFor(item, id)')
  const skipsAListedIndex = group.includes('child.route === item.route')
  const namesWhoseOverview = group.includes(
    'aria-label={`Overview of ${item.label}`}',
  )

  // Assert
  expect(isRowBeforeChildren).toBe(true)
  expect(skipsAListedIndex).toBe(true)
  // A list of links is read without the summary above it: each row says whose overview it is
  expect(namesWhoseOverview).toBe(true)
})
