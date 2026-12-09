import { expect, test } from 'vitest'

import { problemsFromIssues } from './content-problems.ts'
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

/** What a Drawer is used for, as the entry fixtures give it: 3 sentences, 265 characters. */
const USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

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
    usedFor: USED_FOR,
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

test('refuses an entry frontmatter without a Used for, naming the key', () => {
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
  expect(result.error?.issues.map((issue) => issue.path)).toEqual([['usedFor']])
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
    usedFor: USED_FOR,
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
    usedFor: USED_FOR,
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

test('refuses a Used for of one sentence, naming how many it has and how many belong there', () => {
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
    usedFor:
      'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it, and the person reads or edits one row in context without losing their place in the list or having to answer anything first.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([[['usedFor'], 'has 1 sentence: write 2 to 4.']])
})

test('refuses a Used for of five sentences, however short each is', () => {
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
    usedFor:
      'A panel opens from the screen edge over a list of orders. The page stays in sight behind it. The person reads one row. They edit it in context without losing their place. Then they close the panel and go on scanning the list they were on before.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([[['usedFor'], 'has 5 sentences: write 2 to 4.']])
})

test('refuses a Used for under 200 characters, naming how long it is', () => {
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
    usedFor: 'Opens a panel. Keeps the page.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([[['usedFor'], 'has 30 characters: write 200 to 400.']])
})

test('refuses a Used for over 400 characters, naming how long it is', () => {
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
    usedFor:
      'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place, and the panel can hold the whole form of an item, its history, its notes and its attachments, so that nothing has to open in a second window. A drawer suits a quick look better than a decision that must be answered first.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }

  // Act
  const result = TERM_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map((issue) => [issue.path, issue.message]),
  ).toEqual([[['usedFor'], 'has 407 characters: write 200 to 400.']])
})

test('refuses a Used for that holds the retired word in any case, naming the word as the text writes it', () => {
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
    usedFor:
      'A list of orders opens a panel from the screen edge while the page stays in sight behind it. The person writes a prompt for the row, or reads the Prompts already there, and then closes the panel to go on with the list. A drawer suits a quick look better than a decision that must be answered first.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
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
      ['usedFor'],
      'holds the retired word "prompt": say where the thing is usually used and what job it does there.',
    ],
  ])
})

test('allows the retired word in Used for when it stands inside the entry’s own title or other names, and refuses any occurrence outside them', () => {
  // Arrange
  const base = {
    description: 'A prompt input is a field where a person writes an ask.',
    area: 'components',
    describedAs: [
      'multi-line box at the bottom of an assistant screen',
      'tall chat box with a send button',
    ],
    describedAsJa: ['下部に並ぶ送信ボタン付きの入力欄', '長い質問を書く入力箱'],
    notTheSameAs: [],
    checks: [
      'Pressing Enter sends the message.',
      'Shift and Enter adds a new line.',
      'The field grows up to its limit.',
    ],
    read: [],
    see: [],
  }
  const namingOwnTitle = {
    ...base,
    title: 'Prompt input',
    otherNames: ['prompt box'],
    usedFor:
      'Chat interfaces and assistant workspaces place a prompt input at the foot of the thread so a person can type a question, attach files and send without leaving the conversation. Prompt inputs grow vertically as lines wrap and keep the send control beside the text.',
  }
  const namingOtherName = {
    ...base,
    title: 'Feature gate',
    otherNames: ['upgrade prompt'],
    usedFor:
      'Subscription products place an upgrade prompt where a reader reaches a locked action, explaining what the paid tier unlocks before offering a way back to the free workflow. Upgrade prompts work best when the person can still inspect the screen behind them.',
  }
  const strayOccurrenceBesideOwnTitle = {
    ...namingOwnTitle,
    usedFor:
      'Chat interfaces place a prompt input at the foot of the thread so a person can send a prompt to the model without leaving the conversation. The field grows vertically as lines wrap and keeps the send button beside the text.',
  }

  // Act
  const titleResult = TERM_PAGE.safeParse(namingOwnTitle)
  const otherNameResult = TERM_PAGE.safeParse(namingOtherName)
  const strayResult = TERM_PAGE.safeParse(strayOccurrenceBesideOwnTitle)
  const strayProblems = problemsFromIssues(
    'content/atlas/components/prompt-input.mdx',
    strayResult.error?.issues ?? [],
    strayOccurrenceBesideOwnTitle,
  )

  // Assert
  expect(titleResult.success).toBe(true)
  expect(otherNameResult.success).toBe(true)
  expect(strayResult.success).toBe(false)
  expect(strayProblems).toEqual([
    {
      code: 'DW1112',
      file: 'content/atlas/components/prompt-input.mdx',
      key: 'usedFor',
      message:
        'holds the retired word "prompt": say where the thing is usually used and what job it does there.',
    },
  ])
})

test('accepts a Used for of exactly 200 characters and one of exactly 400, each of two sentences', () => {
  // Arrange
  const entryWith = (usedFor: string): unknown => ({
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
    usedFor,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  })
  const at200 = `A${'a'.repeat(98)}. B${'b'.repeat(97)}.`
  const at400 = `A${'a'.repeat(198)}. B${'b'.repeat(197)}.`

  // Act
  const results = [at200, at400].map(
    (usedFor) => TERM_PAGE.safeParse(entryWith(usedFor)).success,
  )

  // Assert
  expect(results).toEqual([true, true])
})

test('refuses an entry described by one phrase, or by twenty-one, naming the key and how many belong there: two to twenty ways people describe the thing before they know its name', () => {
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
    usedFor: USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
  }
  const describedByOne = {
    ...describedByTwo,
    describedAs: ['panel that slides in from the right'],
  }
  const describedByTwenty = {
    ...describedByTwo,
    describedAs: [
      'panel that slides in from the right',
      'sidebar that opens over the page',
      'details panel beside a list',
      'sheet from the edge of the screen',
      'settings panel that covers part of the page',
      'menu that comes in from the side',
      'filter list that pulls out and goes back',
      'something I want to open without leaving the list',
      'extra controls tucked behind the edge',
      'a strip that appears when I tap the three lines',
      'tray that glides out when I press the arrow',
      'cart that opens beside the shop pages',
      'shelf for notes that hides again',
      'the pane I drag in from the edge of the phone',
      'a wide column that covers half the window',
      'where the chat opens next to the page',
      'help that comes out of the right edge',
      'a lid that lifts sideways to show more',
      'second screen that overlaps the first',
      'panel I close by tapping outside it',
    ],
  }
  const describedByTwentyOne = {
    ...describedByTwenty,
    describedAs: [...describedByTwenty.describedAs, 'one phrase too many'],
  }

  // Act
  const problems = [
    describedByOne,
    describedByTwo,
    describedByTwenty,
    describedByTwentyOne,
  ].map(
    (frontmatter) =>
      TERM_PAGE.safeParse(frontmatter).error?.issues.map(
        (issue) => `${issue.path.join('.')}: ${issue.message}`,
      ) ?? [],
  )

  // Assert
  expect(problems).toEqual([
    [
      'describedAs: Write two to twenty phrases: the ways people describe the thing before they know its name.',
    ],
    [],
    [],
    [
      'describedAs: Write two to twenty phrases: the ways people describe the thing before they know its name.',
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
    'color: Colour',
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
    usedFor: USED_FOR,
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
    added: '2026-12-05',
    keptBecause: 'The page stays in view but dimmed.',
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
    added: '2026-12-05',
    keptBecause: 'The page stays in view but dimmed.',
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
    added: '2026-12-05',
    keptBecause: 'The page stays in view but dimmed.',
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
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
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

test('accepts areaCover as a true or false on a variant, and refuses any other value, naming the key', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/Overlay.tsx',
  }

  // Act
  const results = [
    VARIANT.safeParse({ ...variant, areaCover: true }),
    VARIANT.safeParse({ ...variant, areaCover: false }),
    VARIANT.safeParse(variant),
    VARIANT.safeParse({ ...variant, areaCover: 'yes' }),
  ]

  // Assert
  expect(results.map((result) => result.success)).toEqual([
    true,
    true,
    true,
    false,
  ])
  expect(results[3]?.error?.issues.map((issue) => issue.path)).toEqual([
    ['areaCover'],
  ])
})

test('accepts areaCrop as a box of whole pixels whose width is a multiple of 16, and refuses a box that cannot be a 16:9 picture, naming the key', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/Overlay.tsx',
    areaCover: true,
  }

  // Act
  const results = [
    VARIANT.safeParse({ ...variant, areaCrop: { x: 156, y: 192, width: 320 } }),
    VARIANT.safeParse(variant),
    VARIANT.safeParse({ ...variant, areaCrop: { x: 156, y: 192, width: 330 } }),
    VARIANT.safeParse({ ...variant, areaCrop: { x: -4, y: 192, width: 320 } }),
    VARIANT.safeParse({
      ...variant,
      areaCrop: { x: 156, y: 192, width: 320, height: 180 },
    }),
  ]

  // Assert
  expect(results.map((result) => result.success)).toEqual([
    true,
    true,
    false,
    false,
    false,
  ])
  expect(results[2]?.error?.issues.map((issue) => issue.path)).toEqual([
    ['areaCrop', 'width'],
  ])
})

test('a find or a trial names the capture or the session it came from by its hash: one without it is refused, naming the key and the origin', () => {
  // Arrange
  const variant = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    credit: 'Seen in a mail application, November 2026',
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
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
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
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
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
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
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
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
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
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
    added: '2026-12-05',
    keptBecause: 'The list stays readable.',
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
    added: '2026-12-05',
    keptBecause: 'The list stays readable.\nAnd usable.',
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
  date: '2026-12-03',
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
    date: '2026-12-03',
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
    usedFor: USED_FOR,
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
    added: '2026-12-05',
    keptBecause: 'The page stays in view but dimmed.',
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

test('an entry is described in Japanese too, by two to twenty phrases that hold Japanese writing; one without them, or with a phrase in Latin letters alone, is refused, naming the key', () => {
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
    usedFor: USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
  }
  const candidates = [
    { ...entry, describedAsJa: ['右から出てくるパネル', '横から開く板'] },
    entry,
    { ...entry, describedAsJa: ['右から出てくるパネル'] },
    { ...entry, describedAsJa: ['右から出てくるパネル', 'side panel'] },
    {
      ...entry,
      describedAsJa: Array.from(
        { length: 20 },
        (_, n) => `右から出てくるパネル${String(n)}`,
      ),
    },
    {
      ...entry,
      describedAsJa: Array.from(
        { length: 21 },
        (_, n) => `右から出てくるパネル${String(n)}`,
      ),
    },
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
      'describedAsJa: Write two to twenty phrases: the ways people describe the thing before they know its name.',
    ],
    [
      'describedAsJa.1: Write the phrase in Japanese: the way a person describes the thing in that language before they know its name.',
    ],
    [],
    [
      'describedAsJa: Write two to twenty phrases: the ways people describe the thing before they know its name.',
    ],
  ])
})

test('an entry may hold Japanese names, each with the https address of the page that holds it, and holds none when the key is left out', () => {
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
    usedFor: USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
  }
  const named = {
    ...entry,
    namesJa: [
      { name: 'ドロワー', url: 'https://example.com/ja/drawer' },
      { name: 'ドラッグ＆ドロップ', url: 'https://example.com/ja/dnd' },
    ],
  }

  // Act
  const withoutNames = TERM_PAGE.parse(entry)
  const withNames = TERM_PAGE.parse(named)

  // Assert
  expect(withoutNames.namesJa).toEqual([])
  expect(withNames.namesJa).toEqual([
    { name: 'ドロワー', url: 'https://example.com/ja/drawer' },
    { name: 'ドラッグ＆ドロップ', url: 'https://example.com/ja/dnd' },
  ])
})

test('refuses a Japanese name that is Latin letters alone, a sentence or a long phrase (DW3401), a name written twice (DW3402) and an address that is no https address (DW3403), each naming its key and its code', () => {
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
    usedFor: USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
  }
  const address = 'https://example.com/ja/drawer'
  const candidates = [
    { name: 'drawer', url: address },
    { name: '右から出てくるパネルのことです。', url: address },
    {
      name: '画面の端から出てきて元のページに重なって見える大きな板',
      url: address,
    },
    { name: 'ドロワー', url: 'http://example.com/ja/drawer' },
    { name: 'ドロワー', url: 'not an address' },
  ].map((name) => [name])

  // Act
  const problems = [
    ...candidates,
    [
      { name: 'ドロワー', url: address },
      { name: 'ドロワー', url: 'https://example.com/ja/other' },
    ],
  ].map((namesJa) => {
    const candidate = { ...entry, namesJa }
    return problemsFromIssues(
      'content/atlas/components/drawer.mdx',
      TERM_PAGE.safeParse(candidate).error?.issues ?? [],
      candidate,
    ).map((problem) => `${problem.key} ${problem.code}`)
  })

  // Assert
  expect(problems).toEqual([
    ['namesJa[0].name DW3401'],
    ['namesJa[0].name DW3401'],
    ['namesJa[0].name DW3401'],
    ['namesJa[0].url DW3403'],
    ['namesJa[0].url DW3403'],
    ['namesJa[1].name DW3402'],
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
    usedFor: USED_FOR,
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
    added: '2026-12-05',
    keptBecause: 'The page stays in view but dimmed.',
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
    added: '2026-12-05',
    keptBecause: 'The page stays in view but dimmed.',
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

test('a variant says the day it was added as YYYY-MM-DD, and any other way of writing a day is refused', () => {
  // Arrange
  const variant = {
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
  }

  // Act
  const accepted = ['2026-12-05', '2026-02-28'].map(
    (added) => VARIANT.safeParse({ ...variant, added }).success,
  )
  const refused = ['5 December 2026', '2026-13-01', '2026-12-5', 20261205].map(
    (added) => VARIANT.safeParse({ ...variant, added }).success,
  )

  // Assert
  expect([accepted, refused]).toEqual([
    [true, true],
    [false, false, false, false],
  ])
})

test('refuses a variant that names no day it was added, saying how to write one', () => {
  // Arrange
  const variant = {
    id: 'drawer--overlay',
    entry: 'drawer',
    title: 'Overlay',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The page stays in view but dimmed.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/Overlay.tsx',
  }

  // Act
  const result = VARIANT.safeParse(variant)

  // Assert
  expect(
    result.error?.issues.map(({ path, message }) => ({ path, message })),
  ).toEqual([
    {
      path: ['added'],
      message: 'is missing: add the day as YYYY-MM-DD, such as 2026-12-05.',
    },
  ])
})

test('refuses a decision that names no day it was published, saying how to write one', () => {
  // Arrange
  const frontmatter = Object.fromEntries(
    Object.entries(DECISION_FRONTMATTER).filter(([key]) => key !== 'date'),
  )

  // Act
  const result = DECISION_PAGE.safeParse(frontmatter)

  // Assert
  expect(
    result.error?.issues.map(({ path, message }) => ({ path, message })),
  ).toEqual([
    {
      path: ['date'],
      message: 'is missing: add the day as YYYY-MM-DD, such as 2026-12-05.',
    },
  ])
})

test('a decision’s day is the text YYYY-MM-DD, also where YAML has read an unquoted day as a date', () => {
  // Arrange
  const unquotedDayRead = new Date('2026-12-03T00:00:00.000Z')

  // Act
  const days = [unquotedDayRead, '2026-12-03'].map(
    (date) =>
      DECISION_PAGE.safeParse({ ...DECISION_FRONTMATTER, date }).data?.date,
  )

  // Assert
  expect(days).toEqual(['2026-12-03', '2026-12-03'])
})

test('refuses source and Japanese-name URLs that carry a username or password', () => {
  // Arrange
  const credentialUrls = [
    'https://user:pass@example.com/guide',
    'https://user@example.com/guide',
    'https://:pass@example.com/guide',
  ]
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
    usedFor: USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
  }

  // Act
  const sourceResults = credentialUrls.map(
    (url) =>
      SOURCE.safeParse({
        title: 'Guide',
        url,
        publisher: 'Example',
        kind: 'guide',
        lookFor: 'Usage',
      }).success,
  )
  const japaneseNameProblems = credentialUrls.map((url) => {
    const candidate = { ...entry, namesJa: [{ name: 'ドロワー', url }] }
    return problemsFromIssues(
      'content/atlas/components/drawer.mdx',
      TERM_PAGE.safeParse(candidate).error?.issues ?? [],
      candidate,
    ).map((problem) => `${problem.key} ${problem.code}`)
  })

  // Assert
  expect(sourceResults).toEqual([false, false, false])
  expect(japaneseNameProblems).toEqual([
    ['namesJa[0].url DW3403'],
    ['namesJa[0].url DW3403'],
    ['namesJa[0].url DW3403'],
  ])
})
