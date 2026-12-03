import { expect, onTestFinished, test, vi } from 'vitest'

import {
  AREA_IDS,
  AREA_LABELS,
  DECISION_PAGE,
  ENTRY_ID,
  SITE_KIND_IDS,
  SITE_KIND_LABELS,
  isNotLaterThanTomorrow,
  SOURCE_FILE,
  SOURCE_USE,
  TERM_PAGE,
  VARIANT,
  VARIANT_ID,
} from './schemas.ts'

/** A hash as the review helper records one: 64 characters of 0-9 and a-f. */
const A_REVIEW_HASH =
  '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2'

test('accepts a lastSeen of today', () => {
  // Arrange
  const now = new Date('2026-11-30T15:00:00Z')

  // Act
  const isAccepted = isNotLaterThanTomorrow('2026-11-30', now)

  // Assert
  expect(isAccepted).toBe(true)
})

test('accepts a lastSeen of tomorrow, the owner being nine hours ahead of the build', () => {
  // Arrange
  const now = new Date('2026-11-30T15:00:00Z')

  // Act
  const isAccepted = isNotLaterThanTomorrow('2026-12-01', now)

  // Assert
  expect(isAccepted).toBe(true)
})

test('refuses a lastSeen of the day after tomorrow', () => {
  // Arrange
  const now = new Date('2026-11-30T15:00:00Z')

  // Act
  const isAccepted = isNotLaterThanTomorrow('2026-12-02', now)

  // Assert
  expect(isAccepted).toBe(false)
})

test('gives a build pinned at a moment the same verdict on a lastSeen on any day its machine runs it, from that moment and not from the clock', () => {
  // Arrange
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', '2026-12-10T12:00:00.000Z')
  vi.useFakeTimers({ toFake: ['Date'] })
  onTestFinished(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    reviewHash: A_REVIEW_HASH,
  }
  const machineDays = ['2026-12-08T12:00:00.000Z', '2026-12-13T12:00:00.000Z']

  // Act
  const verdicts = machineDays.map((machineDay) => {
    vi.setSystemTime(new Date(machineDay))
    return ['2026-12-10', '2026-12-11', '2026-12-12'].map(
      (lastSeen) => SOURCE_USE.safeParse({ ...use, lastSeen }).success,
    )
  })

  // Assert
  // The day of the moment and the next one pass, the day after that fails, whichever day the machine says
  expect(verdicts).toEqual([
    [true, true, false],
    [true, true, false],
  ])
})

test('accepts an entry frontmatter with every key', () => {
  // Arrange
  const frontmatter = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: ['side panel'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [
      {
        source: 'm3-side-sheets-overview',
        lookFor: 'the two kinds of side sheet',
      },
    ],
    see: [],
    search: { keywords: ['side panel', 'slides', 'right'] },
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(result.success).toBe(true)
})

test('refuses an entry frontmatter without a Prompt, naming the key', () => {
  // Arrange
  const frontmatter = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([['prompt']])
})

test('refuses an entry with fewer than three checks', () => {
  // Arrange
  const frontmatter = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.'],
    read: [],
    see: [],
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([['checks']])
})

test('refuses an entry that writes the same check twice, naming the place of the second', () => {
  // Arrange
  const frontmatter = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer.',
    checks: [
      'Escape closes it.',
      'Focus returns.',
      'It has a close button.',
      'Escape closes it.',
    ],
    read: [],
    see: [],
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [
      ['checks', 3],
      'repeats the check "Escape closes it.": write each check once.',
    ],
  ])
})

test('refuses an entry that names no near entry, or more than three', () => {
  // Arrange
  const near = { entry: 'modal', difference: 'blocks the page' }
  const withNoNearEntry = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }
  const withFourNearEntries = {
    ...withNoNearEntry,
    notTheSameAs: [near, near, near, near],
  }

  // Act
  const results = [withNoNearEntry, withFourNearEntries].map(
    (frontmatter) => TERM_PAGE.safeParse(frontmatter).success,
  )

  // Assert
  expect(results).toEqual([false, false])
})

test('refuses an entry described by one phrase, or by six, naming the key and how many belong there: two to five ways people describe the thing before they know its name', () => {
  // Arrange
  const describedByTwo = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'sidebar that opens over the page',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }
  const describedByOne = {
    ...describedByTwo,
    describedAs: ['panel that slides in from the right'],
  }
  const describedByFive = {
    ...describedByTwo,
    describedAs: [
      'panel that slides in from the right',
      'sidebar that opens over the page',
      'details panel beside a list',
      'sheet from the edge of the screen',
      'settings panel that covers part of the page',
    ],
  }
  const describedBySix = {
    ...describedByTwo,
    describedAs: [
      'panel that slides in from the right',
      'sidebar that opens over the page',
      'details panel beside a list',
      'sheet from the edge of the screen',
      'settings panel that covers part of the page',
      'menu that comes in from the side',
    ],
  }

  // Act
  const problems = [
    describedByOne,
    describedByTwo,
    describedByFive,
    describedBySix,
  ].map(
    (frontmatter) =>
      TERM_PAGE.safeParse(frontmatter).error?.issues.map(
        (issue) => `${issue.path.join('.')}: ${issue.message}`,
      ) ?? [],
  )

  // Assert
  expect(problems).toEqual([
    [
      'describedAs: Write two to five phrases: the ways people describe the thing before they know its name.',
    ],
    [],
    [],
    [
      'describedAs: Write two to five phrases: the ways people describe the thing before they know its name.',
    ],
  ])
})

test('the Atlas has twelve areas, each by the id of its folder and the name its pages show', () => {
  // Arrange
  const areaIds = AREA_IDS

  // Act
  const areas = areaIds.map((area) => `${area}: ${AREA_LABELS[area]}`)

  // Assert
  expect(areas).toEqual([
    'components: Components',
    'patterns: Patterns',
    'layout: Layout',
    'typography: Typography',
    'color: Color',
    'motion: Motion',
    'effects: Effects',
    'styles: Styles',
    'pages: Pages',
    'ux: UX',
    'accessibility: Accessibility',
    'systems: Systems',
  ])
})

test('refuses an area outside the twelve', () => {
  // Arrange
  const frontmatter = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    draft: true,
    area: 'widgets',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([['area']])
})

test('accepts a source file with its address, title, publisher and kind', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
  }

  // Act
  const result = SOURCE_FILE.safeParse(source)

  // Assert
  expect(result.success).toBe(true)
})

test('refuses a source file that lacks its address, its title, its publisher or its kind, naming each', () => {
  // Arrange
  const source = {}

  // Act
  const result = SOURCE_FILE.safeParse(source)

  // Assert
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([
    ['title'],
    ['url'],
    ['publisher'],
    ['kind'],
  ])
})

test('refuses in a source file what belongs to one use of the source: what to look for there, and when the owner last saw it', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2026-11-24',
  }

  // Act
  const result = SOURCE_FILE.safeParse(source)

  // Assert
  expect(
    result.error?.issues.map((issue) =>
      issue.code === 'unrecognized_keys' ? issue.keys : issue.code,
    ),
  ).toEqual([['lookFor', 'lastSeen']])
})

test('accepts a use of a source that says what to look for, with the day the owner last saw it or without', () => {
  // Arrange
  const uses = [
    {
      source: 'm3-side-sheets-overview',
      lookFor: 'the two kinds of side sheet',
    },
    {
      source: 'm3-side-sheets-overview',
      lookFor: 'the two kinds of side sheet',
      lastSeen: '2026-11-24',
      reviewHash: A_REVIEW_HASH,
    },
  ]

  // Act
  const verdicts = uses.map((use) => SOURCE_USE.safeParse(use).success)

  // Assert
  expect(verdicts).toEqual([true, true])
})

test('refuses a use of a source that does not say what to look for, naming the key', () => {
  // Arrange
  const use = { source: 'm3-side-sheets-overview' }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([['lookFor']])
})

test('refuses in a use what belongs to the source itself, as its title written again', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    title: 'Side sheets',
  }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(
    result.error?.issues.map((issue) =>
      issue.code === 'unrecognized_keys' ? issue.keys : issue.code,
    ),
  ).toEqual([['title']])
})

test('refuses a use that names its source by anything but the name of its file', () => {
  // Arrange
  const sources = [
    'https://m3.material.io/components/side-sheets/overview',
    'Side sheets',
    'm3_side_sheets',
    'm3-side-sheets-overview',
  ]

  // Act
  const verdicts = sources.map(
    (source) =>
      SOURCE_USE.safeParse({ source, lookFor: 'the two kinds of side sheet' })
        .success,
  )

  // Assert
  expect(verdicts).toEqual([false, false, false, true])
})

test('refuses a source address that is not on the web', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'ftp://m3.material.io/side-sheets',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
  }

  // Act
  const result = SOURCE_FILE.safeParse(source)

  // Assert
  expect(result.error?.issues.map((issue) => issue.message)).toEqual([
    'Give the full address, starting with https:// or http://.',
  ])
})

test('refuses a lastSeen that YAML read as a date, asking for a quoted day', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    lastSeen: new Date('2026-11-24T00:00:00Z'),
  }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(result.error?.issues.map((issue) => issue.message)).toEqual([
    'Write lastSeen as a quoted YYYY-MM-DD day.',
  ])
})

test('refuses a lastSeen that is no day of the calendar', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2026-02-30',
  }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(result.success).toBe(false)
})

test('refuses a lastSeen far in the future', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2999-01-01',
    reviewHash: A_REVIEW_HASH,
  }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(result.error?.issues.map((issue) => issue.message)).toEqual([
    'is "2999-01-01", a day later than tomorrow (UTC): write the day the source was last opened.',
  ])
})

test('accepts a lastSeen in the past', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2020-01-01',
    reviewHash: A_REVIEW_HASH,
  }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(result.success).toBe(true)
})

test('refuses an entry id that Blume would read as an ordering prefix', () => {
  // Arrange
  const ids = ['01-drawer', 'Drawer', 'side--panel', 'drawer', 'side-panel']

  // Act
  const results = ids.map((id) => ENTRY_ID.safeParse(id).success)

  // Assert
  expect(results).toEqual([false, false, false, true, true])
})

test('requires a variant id to join its entry id and a slug with two hyphens', () => {
  // Arrange
  const ids = [
    'drawer--overlay',
    'drawer-overlay',
    'drawer--',
    'side-panel--push',
  ]

  // Act
  const results = ids.map((id) => VARIANT_ID.safeParse(id).success)

  // Assert
  expect(results).toEqual([true, false, false, true])
})

test('accepts a variant with every key', () => {
  // Arrange
  const variant = {
    id: 'drawer--overlay',
    entry: 'drawer',
    title: 'Overlay',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The page stays in view but dimmed.',
    prompt: 'Open the details in a drawer from the right.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(result.success).toBe(true)
})

test('refuses an unknown key in a variant', () => {
  // Arrange
  const variant = {
    id: 'drawer--overlay',
    entry: 'drawer',
    title: 'Overlay',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The page stays in view but dimmed.',
    prompt: 'Open the details in a drawer from the right.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
    order: 1,
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(result.error?.issues.map((issue) => issue.code)).toEqual([
    'unrecognized_keys',
  ])
})

test('refuses a still state that no specimen can start in, naming the two it can', () => {
  // Arrange
  const variant = {
    id: 'drawer--overlay',
    entry: 'drawer',
    title: 'Overlay',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The page stays in view but dimmed.',
    prompt: 'Open the details in a drawer from the right.',
    platform: 'web',
    movesByItself: false,
    stillState: 'Closed',
    status: 'draft',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [
      ['stillState'],
      'names no state a specimen can start in: write "open" or "closed".',
    ],
  ])
})

test('accepts chosen on a variant from a trial', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'trial',
    credit: 'Trial, November 2026',
    keptBecause: 'The list stays readable.',
    prompt: 'Open the details in a drawer that pushes the list.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
    chosen: true,
    sourceHash:
      '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(result.success).toBe(true)
})

test('a find or a trial names the capture or the session it came from by its hash: one without it is refused, naming the key and the origin', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    credit: 'Seen in a mail application, November 2026',
    keptBecause: 'The list stays readable.',
    prompt: 'Open the details in a drawer that pushes the list.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  }

  // Act
  const issues = ['found', 'trial'].map((origin) =>
    VARIANT.safeParse({ ...variant, origin }).error?.issues.map((issue) => [
      issue.path,
      issue.message,
    ]),
  )

  // Assert
  expect(issues).toEqual([
    [
      [
        ['sourceHash'],
        'is missing, and the variant\'s origin is "found": a find or a trial names the capture or the session it came from by its SHA-256, 64 characters of 0-9 and a-f.',
      ],
    ],
    [
      [
        ['sourceHash'],
        'is missing, and the variant\'s origin is "trial": a find or a trial names the capture or the session it came from by its SHA-256, 64 characters of 0-9 and a-f.',
      ],
    ],
  ])
})

test('refuses the hash of a source on a variant made for this site, which came from none', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable.',
    prompt: 'Open the details in a drawer that pushes the list.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
    sourceHash:
      '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [
      ['sourceHash'],
      'is set, but the variant\'s origin is "original": only a find or a trial came from a source to name. Remove sourceHash.',
    ],
  ])
})

test('refuses a hash of a source that is no SHA-256, saying how one is written', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'found',
    credit: 'Seen in a mail application, November 2026',
    keptBecause: 'The list stays readable.',
    prompt: 'Open the details in a drawer that pushes the list.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
    sourceHash: 'captures/mail-drawer.png',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [
      ['sourceHash'],
      'Write the SHA-256 of the capture or the session, 64 characters of 0-9 and a-f: never its name or its path.',
    ],
  ])
})

test('refuses chosen on a variant that is not from a trial', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable.',
    prompt: 'Open the details in a drawer that pushes the list.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
    chosen: true,
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [
      ['chosen'],
      'is set, but the variant\'s origin is "original": only a variant from a trial says whether it was chosen. Remove chosen.',
    ],
  ])
})

test('refuses a variant id that does not start with its entry id', () => {
  // Arrange
  const variant = {
    id: 'modal--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable.',
    prompt: 'Open the details in a drawer that pushes the list.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([['id']])
})

test('quotes both the id and the entry when a variant id does not start with its entry id', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawr',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable.',
    prompt: 'Open the details in a drawer that pushes the list.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(result.error?.issues.map((issue) => issue.message)).toEqual([
    'is "drawer--push", but its entry is "drawr": a variant id is its entry id, two hyphens and a slug.',
  ])
})

test('refuses a reason for keeping a variant that runs over one line', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable.\nAnd usable.',
    prompt: 'Open the details in a drawer that pushes the list.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(result.error?.issues.map((issue) => issue.message)).toEqual([
    'Keep it to one line.',
  ])
})

test("accepts a variant's place among its entry's variants, and a variant without one", () => {
  // Arrange
  const places: unknown[] = [1, 12, undefined]

  // Act
  const results = places.map(
    (position) => VARIANT.shape.position.safeParse(position).success,
  )

  // Assert
  expect(results).toEqual([true, true, true])
})

test('refuses a place that is no whole number from 1', () => {
  // Arrange
  const places: unknown[] = [0, -1, 1.5, '1', null]

  // Act
  const results = places.map(
    (position) => VARIANT.shape.position.safeParse(position).success,
  )

  // Assert
  expect(results).toEqual([false, false, false, false, false])
})

test('names the key of a lastSeen that is no date, instead of failing without one', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the difference between a standard and a modal side sheet',
    lastSeen: 'yesterday',
  }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([[['lastSeen'], 'Write lastSeen as a quoted YYYY-MM-DD day.']])
})

/** A decision's frontmatter with every key: the question, two variants with when to choose each, four sources, five checks. */
const DECISION_FRONTMATTER = {
  title: 'A drawer over the page or beside it?',
  description:
    'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
  type: 'decision',
  draft: true,
  question:
    'Does the page behind the drawer stay usable while the drawer is open?',
  variants: [
    {
      id: 'drawer--overlay',
      chooseWhen: 'The details are one task to finish or put away.',
    },
    {
      id: 'drawer--push',
      chooseWhen:
        'The reader goes back and forth between the list and the details.',
    },
  ],
  read: [
    { source: 'fluent2-drawer-usage', lookFor: 'when to use an inline drawer' },
    { source: 'm3-side-sheets-guidelines', lookFor: 'what the body area does' },
    { source: 'atlassian-drawer-usage', lookFor: 'the section on covered UI' },
    { source: 'mdn-inert', lookFor: 'what inert takes away' },
  ],
  checks: [
    'Escape closes the drawer.',
    'Focus returns to the row that opened the drawer.',
    'The drawer has a visible close button with an accessible name.',
    'No part of the list lies under the drawer unless the list is dimmed.',
    'In a window 390px wide the drawer is inside the window.',
  ],
}

test('accepts a decision with its question, the variants it compares with when to choose each, four sources and five checks', () => {
  // Arrange
  const frontmatter = DECISION_FRONTMATTER

  // Act
  const result = DECISION_PAGE.safeParse(frontmatter)

  // Assert
  expect(result.success).toBe(true)
})

test('refuses a decision without its question, or without when to choose one of its variants, naming each key', () => {
  // Arrange
  const frontmatter = {
    title: 'A drawer over the page or beside it?',
    description:
      'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
    type: 'decision',
    draft: true,
    variants: [
      {
        id: 'drawer--overlay',
        chooseWhen: 'The details are one task to finish or put away.',
      },
      { id: 'drawer--push' },
    ],
    read: DECISION_FRONTMATTER.read,
    checks: DECISION_FRONTMATTER.checks,
  }

  // Act
  const result = DECISION_PAGE.safeParse(frontmatter)

  // Assert
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([
    ['question'],
    ['variants', 1, 'chooseWhen'],
  ])
})

test('refuses a decision that compares one variant, or four: it compares two or three', () => {
  // Arrange
  const overlay = {
    id: 'drawer--overlay',
    chooseWhen: 'The details are one task to finish or put away.',
  }
  const lists = [
    [overlay],
    [overlay, { ...overlay, id: 'drawer--push' }],
    [
      overlay,
      { ...overlay, id: 'drawer--push' },
      { ...overlay, id: 'drawer--inline' },
    ],
    [
      overlay,
      { ...overlay, id: 'drawer--push' },
      { ...overlay, id: 'drawer--inline' },
      { ...overlay, id: 'modal--confirm' },
    ],
  ]

  // Act
  const verdicts = lists.map(
    (variants) =>
      DECISION_PAGE.safeParse({ ...DECISION_FRONTMATTER, variants }).success,
  )

  // Assert
  expect(verdicts).toEqual([false, true, true, false])
})

test("refuses a text of a variant's own in a decision, whose article is written once", () => {
  // Arrange
  const frontmatter = {
    ...DECISION_FRONTMATTER,
    variants: [
      {
        id: 'drawer--overlay',
        chooseWhen: 'The details are one task to finish or put away.',
        summary: 'The overlay drawer dims the page.',
      },
      {
        id: 'drawer--push',
        chooseWhen: 'The reader goes back and forth.',
      },
    ],
  }

  // Act
  const result = DECISION_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) =>
      issue.code === 'unrecognized_keys' ? [issue.path, issue.keys] : issue,
    ),
  ).toEqual([[['variants', 0], ['summary']]])
})

test('refuses a decision with fewer than four sources or fewer than five checks, naming each list', () => {
  // Arrange
  const frontmatter = {
    ...DECISION_FRONTMATTER,
    read: DECISION_FRONTMATTER.read.slice(0, 3),
    checks: DECISION_FRONTMATTER.checks.slice(0, 4),
  }

  // Act
  const result = DECISION_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [['read'], 'Too small: expected array to have >=4 items'],
    [['checks'], 'Too small: expected array to have >=5 items'],
  ])
})

test('refuses a decision that writes the same check twice, naming the place of the second', () => {
  // Arrange
  const frontmatter = {
    ...DECISION_FRONTMATTER,
    checks: [...DECISION_FRONTMATTER.checks, 'Escape closes the drawer.'],
  }

  // Act
  const result = DECISION_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [
      ['checks', 5],
      'repeats the check "Escape closes the drawer.": write each check once.',
    ],
  ])
})

test('refuses a decision that does not say whether it is published, which Blume would publish', () => {
  // Arrange
  const { draft: _draft, ...frontmatter } = DECISION_FRONTMATTER

  // Act
  const result = DECISION_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [
      ['draft'],
      'does not say whether the decision is published: write `draft: true`. Only the owner publishes a decision, by writing `draft: false`.',
    ],
  ])
})

test('accepts a use with the day the owner last saw the source and the hash the review helper recorded with it', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2026-11-24',
    reviewHash: A_REVIEW_HASH,
  }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(result.success).toBe(true)
})

test('refuses the hash of a review on a use without the day of that review, naming the key and saying who writes the two', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    reviewHash: A_REVIEW_HASH,
  }

  // Act
  const result = SOURCE_USE.safeParse(use)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([
    [
      ['reviewHash'],
      'is set, but the use has no lastSeen: the review helper writes the two together (`pnpm review`). Remove reviewHash.',
    ],
  ])
})

test('refuses a review hash that is no SHA-256, on a use and on a variant, saying who writes one', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2026-11-24',
    reviewHash: 'seen-by-the-owner',
  }
  const variant = {
    id: 'drawer--overlay',
    entry: 'drawer',
    title: 'Overlay',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The page stays in view but dimmed.',
    prompt: 'Open the details in a drawer from the right.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'checked',
    reviewHash: 'checked-by-the-owner',
  }

  // Act
  const messages = [SOURCE_USE.safeParse(use), VARIANT.safeParse(variant)].map(
    (result) => result.error?.issues.map((issue) => issue.message),
  )

  // Assert
  expect(messages).toEqual([
    [
      'Only the review helper writes this hash, 64 characters of 0-9 and a-f, as it records a review (`pnpm review`).',
    ],
    [
      'Only the review helper writes this hash, 64 characters of 0-9 and a-f, as it records a review (`pnpm review`).',
    ],
  ])
})

test('accepts the hash of a review on a checked variant, and refuses it on a draft, naming the key: a draft has no review to vouch for', () => {
  // Arrange
  const checked = {
    id: 'drawer--overlay',
    entry: 'drawer',
    title: 'Overlay',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The page stays in view but dimmed.',
    prompt: 'Open the details in a drawer from the right.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'checked',
    reviewHash: A_REVIEW_HASH,
  }
  const draft = { ...checked, status: 'draft' }

  // Act
  const problems = [checked, draft].map(
    (variant) =>
      VARIANT.safeParse(variant).error?.issues.map((issue) => [
        issue.path,
        issue.message,
      ]) ?? [],
  )

  // Assert
  expect(problems).toEqual([
    [],
    [
      [
        ['reviewHash'],
        'is set, but the variant is a draft: the review helper writes it as it marks a variant checked, and takes it away with a take-down (`pnpm review`). Remove reviewHash.',
      ],
    ],
  ])
})

test('the site knows six kinds of site, each by its id and the name the owner gave it', () => {
  // Arrange
  const kindIds = SITE_KIND_IDS

  // Act
  const kinds = kindIds.map((kind) => `${kind}: ${SITE_KIND_LABELS[kind]}`)

  // Assert
  expect(kinds).toEqual([
    'product-app: Product app',
    'marketing-site: Marketing site',
    'shop: Shop',
    'editorial: Editorial',
    'portfolio: Portfolio',
    'documentation: Documentation',
  ])
})

test('an entry and a variant may say which kinds of site they are for, each one of the six and none twice; any other kind is refused, naming its place', () => {
  // Arrange
  const entry = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }
  const variant = {
    id: 'drawer--overlay',
    entry: 'drawer',
    title: 'Overlay',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The page stays in view but dimmed.',
    prompt: 'Open the details in a drawer from the right.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  }

  // Act
  const problems = [
    TERM_PAGE.safeParse({ ...entry, siteKinds: ['product-app', 'shop'] }),
    TERM_PAGE.safeParse({ ...entry, siteKinds: ['product-app', 'game'] }),
    TERM_PAGE.safeParse({ ...entry, siteKinds: ['shop', 'shop'] }),
    VARIANT.safeParse({ ...variant, siteKinds: ['documentation'] }),
    VARIANT.safeParse({ ...variant, siteKinds: ['intranet'] }),
  ].map((result) => result.error?.issues.map((issue) => issue.path) ?? [])

  // Assert
  expect(problems).toEqual([
    [],
    [['siteKinds', 1]],
    [['siteKinds', 1]],
    [],
    [['siteKinds', 0]],
  ])
})

test('refuses a lastSeen typed by hand, without the hash the review helper records with it, and a checked typed by hand in the same way, naming the key and the helper', () => {
  // Arrange
  const use = {
    source: 'm3-side-sheets-overview',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2026-11-24',
  }
  const variant = {
    id: 'drawer--overlay',
    entry: 'drawer',
    title: 'Overlay',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The page stays in view but dimmed.',
    prompt: 'Open the details in a drawer from the right.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'checked',
  }

  // Act
  const problems = [SOURCE_USE.safeParse(use), VARIANT.safeParse(variant)].map(
    (result) =>
      result.error?.issues.map((issue) => [issue.path, issue.message]) ?? [],
  )

  // Assert
  expect(problems).toEqual([
    [
      [
        ['lastSeen'],
        'is set, but the use has no reviewHash: only the review helper writes lastSeen, with the hash of what the owner looked at (`pnpm review`). Remove lastSeen.',
      ],
    ],
    [
      [
        ['status'],
        'is "checked", but the variant has no reviewHash: only the review helper marks a variant checked, with the hash of what the owner looked at (`pnpm review`). Write "draft".',
      ],
    ],
  ])
})
