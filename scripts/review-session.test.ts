import { expect, test } from 'vitest'

import { ReviewError } from '../lib/review-errors.ts'
import { variantReviewHash } from '../lib/review-hash.ts'

import type { LinkItem, ProjectFiles, VariantItem } from './review-items.ts'
import { outcomeLines, runReview, runTakeDown } from './review-session.ts'
import type { ReviewPorts } from './review-session.ts'

/** The text of Drawer's page: one source to read that nobody has opened. */
const DRAWER_PAGE = [
  '---',
  'title: Drawer',
  'read:',
  '  - source: m3-side-sheets-overview',
  '    lookFor: the two kinds of side sheet',
  '---',
  '',
].join('\n')

/** The link of Drawer's page, as it waits. */
const SIDE_SHEETS_LINK: LinkItem = {
  kind: 'link',
  reviewHash:
    'b0f8639fce77cc097950fa44df7d8726d54fd1dbec7b323dacf8fd07f3b8d08d',
  file: 'content/atlas/components/drawer.mdx',
  list: 'read',
  index: 0,
  page: 'Drawer',
  source: {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
  },
  waits: 'new',
}

/** The text of the Push variant's file: a draft. */
const PUSH_FILE = [
  '{',
  '  "id": "drawer--push",',
  '  "status": "draft",',
  '  "position": 2',
  '}',
  '',
].join('\n')

/** The Push variant, as it waits. */
const PUSH_VARIANT: VariantItem = {
  kind: 'variant',
  reviewHash:
    '4c0d6f0e3a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b',
  file: 'variants/drawer/drawer--push.json',
  id: 'drawer--push',
  title: 'Push',
  entry: 'Drawer',
  address: '/atlas/components/drawer?variant=drawer--push',
  specimen: '/specimens/drawer--push',
  prompt: 'Open the details in a drawer that pushes the list narrower.',
  keptBecause: 'The list stays usable while one row is edited.',
  credit: 'Made for this site, November 2026',
  isRebuild: false,
  checks: ['Escape closes the drawer.', 'Focus returns to the row.'],
  waits: 'new',
}

/**
 * Gives the session a world of its own: the files given, the answers the owner will type in their order, and the
 * rules the accessibility check finds broken; it keeps what the session said, opened and wrote.
 *
 * @param world - The project's files by path, the owner's lines, and the broken rules (none unless given).
 * @returns The ports, with the lines said, the addresses opened and the files as they stand.
 */
function sessionWith(world: {
  readonly files: Readonly<Record<string, string>>
  readonly answers: readonly string[]
  readonly violations?: readonly string[]
}): {
  readonly ports: ReviewPorts
  readonly said: string[]
  readonly opened: string[]
  readonly asked: string[]
  readonly written: string[]
  readonly files: Map<string, string>
} {
  const files = new Map(Object.entries(world.files))
  const said: string[] = []
  const opened: string[] = []
  const asked: string[] = []
  const written: string[] = []
  const answers = [...world.answers]
  return {
    said,
    opened,
    asked,
    written,
    files,
    ports: {
      say: (line): void => {
        said.push(line)
      },
      ask: async (question) => {
        asked.push(question)
        return Promise.resolve(answers.shift() ?? 'q')
      },
      open: (address): void => {
        opened.push(address)
      },
      accessibilityViolations: async () =>
        Promise.resolve(world.violations ?? []),
      read: (file) => files.get(file) ?? null,
      write: (file, text): void => {
        written.push(file)
        files.set(file, text)
      },
      day: '2026-12-03',
      origin: 'http://127.0.0.1:8825',
    },
  }
}

test('the helper shows one link at a time with where it stands and what to look for, opens it, and on the owner’s yes writes today’s date and the hash of what was looked at into that use', async () => {
  // Arrange
  const session = sessionWith({
    files: { 'content/atlas/components/drawer.mdx': DRAWER_PAGE },
    answers: ['y'],
  })

  // Act
  const outcome = await runReview([SIDE_SHEETS_LINK], session.ports)

  // Assert
  expect(session.said).toEqual([
    '',
    '1 of 1',
    'Link on "Drawer" (content/atlas/components/drawer.mdx, read[0])',
    '  Side sheets, Material Design 3',
    '  https://m3.material.io/components/side-sheets/overview',
    '  Look for: the two kinds of side sheet',
    '  Not reviewed yet.',
    "  Written: lastSeen '2026-12-03' in content/atlas/components/drawer.mdx.",
  ])
  expect(session.opened).toEqual([
    'https://m3.material.io/components/side-sheets/overview',
  ])
  expect(session.files.get('content/atlas/components/drawer.mdx')).toBe(
    [
      '---',
      'title: Drawer',
      'read:',
      '  - source: m3-side-sheets-overview',
      '    lookFor: the two kinds of side sheet',
      "    lastSeen: '2026-12-03'",
      '    reviewHash: b0f8639fce77cc097950fa44df7d8726d54fd1dbec7b323dacf8fd07f3b8d08d',
      '---',
      '',
    ].join('\n'),
  )
  expect(outcome).toEqual({
    yes: 1,
    no: 0,
    skipped: 0,
    refused: 0,
    stoppedEarly: false,
  })
})

test('on a no the page stays as it was and the reason is kept with the item; on a skip nothing is written at all', async () => {
  // Arrange
  const session = sessionWith({
    files: { 'content/atlas/components/drawer.mdx': DRAWER_PAGE },
    answers: ['n', 'The page asks to sign in.', 's'],
  })
  const secondLink: LinkItem = {
    ...SIDE_SHEETS_LINK,
    reviewHash:
      '290b89914bda536c9ee16fc3ef4f6fb3b4c65c16cdb32bc752d7c34da30baf62',
    list: 'see',
  }

  // Act
  const outcome = await runReview([SIDE_SHEETS_LINK, secondLink], session.ports)

  // Assert
  expect(session.written).toEqual(['content/review-notes.json'])
  expect(session.files.get('content/atlas/components/drawer.mdx')).toBe(
    DRAWER_PAGE,
  )
  expect(session.files.get('content/review-notes.json')).toBe(
    [
      '{',
      '  "b0f8639fce77cc097950fa44df7d8726d54fd1dbec7b323dacf8fd07f3b8d08d": {',
      '    "item": "content/atlas/components/drawer.mdx, read[0]",',
      '    "day": "2026-12-03",',
      '    "why": "The page asks to sign in."',
      '  }',
      '}',
      '',
    ].join('\n'),
  )
  expect(outcome).toEqual({
    yes: 0,
    no: 1,
    skipped: 1,
    refused: 0,
    stoppedEarly: false,
  })
})

test('a run the owner stops half way keeps each answer already given: the first yes is on disk, and the items after the stop are untouched', async () => {
  // Arrange
  const session = sessionWith({
    files: {
      'content/atlas/components/drawer.mdx': DRAWER_PAGE,
      'variants/drawer/drawer--push.json': PUSH_FILE,
    },
    answers: ['y', 'q'],
  })

  // Act
  const outcome = await runReview(
    [SIDE_SHEETS_LINK, PUSH_VARIANT],
    session.ports,
  )

  // Assert
  expect(session.written).toEqual(['content/atlas/components/drawer.mdx'])
  expect(session.files.get('variants/drawer/drawer--push.json')).toBe(PUSH_FILE)
  expect(session.said.at(-1)).toBe(
    'Stopped. Every answer given so far is written.',
  )
  expect(outcome).toEqual({
    yes: 1,
    no: 0,
    skipped: 0,
    refused: 0,
    stoppedEarly: true,
  })
})

test('a second yes to the same link on the same day leaves the page the same to the letter', async () => {
  // Arrange
  const session = sessionWith({
    files: { 'content/atlas/components/drawer.mdx': DRAWER_PAGE },
    answers: ['y', 'y'],
  })
  await runReview([SIDE_SHEETS_LINK], session.ports)
  const afterTheFirstYes = session.files.get(
    'content/atlas/components/drawer.mdx',
  )

  // Act
  await runReview([SIDE_SHEETS_LINK], session.ports)

  // Assert
  expect(session.files.get('content/atlas/components/drawer.mdx')).toBe(
    [
      '---',
      'title: Drawer',
      'read:',
      '  - source: m3-side-sheets-overview',
      '    lookFor: the two kinds of side sheet',
      "    lastSeen: '2026-12-03'",
      '    reviewHash: b0f8639fce77cc097950fa44df7d8726d54fd1dbec7b323dacf8fd07f3b8d08d',
      '---',
      '',
    ].join('\n'),
  )
  expect(session.files.get('content/atlas/components/drawer.mdx')).toBe(
    afterTheFirstYes,
  )
})

test('the helper opens a draft variant as it runs in the review build, shows its Prompt, why it was kept, its credit and its entry’s checks, and on the owner’s yes marks it checked with its hash and puts its id on the list', async () => {
  // Arrange
  const session = sessionWith({
    files: {
      'variants/drawer/drawer--push.json': PUSH_FILE,
      'content/checked-variants.json': '[]\n',
    },
    answers: ['yes'],
  })

  // Act
  const outcome = await runReview([PUSH_VARIANT], session.ports)

  // Assert
  expect(session.said).toEqual([
    '',
    '1 of 1',
    'Variant "Push" of "Drawer" (variants/drawer/drawer--push.json)',
    '  Prompt: Open the details in a drawer that pushes the list narrower.',
    '  Kept because: The list stays usable while one row is edited.',
    '  Credit: Made for this site, November 2026',
    '  Check:',
    '    - Escape closes the drawer.',
    '    - Focus returns to the row.',
    '  Not reviewed yet.',
    '  Written: "checked" in variants/drawer/drawer--push.json.',
  ])
  expect(session.opened).toEqual([
    'http://127.0.0.1:8825/atlas/components/drawer?variant=drawer--push',
  ])
  expect(session.asked).toEqual([
    'Does it run as its Prompt and its checks say? [y]es / [n]o / [s]kip / [q]uit ',
  ])
  expect(Object.fromEntries(session.files)).toEqual({
    'variants/drawer/drawer--push.json': [
      '{',
      '  "id": "drawer--push",',
      '  "status": "checked",',
      '  "reviewHash": "4c0d6f0e3a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b",',
      '  "position": 2',
      '}',
      '',
    ].join('\n'),
    'content/checked-variants.json': '["drawer--push"]\n',
  })
  expect(outcome).toEqual({
    yes: 1,
    no: 0,
    skipped: 0,
    refused: 0,
    stoppedEarly: false,
  })
})

test('the helper refuses a variant whose accessibility check fails: it names the broken rules, asks nothing, opens nothing and writes nothing', async () => {
  // Arrange
  const session = sessionWith({
    files: {
      'variants/drawer/drawer--push.json': PUSH_FILE,
      'content/checked-variants.json': '[]\n',
    },
    answers: ['y'],
    violations: ['color-contrast', 'button-name'],
  })

  // Act
  const outcome = await runReview([PUSH_VARIANT], session.ports)

  // Assert
  expect(session.said).toEqual([
    '',
    '1 of 1',
    'Variant "Push" of "Drawer" (variants/drawer/drawer--push.json)',
    '  Refused: its accessibility check fails (color-contrast, button-name). Nothing was written: correct the variant, then review it.',
  ])
  expect([session.asked, session.opened, session.written]).toEqual([[], [], []])
  expect(outcome).toEqual({
    yes: 0,
    no: 0,
    skipped: 0,
    refused: 1,
    stoppedEarly: false,
  })
})

test('of a rebuild the helper first asks whether it still shows what the design was kept for and whether its credit says what differs; only two yeses mark it checked', async () => {
  // Arrange
  const rebuild: VariantItem = { ...PUSH_VARIANT, isRebuild: true }
  const files = {
    'variants/drawer/drawer--push.json': PUSH_FILE,
    'content/checked-variants.json': '[]\n',
  }
  const lostWhatItWasKeptFor = sessionWith({ files, answers: ['n', ''] })
  const faithful = sessionWith({ files, answers: ['y', 'y'] })

  // Act
  await runReview([rebuild], lostWhatItWasKeptFor.ports)
  await runReview([rebuild], faithful.ports)

  // Assert
  expect(lostWhatItWasKeptFor.asked).toEqual([
    'It rebuilds a design you liked, corrected to the accessibility floor. Does it still show what it was kept for, and does its credit say what differs from the original? [y]es / [n]o / [s]kip / [q]uit ',
    '  Why not? (Enter to give no reason) ',
  ])
  expect(
    lostWhatItWasKeptFor.files.get('variants/drawer/drawer--push.json'),
  ).toBe(PUSH_FILE)
  expect(faithful.asked).toEqual([
    'It rebuilds a design you liked, corrected to the accessibility floor. Does it still show what it was kept for, and does its credit say what differs from the original? [y]es / [n]o / [s]kip / [q]uit ',
    'Does it run as its Prompt and its checks say? [y]es / [n]o / [s]kip / [q]uit ',
  ])
  expect(faithful.written).toEqual([
    'variants/drawer/drawer--push.json',
    'content/checked-variants.json',
  ])
})

test('a line that is no answer publishes nothing: the helper says which letters it takes and asks again', async () => {
  // Arrange
  const session = sessionWith({
    files: { 'content/atlas/components/drawer.mdx': DRAWER_PAGE },
    answers: ['', 'maybe', 'S'],
  })

  // Act
  const outcome = await runReview([SIDE_SHEETS_LINK], session.ports)

  // Assert
  expect(session.said.slice(-3)).toEqual([
    '  Answer y, n, s or q.',
    '  Answer y, n, s or q.',
    '  Skipped: nothing was written.',
  ])
  expect(session.written).toEqual([])
  expect(outcome.skipped).toBe(1)
})

test('an item the owner said no to before is shown with that answer, and a yes now takes the note away', async () => {
  // Arrange
  const session = sessionWith({
    files: {
      'content/atlas/components/drawer.mdx': DRAWER_PAGE,
      'content/review-notes.json':
        '{\n  "b0f8639fce77cc097950fa44df7d8726d54fd1dbec7b323dacf8fd07f3b8d08d": {\n    "item": "content/atlas/components/drawer.mdx, read[0]",\n    "day": "2026-12-01",\n    "why": "The page asks to sign in."\n  }\n}\n',
    },
    answers: ['y'],
  })

  // Act
  await runReview([SIDE_SHEETS_LINK], session.ports)

  // Assert
  expect(session.said).toContain(
    '  Your answer on 2026-12-01 was no: The page asks to sign in.',
  )
  expect(session.files.get('content/review-notes.json')).toBe('{}\n')
})

/** The JSON of a variant of Drawer made for the site, without its status. */
const VARIANT_TEXT = {
  entry: 'drawer',
  origin: 'original',
  credit: 'Made for this site, November 2026',
  keptBecause: 'The list stays usable while one row is edited.',
  prompt: 'Open the details in a drawer.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
}

/**
 * Gives the frontmatter of a published entry of the Components area.
 *
 * @param title - The entry's title.
 * @param near - The id of the near entry it names.
 * @returns The frontmatter.
 */
function publishedEntry(title: string, near: string): Record<string, unknown> {
  return {
    title,
    description: `${title} is a part of an interface.`,
    type: 'term',
    draft: false,
    area: 'components',
    otherNames: [],
    describedAs: ['thing on the screen', 'on the screen'],
    notTheSameAs: [{ entry: near, difference: 'is another thing' }],
    prompt: `Show it as a ${title.toLowerCase()}.`,
    checks: ['It can be closed.', 'It keeps focus.', 'It has a name.'],
    read: [],
    see: [],
    search: { keywords: ['thing', 'screen'] },
  }
}

/** The frontmatter of a published decision that compares the Overlay and the Push variant. */
const DECISION = {
  title: 'A drawer over the page or beside it?',
  description:
    'An overlay drawer takes the page away and a push drawer leaves it in use.',
  type: 'decision',
  draft: false,
  question: 'Does the page behind the drawer stay usable while it is open?',
  variants: [
    { id: 'drawer--overlay', chooseWhen: 'The details are one task.' },
    { id: 'drawer--push', chooseWhen: 'The reader goes back and forth.' },
  ],
  read: ['one', 'two', 'three', 'four'].map((id) => ({
    source: `source-${id}`,
    lookFor: 'what the page says of drawers',
  })),
  checks: [
    'Escape closes the drawer.',
    'Focus returns to the row that opened the drawer.',
    'The drawer has a visible close button.',
    'No part of the list lies under the drawer.',
    'The list keeps its place.',
    'The drawer has a name.',
  ],
}

/**
 * Gives a project with Drawer and Modal published, the Overlay and the Push variant checked, and a published decision
 * that compares the two.
 *
 * @returns The project's files, as the catalog's reader gives them.
 */
function publishedProject(): ProjectFiles {
  const overlay = { ...VARIANT_TEXT, id: 'drawer--overlay', title: 'Overlay' }
  const push = { ...VARIANT_TEXT, id: 'drawer--push', title: 'Push' }
  return {
    contentFiles: [
      { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
      {
        path: 'content/atlas/components/index.mdx',
        frontmatter: { title: 'Components' },
      },
      {
        path: 'content/atlas/components/drawer.mdx',
        frontmatter: publishedEntry('Drawer', 'modal'),
      },
      {
        path: 'content/atlas/components/modal.mdx',
        frontmatter: publishedEntry('Modal', 'drawer'),
      },
      {
        path: 'content/decisions/drawer-over-or-beside.mdx',
        frontmatter: DECISION,
      },
    ],
    sourceFiles: ['one', 'two', 'three', 'four'].map((id) => ({
      path: `content/sources/source-${id}.yaml`,
      data: {
        title: `Source ${id}`,
        url: `https://example.org/${id}`,
        publisher: 'Example',
        kind: 'Guidelines',
      },
    })),
    variantFiles: [overlay, push].map((data) => ({
      path: `variants/drawer/${data.id}.json`,
      data: {
        ...data,
        status: 'checked',
        reviewHash: variantReviewHash({ data, code: '' }),
      },
      ownCode: '',
    })),
    checkedVariantsFile: {
      path: 'content/checked-variants.json',
      data: ['drawer--overlay', 'drawer--push'],
    },
  }
}

test('the take-down names every file it makes a draft again, and on the owner’s yes writes the variant and the published decision that compares it in one step', async () => {
  // Arrange
  const session = sessionWith({
    files: {
      'variants/drawer/drawer--push.json':
        '{\n  "id": "drawer--push",\n  "status": "checked",\n  "reviewHash": "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2"\n}\n',
      'content/decisions/drawer-over-or-beside.mdx':
        '---\ntitle: A drawer over the page or beside it?\ndraft: false\n---\n',
    },
    answers: ['y'],
  })

  // Act
  const written = await runTakeDown(
    publishedProject(),
    'drawer--push',
    session.ports,
  )

  // Assert
  expect(session.said).toEqual([
    'Taking drawer--push down makes these drafts again:',
    '  variants/drawer/drawer--push.json',
    '  content/decisions/drawer-over-or-beside.mdx',
    'Written. Commit and merge it: the public site loses the variant with the next production build.',
  ])
  expect(written).toEqual([
    'variants/drawer/drawer--push.json',
    'content/decisions/drawer-over-or-beside.mdx',
  ])
  expect(Object.fromEntries(session.files)).toEqual({
    'variants/drawer/drawer--push.json':
      '{\n  "id": "drawer--push",\n  "status": "draft"\n}\n',
    'content/decisions/drawer-over-or-beside.mdx':
      '---\ntitle: A drawer over the page or beside it?\ndraft: true\n---\n',
  })
})

test('a take-down the owner does not confirm changes nothing, and one of a variant that does not exist stops before it asks', async () => {
  // Arrange
  const files = {
    'variants/drawer/drawer--push.json':
      '{\n  "id": "drawer--push",\n  "status": "checked",\n  "reviewHash": "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2"\n}\n',
    'content/decisions/drawer-over-or-beside.mdx':
      '---\ntitle: A drawer over the page or beside it?\ndraft: false\n---\n',
  }
  const notConfirmed = sessionWith({ files, answers: ['n'] })
  const unknownVariant = sessionWith({ files, answers: ['y'] })

  // Act
  const written = await runTakeDown(
    publishedProject(),
    'drawer--push',
    notConfirmed.ports,
  )
  const failure = await runTakeDown(
    publishedProject(),
    'drawer--dimmed',
    unknownVariant.ports,
  ).catch((error: unknown) =>
    error instanceof ReviewError ? error.code : null,
  )

  // Assert
  expect([written, notConfirmed.written, notConfirmed.said.at(-1)]).toEqual([
    [],
    [],
    'Nothing was changed.',
  ])
  expect([failure, unknownVariant.asked, unknownVariant.written]).toEqual([
    'DW2003',
    [],
    [],
  ])
})

test('the helper ends by saying how many items got each answer and what to do with what it wrote; a session with no yes says that nothing was published', () => {
  // Arrange
  const outcomes = [
    { yes: 3, no: 1, skipped: 2, refused: 0, stoppedEarly: false },
    { yes: 0, no: 1, skipped: 0, refused: 2, stoppedEarly: true },
  ]

  // Act
  const lines = outcomes.map((outcome) => outcomeLines(outcome))

  // Assert
  expect(lines).toEqual([
    [
      '',
      'Done: 3 yes, 1 no, 2 skipped, 0 refused.',
      'Look at what was written (git diff), then commit it: a merge to main publishes it.',
    ],
    [
      '',
      'Stopped: 0 yes, 1 no, 0 skipped, 2 refused.',
      'Nothing was published.',
    ],
  ])
})
