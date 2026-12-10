import { expect, test } from 'vitest'

import type { Entry, Variant } from '../../../lib/catalog.ts'

import { firstScreenStyles, firstScreenView } from './first-screen-view.ts'

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** Drawer as the catalog reads it, with four checks. */
const DRAWER: Entry = {
  id: 'drawer',
  area: 'components',
  address: '/atlas/components/drawer',
  file: 'content/atlas/components/drawer.mdx',
  title: 'Drawer',
  definition: 'A drawer is a panel anchored to an edge of the screen.',
  otherNames: [],
  namesJa: [],
  describedAs: [
    'panel that slides in from the right',
    'slides in from the right',
  ],
  describedAsJa: ['画面に出る部品', '名前を知らない部品'],
  notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
  usedFor: DRAWER_USED_FOR,
  checks: [
    'Escape closes the drawer.',
    'Focus returns to the control that opened the drawer.',
    'The drawer has a visible close button with an accessible name.',
    'Everything in the drawer can be reached and left with the keyboard alone.',
  ],
  read: [],
  see: [],
}

/** Overlay as the catalog reads it, with its still and its tree. */
const OVERLAY: Variant = {
  id: 'drawer--overlay',
  entry: 'drawer',
  title: 'Overlay',
  origin: 'original',
  credit: 'Made for this site, November 2026',
  added: '2026-12-05',
  keptBecause: 'The page stays in view but dimmed.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
  specimen: 'drawer/Overlay.tsx',
  file: 'variants/drawer/drawer--overlay.json',
  hasStill: true,
  hasNarrowStill: true,
  accessibilityTree: '- dialog "Release notes"\n',
}

test('puts each variant on the stage with its still, its specimen and the words that name them', () => {
  // Arrange
  const variants = [OVERLAY]

  // Act
  const view = firstScreenView(DRAWER, variants)

  // Assert
  expect(view.variants).toEqual([
    {
      id: 'drawer--overlay',
      title: 'Overlay',
      stillAddress: '/stills/drawer--overlay.png',
      narrowStill: {
        address: '/stills/drawer--overlay.narrow.png',
        window: { widthPx: 342, heightPx: 576 },
      },
      stillDescription: 'Drawer, the Overlay variant, in its open state',
      specimenAddress: '/specimens/drawer--overlay',
      frameTitle: 'Drawer, the Overlay variant, running',
      accessibilityTree: '- dialog "Release notes"\n',
      window: { widthPx: 1024, heightPx: 576 },
      movesByItself: false,
      choice: null,
    },
  ])
})

// protects=the stage's tab of a trial's variant says whether the product chose it, and the bar links the page of every
// variant (#479, #488); fails_when=the view leaves a trial's choice out, gives a variant from no trial one, or the bar's
// link leads anywhere but the Variants index; no_claim=how the bar draws them, which StageBar.test.tsx reads
test("gives each variant on the stage its trial's choice, and the stage the address of the page of every variant", () => {
  // Arrange
  const chosen: Variant = {
    ...OVERLAY,
    id: 'drawer--rail',
    origin: 'trial',
    chosen: true,
  }

  // Act
  const view = firstScreenView(DRAWER, [OVERLAY, chosen])

  // Assert
  expect([
    view.variants.map((variant) => variant.choice),
    view.allVariantsAddress,
  ]).toEqual([[null, 'Chosen in the product'], '/variants'])
})

test('gives a variant without a still no picture address', () => {
  // Arrange
  const variants = [{ ...OVERLAY, hasStill: false, hasNarrowStill: false }]

  // Act
  const view = firstScreenView(DRAWER, variants)

  // Assert
  expect([
    view.variants[0]?.stillAddress,
    view.variants[0]?.narrowStill,
  ]).toEqual([null, null])
})

test('shows what an entry is used for, with or without a shown variant', () => {
  // Arrange
  const withVariant = firstScreenView(DRAWER, [OVERLAY])
  const withoutVariant = firstScreenView(DRAWER, [])

  // Act
  const shown = [withVariant.usedFor, withoutVariant.usedFor]

  // Assert
  expect(shown).toEqual([
    'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
    'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
  ])
})

test('lists every check of an entry, five of five and seven of seven, since the first screen is the one place a page says them', () => {
  // Arrange
  const fiveChecks = {
    ...DRAWER,
    checks: ['One.', 'Two.', 'Three.', 'Four.', 'Five.'],
  }
  const sevenChecks = {
    ...DRAWER,
    checks: ['One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.', 'Seven.'],
  }

  // Act
  const five = firstScreenView(fiveChecks, [OVERLAY])
  const seven = firstScreenView(sevenChecks, [OVERLAY])

  // Assert
  expect([
    [five.checks.length, five.checkCount],
    [seven.checks.length, seven.checkCount],
  ]).toEqual([
    [5, '5 checks'],
    [7, '7 checks'],
  ])
})

test("writes the rules that show the address's variant for the stage's variants, and none without variants", () => {
  // Arrange
  const withVariants = firstScreenView(DRAWER, [OVERLAY])
  const withoutVariants = firstScreenView(DRAWER, [])

  // Act
  const styles = [
    firstScreenStyles(withVariants),
    firstScreenStyles(withoutVariants),
  ]

  // Assert
  expect([styles[0]?.split('\n').length, styles[1]]).toEqual([8, ''])
})
