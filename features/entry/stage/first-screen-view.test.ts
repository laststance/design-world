import { expect, test } from 'vitest'

import type { Entry, Variant } from '../../../lib/catalog.ts'

import { firstScreenStyles, firstScreenView } from './first-screen-view.ts'

/** Drawer as the catalog reads it, with four checks. */
const DRAWER: Entry = {
  id: 'drawer',
  area: 'components',
  address: '/atlas/components/drawer',
  file: 'content/atlas/components/drawer.mdx',
  title: 'Drawer',
  definition: 'A drawer is a panel anchored to an edge of the screen.',
  otherNames: [],
  describedAs: [
    'panel that slides in from the right',
    'slides in from the right',
  ],
  describedAsJa: ['画面に出る部品', '名前を知らない部品'],
  notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
  prompt: 'Open the details in a drawer anchored to the right edge.',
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
  keptBecause: 'The page stays in view but dimmed.',
  prompt: 'Open the details in a drawer from the right that dims the rest.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
  specimen: 'drawer/Overlay.tsx',
  file: 'variants/drawer/drawer--overlay.json',
  hasStill: true,
  hasNarrowStill: true,
  accessibilityTree: '- dialog "Release notes"\n',
}

test('puts each variant on the stage with its copy label, its copy text and its addresses', () => {
  // Arrange
  const variants = [OVERLAY]

  // Act
  const view = firstScreenView(DRAWER, variants)

  // Assert
  expect(view.variants).toEqual([
    {
      id: 'drawer--overlay',
      title: 'Overlay',
      credit: 'Made for this site, November 2026',
      keptBecause: 'The page stays in view but dimmed.',
      prompt: 'Open the details in a drawer from the right that dims the rest.',
      copyLabel: 'Copy prompt for Overlay + 4 checks',
      copyText:
        'Open the details in a drawer from the right that dims the rest.\n\nChecks:\n- Escape closes the drawer.\n- Focus returns to the control that opened the drawer.\n- The drawer has a visible close button with an accessible name.\n- Everything in the drawer can be reached and left with the keyboard alone.',
      copiedAnnouncement: 'Copied the Prompt for Overlay and 4 checks.',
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
    },
  ])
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

test("shows an entry without a shown variant with its own Prompt and 'Copy prompt + n checks'", () => {
  // Arrange
  const variants: Variant[] = []

  // Act
  const view = firstScreenView(DRAWER, variants)

  // Assert
  expect([
    view.variants,
    view.prompt,
    view.copyLabel,
    view.copiedAnnouncement,
  ]).toEqual([
    [],
    'Open the details in a drawer anchored to the right edge.',
    'Copy prompt + 4 checks',
    'Copied the Prompt and 4 checks.',
  ])
})

test('lists every check of an entry with five or fewer, and no link to more', () => {
  // Arrange
  const fiveChecks = {
    ...DRAWER,
    checks: ['One.', 'Two.', 'Three.', 'Four.', 'Five.'],
  }

  // Act
  const view = firstScreenView(fiveChecks, [OVERLAY])

  // Assert
  expect([view.checks, view.checkCount, view.moreChecks]).toEqual([
    ['One.', 'Two.', 'Three.', 'Four.', 'Five.'],
    '5 checks',
    null,
  ])
})

test('lists the first five checks of an entry with six or more, and links the rest in the Check section', () => {
  // Arrange
  const sevenChecks = {
    ...DRAWER,
    checks: ['One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.', 'Seven.'],
  }

  // Act
  const view = firstScreenView(sevenChecks, [OVERLAY])

  // Assert
  expect([view.checks, view.moreChecks, view.checksAddress]).toEqual([
    ['One.', 'Two.', 'Three.', 'Four.', 'Five.'],
    '2 more',
    '#check',
  ])
})

test("puts every check on the clipboard, also those the first screen does not list, with a variant's Prompt and with the entry's", () => {
  // Arrange
  const sevenChecks = {
    ...DRAWER,
    checks: ['One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.', 'Seven.'],
  }
  const allChecks =
    '\n\nChecks:\n- One.\n- Two.\n- Three.\n- Four.\n- Five.\n- Six.\n- Seven.'

  // Act
  const withVariant = firstScreenView(sevenChecks, [OVERLAY])
  const withoutVariant = firstScreenView(sevenChecks, [])

  // Assert
  expect([
    withVariant.variants[0]?.copyText.endsWith(allChecks),
    withoutVariant.copyText.endsWith(allChecks),
  ]).toEqual([true, true])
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
