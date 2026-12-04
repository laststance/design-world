import { expect, test } from 'vitest'

import {
  AREA_IDS,
  AREA_LABELS,
  DECISION_PAGE,
  ENTRY_ID,
  SITE_KIND_IDS,
  SITE_KIND_LABELS,
  SOURCE,
  TERM_PAGE,
  VARIANT,
  VARIANT_ID,
} from './schemas.ts'

test('accepts an entry frontmatter with every key', () => {
  // Arrange
  const frontmatter = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: ['side panel'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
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
    siteKinds: ['product-app'],
    platform: 'web',
    tier: 1,
    search: {
      keywords: [
        'side panel',
        'slides',
        'right',
        '右から出てくるパネル',
        '横から開く板',
      ],
    },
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
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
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
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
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
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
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

test('refuses an entry described by one phrase, or by six, naming the key and how many belong there: two to five ways people describe the thing before they know its name', () => {
  // Arrange
  const describedByTwo = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'sidebar that opens over the page',
    ],
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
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

test('the Atlas has fourteen areas, each by the id of its folder and the name its pages show', () => {
  // Arrange
  const areaIds = AREA_IDS

  // Act
  const areas = areaIds.map((area) => `${area}: ${AREA_LABELS[area]}`)

  // Assert
  expect(areas).toEqual([
    'components: Components',
    'patterns: Patterns',
    'interactions: Interactions',
    'layout: Layout',
    'typography: Typography',
    'color: Color',
    'motion: Motion',
    'effects: Effects',
    'styles: Styles',
    'pages: Pages',
    'ux: UX',
    'accessibility: Accessibility',
    'devices: Devices',
    'systems: Systems',
  ])
})

test('refuses an area outside the fourteen', () => {
  // Arrange
  const frontmatter = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    area: 'widgets',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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
    specimen: 'drawer/Overlay.tsx',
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

/** A decision's frontmatter with every key: the question, two variants with when to choose each, four sources, five checks. */
const DECISION_FRONTMATTER = {
  title: 'A drawer over the page or beside it?',
  description:
    'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
  type: 'decision',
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
  read: ['fluent2', 'material', 'atlassian', 'mdn'].map((site) => ({
    title: `Drawers at ${site}`,
    url: `https://example.org/${site}/drawer`,
    publisher: site,
    kind: 'Guidelines',
    lookFor: 'what the page behind the drawer does',
  })),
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
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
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
    specimen: 'drawer/Overlay.tsx',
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

test('a source of a page is written whole: its address on the web, its title, its publisher, its kind and what to look for there; one that lacks any of them, or carries another key, is refused, naming the key', () => {
  // Arrange
  const source = {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'the two kinds of side sheet',
  }
  const { lookFor, ...withoutWhatToLookFor } = source
  const sources = [
    source,
    withoutWhatToLookFor,
    { ...source, url: 'm3.material.io/components/side-sheets' },
    { ...source, lastSeen: '2026-11-24' },
    { ...source, title: ' ' },
  ]

  // Act
  const problems = sources.map(
    (candidate) =>
      SOURCE.safeParse(candidate).error?.issues.map(
        (issue) => `${issue.path.join('.')}: ${issue.code}`,
      ) ?? [],
  )

  // Assert
  expect(lookFor).toBe('the two kinds of side sheet')
  expect(problems).toEqual([
    [],
    ['lookFor: invalid_type'],
    ['url: invalid_format'],
    [': unrecognized_keys'],
    ['title: too_small'],
  ])
})

test('an entry is described in Japanese too, by two to five phrases that hold Japanese writing; one without them, or with a phrase in Latin letters alone, is refused, naming the key', () => {
  // Arrange
  const entry = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
  }
  const candidates = [
    { ...entry, describedAsJa: ['右から出てくるパネル', '横から開く板'] },
    entry,
    { ...entry, describedAsJa: ['右から出てくるパネル'] },
    { ...entry, describedAsJa: ['右から出てくるパネル', 'side panel'] },
  ]

  // Act
  const problems = candidates.map(
    (candidate) =>
      TERM_PAGE.safeParse(candidate).error?.issues.map(
        (issue) => `${issue.path.join('.')}: ${issue.message}`,
      ) ?? [],
  )

  // Assert
  expect(problems).toEqual([
    [],
    ['describedAsJa: Invalid input: expected array, received undefined'],
    [
      'describedAsJa: Write two to five phrases: the ways people describe the thing before they know its name.',
    ],
    [
      'describedAsJa.1: Write the phrase in Japanese: the way a person describes the thing in that language before they know its name.',
    ],
  ])
})

test('an entry may leave out its near entries and its places to see, and may say what it runs on (any, web, desktop, mobile, terminal) and how often a person meets it (1, 2 or 3); any other platform or tier is refused', () => {
  // Arrange
  const entry = {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
    prompt: 'Open the details in a drawer.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
  }

  // Act
  const bare = TERM_PAGE.safeParse(entry)
  const problems = [
    { ...entry, platform: 'terminal', tier: 3 },
    { ...entry, platform: 'any' },
    { ...entry, platform: 'watch' },
    { ...entry, tier: 4 },
  ].map(
    (candidate) =>
      TERM_PAGE.safeParse(candidate).error?.issues.map((issue) =>
        issue.path.join('.'),
      ) ?? [],
  )

  // Assert
  expect([bare.data?.notTheSameAs, bare.data?.see]).toEqual([[], []])
  expect(problems).toEqual([[], [], ['platform'], ['tier']])
})

test('a variant names the file of its specimen under specimens/, a React component or a fragment of markup; one without it, or with a path of another kind, is refused, saying how one is written', () => {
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
  }
  const specimens = [
    'drawer/Overlay.tsx',
    'badge/dot.html',
    'patterns/kanban/Board.tsx',
    'Overlay.tsx',
    '../lib/catalog.ts',
    'drawer/overlay.css',
    '/drawer/Overlay.tsx',
  ]

  // Act
  const withoutSpecimen = VARIANT.safeParse(variant).error?.issues.map(
    (issue) => issue.path,
  )
  const messages = specimens.map(
    (specimen) =>
      VARIANT.safeParse({ ...variant, specimen }).error?.issues.map(
        (issue) => issue.message,
      ) ?? [],
  )

  // Assert
  expect(withoutSpecimen).toEqual([['specimen']])
  expect(messages).toEqual([
    [],
    [],
    [],
    [
      'Write the path of the specimen file under specimens/, such as "drawer/Overlay.tsx" or "badge/dot.html": lowercase folders, then a .tsx or .html file.',
    ],
    [
      'Write the path of the specimen file under specimens/, such as "drawer/Overlay.tsx" or "badge/dot.html": lowercase folders, then a .tsx or .html file.',
    ],
    [
      'Write the path of the specimen file under specimens/, such as "drawer/Overlay.tsx" or "badge/dot.html": lowercase folders, then a .tsx or .html file.',
    ],
    [
      'Write the path of the specimen file under specimens/, such as "drawer/Overlay.tsx" or "badge/dot.html": lowercase folders, then a .tsx or .html file.',
    ],
  ])
})

test('a variant’s file says nothing of a review: a status or the hash of a review is a key it cannot have', () => {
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
    specimen: 'drawer/Overlay.tsx',
  }

  // Act
  const codes = [
    { ...variant, status: 'checked' },
    { ...variant, reviewHash: 'a'.repeat(64) },
  ].map(
    (candidate) =>
      VARIANT.safeParse(candidate).error?.issues.map((issue) => issue.code) ??
      [],
  )

  // Assert
  expect(codes).toEqual([['unrecognized_keys'], ['unrecognized_keys']])
})
