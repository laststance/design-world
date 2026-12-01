import { expect, onTestFinished, test, vi } from 'vitest'

import {
  ENTRY_ID,
  isNotLaterThanTomorrow,
  SOURCE,
  TERM_PAGE,
  VARIANT,
  VARIANT_ID,
} from './schemas.ts'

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
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
  }
  const machineDays = ['2026-12-08T12:00:00.000Z', '2026-12-13T12:00:00.000Z']

  // Act
  const verdicts = machineDays.map((machineDay) => {
    vi.setSystemTime(new Date(machineDay))
    return ['2026-12-10', '2026-12-11', '2026-12-12'].map(
      (lastSeen) => SOURCE.safeParse({ ...source, lastSeen }).success,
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
    describedAs: ['panel that slides in from the right'],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [
      {
        title: 'Side sheets',
        url: 'https://m3.material.io/components/side-sheets/overview',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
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
    describedAs: ['panel that slides in from the right'],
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
    describedAs: ['panel that slides in from the right'],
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
    describedAs: ['panel that slides in from the right'],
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
    describedAs: ['panel that slides in from the right'],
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

test('refuses an area outside the twelve', () => {
  // Arrange
  const frontmatter = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    draft: true,
    area: 'widgets',
    otherNames: [],
    describedAs: ['panel that slides in from the right'],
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

test('refuses an unknown key in a source', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
    author: 'Someone',
  }

  // Act
  const result = SOURCE.safeParse(source)

  // Assert
  expect(result.error?.issues.map((issue) => issue.code)).toEqual([
    'unrecognized_keys',
  ])
})

test('refuses a source address that is not on the web', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'ftp://m3.material.io/side-sheets',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
  }

  // Act
  const result = SOURCE.safeParse(source)

  // Assert
  expect(result.error?.issues.map((issue) => issue.message)).toEqual([
    'Give the full address, starting with https:// or http://.',
  ])
})

test('refuses a lastSeen that YAML read as a date, asking for a quoted day', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
    lastSeen: new Date('2026-11-24T00:00:00Z'),
  }

  // Act
  const result = SOURCE.safeParse(source)

  // Assert
  expect(result.error?.issues.map((issue) => issue.message)).toEqual([
    'Write lastSeen as a quoted YYYY-MM-DD day.',
  ])
})

test('refuses a lastSeen that is no day of the calendar', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2026-02-30',
  }

  // Act
  const result = SOURCE.safeParse(source)

  // Assert
  expect(result.success).toBe(false)
})

test('refuses a lastSeen far in the future', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2999-01-01',
  }

  // Act
  const result = SOURCE.safeParse(source)

  // Assert
  expect(result.error?.issues.map((issue) => issue.message)).toEqual([
    'lastSeen is later than tomorrow (UTC).',
  ])
})

test('accepts a lastSeen in the past', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
    lastSeen: '2020-01-01',
  }

  // Act
  const result = SOURCE.safeParse(source)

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
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(result.success).toBe(true)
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
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([['chosen']])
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
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the difference between a standard and a modal side sheet',
    lastSeen: 'yesterday',
  }

  // Act
  const result = SOURCE.safeParse(source)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([[['lastSeen'], 'Write lastSeen as a quoted YYYY-MM-DD day.']])
})
