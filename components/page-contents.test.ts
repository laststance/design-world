import { expect, test } from 'vitest'

import {
  addressesWithTheirOwnLayout,
  dropsDisclosure,
  mountsActionsAtPageEnd,
} from './page-contents.ts'

// A card per test: protects = the page's first screen is not given to a disclosure that opens on nothing;
// fails_when = the disclosure comes back above the title of a page with no headings; no_claim = the disclosure of a
// page with headings (Blume's own part, which the component renders unchanged).
test('leaves out the "On this page" disclosure of a window below 1280 px when the page lists no heading', () => {
  // Arrange
  const variant = 'mobile'

  // Act
  const isLeftOut = dropsDisclosure(variant, 0)

  // Assert
  expect(isLeftOut).toBe(true)
})

test('keeps the "On this page" disclosure when the page lists a heading', () => {
  // Arrange
  const variant = 'mobile'

  // Act
  const isLeftOut = dropsDisclosure(variant, 1)

  // Assert
  expect(isLeftOut).toBe(false)
})

test('never leaves out the rail of a wide window: it lists headings only when there are some, and holds the actions either way', () => {
  // Arrange
  const variant = 'desktop'

  // Act
  const isLeftOut = dropsDisclosure(variant, 0)

  // Assert
  expect(isLeftOut).toBe(false)
})

// A card: protects = "Copy as Markdown" stays reachable below 1280 px on a page with no headings;
// fails_when = the actions have no mount once their disclosure is gone; no_claim = the look of the actions.
test('gives the end of a documentation page with no headings the mount the page’s actions move into', () => {
  // Arrange
  const entryAddresses = ['/atlas/components/drawer', '/decisions/x']

  // Act
  const hasMount = mountsActionsAtPageEnd(0, '/atlas', entryAddresses)

  // Assert
  expect(hasMount).toBe(true)
})

test('gives a page with headings no mount at its end: its actions ride in its disclosure', () => {
  // Arrange
  const entryAddresses: string[] = []

  // Act
  const hasMount = mountsActionsAtPageEnd(3, '/about', entryAddresses)

  // Assert
  expect(hasMount).toBe(false)
})

// A card: protects = an entry's own "Copy page" stays where its page puts it; fails_when = Blume's script carries
// the entry's actions to a mount at the page's end below 1280 px; no_claim = the entry page's layout.
test('gives an entry page no mount at its end, which would take its own actions from where its page puts them', () => {
  // Arrange
  const pagesWithTheirOwnLayout = ['/atlas/components/drawer']

  // Act
  const hasMount = mountsActionsAtPageEnd(
    0,
    '/atlas/components/drawer',
    pagesWithTheirOwnLayout,
  )

  // Assert
  expect(hasMount).toBe(false)
})

test('lists the address of every kind of page that draws its own actions: an entry, a decision, a pick, an exhibition and a system', () => {
  // Arrange
  const catalog = {
    entries: [{ address: '/atlas/components/drawer' }],
    decisions: [{ address: '/decisions/drawer-over-or-beside' }],
    picks: [{ address: '/galleries/picks/command-palettes' }],
    exhibitions: [{ address: '/exhibitions/easing-twelve-curves' }],
    systems: [{ address: '/systems/primer' }],
  }

  // Act
  const addresses = addressesWithTheirOwnLayout(catalog)

  // Assert
  expect(addresses).toEqual([
    '/atlas/components/drawer',
    '/decisions/drawer-over-or-beside',
    '/galleries/picks/command-palettes',
    '/exhibitions/easing-twelve-curves',
    '/systems/primer',
  ])
})
