import { expect, test } from 'vitest'

import { useReviewHash, variantReviewHash } from '../lib/review-hash.ts'

import type { ProjectFiles } from './review-items.ts'
import { reviewSummary } from './review-summary.ts'

/** The day the summaries below are made on. */
const TODAY = new Date('2026-12-03T09:00:00Z')

/** The address of the one source the pages below use. */
const SIDE_SHEETS = 'https://m3.material.io/components/side-sheets/overview'

/**
 * Gives the frontmatter of an entry of an area, with one near entry and the sources given.
 *
 * @param entry - The entry's title, area and near entry, whether it is a draft, its kinds of site and its sources.
 * @returns The frontmatter.
 */
function entryPage(entry: {
  readonly title: string
  readonly area: string
  readonly near: string
  readonly draft: boolean
  readonly siteKinds?: readonly string[]
  readonly read?: readonly object[]
}): Record<string, unknown> {
  return {
    title: entry.title,
    description: `${entry.title} is a part of an interface.`,
    type: 'term',
    draft: entry.draft,
    area: entry.area,
    otherNames: [],
    describedAs: ['thing on the screen', 'on the screen'],
    notTheSameAs: [{ entry: entry.near, difference: 'is another thing' }],
    prompt: `Show it as a ${entry.title.toLowerCase()}.`,
    checks: ['It can be closed.', 'It keeps focus.', 'It has a name.'],
    read: entry.read ?? [],
    see: [],
    siteKinds: entry.siteKinds,
    search: { keywords: ['thing', 'screen'] },
  }
}

/** The JSON of a draft variant of Drawer made for the site. */
const PUSH = {
  id: 'drawer--push',
  entry: 'drawer',
  title: 'Push',
  origin: 'original',
  credit: 'Made for this site, November 2026',
  keptBecause: 'The list stays usable while one row is edited.',
  prompt: 'Open the details in a drawer that pushes the list narrower.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
  status: 'draft',
}

/** A use of the one source that nobody has opened. */
const NEW_USE = {
  source: 'm3-side-sheets-overview',
  lookFor: 'the two kinds of side sheet',
}

/**
 * Gives a project of three entries in two areas (Drawer and Modal in Components, Easing in Motion), with the variants
 * given.
 *
 * @param pages - The frontmatter of the three entries.
 * @param variantData - The JSON of each variant of Drawer.
 * @returns The project's files, as the catalog's reader gives them.
 */
function projectOf(
  pages: {
    readonly drawer: Record<string, unknown>
    readonly modal: Record<string, unknown>
    readonly easing: Record<string, unknown>
  },
  variantData: readonly ({ readonly id: string } & Readonly<
    Record<string, unknown>
  >)[],
): ProjectFiles {
  return {
    contentFiles: [
      { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
      {
        path: 'content/atlas/components/index.mdx',
        frontmatter: { title: 'Components' },
      },
      {
        path: 'content/atlas/motion/index.mdx',
        frontmatter: { title: 'Motion' },
      },
      {
        path: 'content/atlas/components/drawer.mdx',
        frontmatter: pages.drawer,
      },
      { path: 'content/atlas/components/modal.mdx', frontmatter: pages.modal },
      { path: 'content/atlas/motion/easing.mdx', frontmatter: pages.easing },
    ],
    sourceFiles: [
      {
        path: 'content/sources/m3-side-sheets-overview.yaml',
        data: {
          title: 'Side sheets',
          url: SIDE_SHEETS,
          publisher: 'Material Design 3',
          kind: 'Guidelines',
        },
      },
    ],
    variantFiles: variantData.map((data) => ({
      path: `variants/drawer/${data.id}.json`,
      data,
      ownCode: '',
    })),
    checkedVariantsFile: {
      path: 'content/checked-variants.json',
      data: variantData.map(({ id }) => id),
    },
  }
}

test('the summary opens with the links, variants and entries that wait, then gives each area its published entries against its v1 floor (100, 30, 18, none for Systems) with what waits there', () => {
  // Arrange
  const files = projectOf(
    {
      drawer: entryPage({
        title: 'Drawer',
        area: 'components',
        near: 'modal',
        draft: true,
        read: [NEW_USE, { ...NEW_USE, lookFor: 'when a side sheet is modal' }],
      }),
      modal: entryPage({
        title: 'Modal',
        area: 'components',
        near: 'drawer',
        draft: false,
      }),
      easing: entryPage({
        title: 'Easing',
        area: 'motion',
        near: 'drawer',
        draft: true,
        read: [NEW_USE],
      }),
    },
    [PUSH],
  )

  // Act
  const summary = reviewSummary(files, TODAY)

  // Assert
  expect(summary.slice(0, 16)).toEqual([
    '3 links, 1 variant and 2 entries wait.',
    '',
    'By area, the published entries against the v1 floor, and what waits there:',
    '  Components has 1 of 100: 2 links, 1 variant and 1 entry wait.',
    '  Patterns has 0 of 18: nothing waits.',
    '  Layout has 0 of 30: nothing waits.',
    '  Typography has 0 of 18: nothing waits.',
    '  Color has 0 of 18: nothing waits.',
    '  Motion has 0 of 18: 1 link, 0 variants and 1 entry wait.',
    '  Effects has 0 of 18: nothing waits.',
    '  Styles has 0 of 18: nothing waits.',
    '  Pages has 0 of 18: nothing waits.',
    '  UX has 0 of 18: nothing waits.',
    '  Accessibility has 0 of 18: nothing waits.',
    '  Systems holds system pages and has no floor: nothing waits.',
    '  Decisions: 0 links and 0 draft decisions wait.',
  ])
})

test('the summary counts, for each of the six kinds of site, the published entries and the checked variants tagged with it against the floor of ten; a draft counts for no kind', () => {
  // Arrange
  const checkedPush = {
    ...PUSH,
    siteKinds: ['product-app', 'documentation'],
    status: 'checked',
    reviewHash: variantReviewHash({
      data: { ...PUSH, siteKinds: ['product-app', 'documentation'] },
      code: '',
    }),
  }
  const files = projectOf(
    {
      drawer: entryPage({
        title: 'Drawer',
        area: 'components',
        near: 'modal',
        draft: false,
        siteKinds: ['product-app', 'shop'],
      }),
      modal: entryPage({
        title: 'Modal',
        area: 'components',
        near: 'drawer',
        draft: true,
        siteKinds: ['editorial'],
      }),
      easing: entryPage({
        title: 'Easing',
        area: 'motion',
        near: 'drawer',
        draft: false,
        siteKinds: ['shop'],
      }),
    },
    [checkedPush, { ...PUSH, id: 'drawer--inline', siteKinds: ['portfolio'] }],
  )

  // Act
  const summary = reviewSummary(files, TODAY)

  // Assert
  expect(summary.slice(-7)).toEqual([
    'By kind of site, the published entries and variants against the v1 floor of 10:',
    '  Product app has 2 of 10.',
    '  Marketing site has 0 of 10.',
    '  Shop has 2 of 10.',
    '  Editorial has 0 of 10.',
    '  Portfolio has 0 of 10.',
    '  Documentation has 1 of 10.',
  ])
})

test('the summary says what was reviewed before and waits again: the links and variants that changed since their review, and the links last seen over 180 days ago', () => {
  // Arrange
  const reviewedPush = {
    ...PUSH,
    status: 'checked',
    reviewHash: variantReviewHash({ data: PUSH, code: 'as it was reviewed' }),
  }
  const files = projectOf(
    {
      drawer: entryPage({
        title: 'Drawer',
        area: 'components',
        near: 'modal',
        draft: false,
        read: [
          {
            ...NEW_USE,
            lastSeen: '2026-03-01',
            reviewHash: useReviewHash({
              url: SIDE_SHEETS,
              lookFor: 'the two kinds of side sheet',
            }),
          },
          {
            source: 'm3-side-sheets-overview',
            lookFor: 'when a side sheet is modal',
            lastSeen: '2026-11-24',
            reviewHash: useReviewHash({
              url: SIDE_SHEETS,
              lookFor: 'when a side sheet blocks the page',
            }),
          },
        ],
      }),
      modal: entryPage({
        title: 'Modal',
        area: 'components',
        near: 'drawer',
        draft: false,
      }),
      easing: entryPage({
        title: 'Easing',
        area: 'motion',
        near: 'drawer',
        draft: false,
      }),
    },
    [reviewedPush],
  )

  // Act
  const summary = reviewSummary(files, TODAY)

  // Assert
  expect(summary.slice(0, 2)).toEqual([
    '2 links, 1 variant and 0 entries wait.',
    'Reviewed before and waiting again: 1 link and 1 variant changed since the review, and 1 link last seen over 180 days ago.',
  ])
})

test('a project where everything is reviewed says that nothing waits, in the first line and for every area', () => {
  // Arrange
  const files = projectOf(
    {
      drawer: entryPage({
        title: 'Drawer',
        area: 'components',
        near: 'modal',
        draft: false,
      }),
      modal: entryPage({
        title: 'Modal',
        area: 'components',
        near: 'drawer',
        draft: false,
      }),
      easing: entryPage({
        title: 'Easing',
        area: 'motion',
        near: 'drawer',
        draft: false,
      }),
    },
    [],
  )

  // Act
  const summary = reviewSummary(files, TODAY)

  // Assert
  expect([summary[0], summary[3], summary[8]]).toEqual([
    'Nothing waits.',
    '  Components has 2 of 100: nothing waits.',
    '  Motion has 1 of 18: nothing waits.',
  ])
})
