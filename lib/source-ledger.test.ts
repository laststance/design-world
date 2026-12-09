import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { loadCatalog } from './catalog.ts'
import { readInventory } from './inventory.ts'
import {
  copiedFiles,
  countDestinations,
  destinationCounts,
  destinationLines,
  hashBytes,
  hashOfHashes,
  ledgerProblems,
  NOT_BROUGHT_IN_REASONS,
  parseSourceLedger,
  readSourceLedger,
  SOURCE_LEDGER_FILE,
  walkProblems,
  type CatalogForLedger,
  type SourceLedger,
} from './source-ledger.ts'

/** Hashes that stand for three files, so that a test can name which file is which. */
const HASH_A = 'a'.repeat(64)
const HASH_B = 'b'.repeat(64)
const HASH_C = 'c'.repeat(64)

/** The session hash of the two files A and B, and the hash of the list that holds A alone. */
const SESSION_OF_A_AND_B =
  '5e9ae866add9a85d69c3481d059bb9f158a39e5670ba11f95112fc409630894e'
const SESSION_OF_A_ALONE =
  'ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb'

/**
 * Writes the text of a ledger file with the given rows, so that a test changes the one thing it is about.
 *
 * @param rows - The `files`, `sessions` and `muiStorybook` rows as the file would write them.
 * @returns The file's text.
 */
function ledgerTextWith(rows: {
  files?: unknown[]
  sessions?: unknown[]
  muiStorybook?: unknown[]
}) {
  return JSON.stringify({
    generatedOn: '2026-12-06',
    sessions: rows.sessions ?? [],
    files: rows.files ?? [],
    muiStorybook: rows.muiStorybook ?? [],
  })
}

/** A ledger with the files A (into a variant), B (a check) and C (left out), and one session of the files A and B. */
function ledgerOfThree(): SourceLedger {
  return parseSourceLedger(
    ledgerTextWith({
      sessions: [
        {
          hash: SESSION_OF_A_AND_B,
          manifest: HASH_C,
          entry: 'settings',
        },
      ],
      files: [
        {
          hash: HASH_A,
          to: { kind: 'variant', variant: 'settings--sticky-headings' },
        },
        {
          hash: HASH_B,
          to: { kind: 'check', entry: 'settings', check: 2 },
        },
        {
          hash: HASH_C,
          to: { kind: 'not-brought-in', reason: 'plumbing' },
        },
      ],
    }),
  )
}

test('hashes bytes with SHA-256, so that the ledger and the copy test count a file the same way', () => {
  // Arrange
  const text = 'abc'

  // Act
  const hash = hashBytes(text)

  // Assert
  expect(hash).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )
})

test('names a list of files by its hashes sorted, so that the order the files were found in does not change a session’s hash', () => {
  // Arrange
  const found = [HASH_B, HASH_A]
  const foundBackwards = [HASH_A, HASH_B]

  // Act
  const session = hashOfHashes(found)
  const sessionBackwards = hashOfHashes(foundBackwards)

  // Assert
  expect(session).toBe(SESSION_OF_A_AND_B)
  expect(sessionBackwards).toBe(SESSION_OF_A_AND_B)
})

test('counts a file twice in a session’s hash when two files have the same bytes, so that a copied file changes the session', () => {
  // Arrange
  const withACopy = [HASH_A, HASH_A]

  // Act
  const session = hashOfHashes(withACopy)

  // Assert
  expect(session).toBe(
    '00f0a93d0cff3d2493ccda34e7d59328230be7a1834154085cf1b468c3c3528f',
  )
})

test('reads a ledger of variants, checks and reasons, with one row for each hash', () => {
  // Arrange
  const text = ledgerTextWith({
    files: [
      {
        hash: HASH_A,
        to: { kind: 'variant', variant: 'settings--sticky-headings' },
      },
    ],
  })

  // Act
  const ledger = parseSourceLedger(text)

  // Assert
  expect(ledger.files).toEqual([
    {
      hash: HASH_A,
      to: { kind: 'variant', variant: 'settings--sticky-headings' },
    },
  ])
})

test('refuses a file row whose hash is not a SHA-256, so that a name or a path cannot stand where a hash goes', () => {
  // Arrange
  const text = ledgerTextWith({
    files: [
      {
        hash: 'captures/mail-drawer.png',
        to: { kind: 'not-brought-in', reason: 'plumbing' },
      },
    ],
  })

  // Act
  const parse = () => parseSourceLedger(text)

  // Assert
  expect(parse).toThrow(/Write a SHA-256: 64 characters of 0-9 and a-f\./u)
})

test('refuses a reason that is not on the list, so that no sentence of the owner’s can say why a file stayed out', () => {
  // Arrange
  const text = ledgerTextWith({
    files: [
      {
        hash: HASH_A,
        to: { kind: 'not-brought-in', reason: 'the owner wrote this note' },
      },
    ],
  })

  // Act
  const parse = () => parseSourceLedger(text)

  // Assert
  expect(parse).toThrow(/Invalid option/u)
})

test('refuses a key that the schema does not name, so that a file name cannot ride along on a row', () => {
  // Arrange
  const text = ledgerTextWith({
    files: [
      {
        hash: HASH_A,
        to: { kind: 'not-brought-in', reason: 'plumbing' },
        name: 'notes.md',
      },
    ],
  })

  // Act
  const parse = () => parseSourceLedger(text)

  // Assert
  expect(parse).toThrow(/Unrecognized key: "name"/u)
})

test('refuses two rows for one hash, so that files with the same bytes are counted once', () => {
  // Arrange
  const row = { hash: HASH_A, to: { kind: 'not-brought-in', reason: 'log' } }
  const text = ledgerTextWith({ files: [row, row] })

  // Act
  const parse = () => parseSourceLedger(text)

  // Assert
  expect(parse).toThrow(/files with the same bytes share one row\./u)
})

test('refuses two rows for one session', () => {
  // Arrange
  const row = { hash: HASH_A, manifest: HASH_B, entry: 'settings' }
  const text = ledgerTextWith({ sessions: [row, row] })

  // Act
  const parse = () => parseSourceLedger(text)

  // Assert
  expect(parse).toThrow(/a session has one row\./u)
})

test('says nothing when every file and session of a walk has its row and every row has its file and session', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      sessions: [
        { hash: SESSION_OF_A_AND_B, manifest: HASH_C, entry: 'settings' },
      ],
      files: [
        { hash: HASH_A, to: { kind: 'not-brought-in', reason: 'plumbing' } },
        { hash: HASH_B, to: { kind: 'check', entry: 'settings', check: 2 } },
      ],
    }),
  )
  const walked = [{ files: [HASH_A, HASH_B], manifest: HASH_C }]

  // Act
  const problems = walkProblems(walked, ledger, [])

  // Assert
  expect(problems).toEqual([])
})

test('names a file that the walk found and the ledger has no row for, so that a new file of the owner’s cannot go without a destination', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        { hash: HASH_A, to: { kind: 'not-brought-in', reason: 'plumbing' } },
      ],
      sessions: [
        { hash: SESSION_OF_A_AND_B, manifest: HASH_C, entry: 'settings' },
      ],
    }),
  )
  const walked = [{ files: [HASH_A, HASH_B], manifest: HASH_C }]

  // Act
  const problems = walkProblems(walked, ledger, [])

  // Assert
  expect(problems).toEqual([
    'A file (bbbbbbbbbbbb) has no row in lib/source-ledger.json: give it a destination.',
  ])
})

test('names a row that matches no file of the walk, so that a file that changed or moved leaves no row behind', () => {
  // Arrange
  const ledger = ledgerOfThree()
  const walked = [{ files: [HASH_A, HASH_B], manifest: HASH_C }]

  // Act
  const problems = walkProblems(walked, ledger, [])

  // Assert
  expect(problems).toEqual([
    'A row of lib/source-ledger.json (cccccccccccc) matches no file of the walk: remove it.',
  ])
})

test('names a session the walk found with no row, and a session row with no session, when a session’s files change', () => {
  // Arrange
  const ledger = ledgerOfThree()
  const walked = [{ files: [HASH_A], manifest: HASH_C }]

  // Act
  const problems = walkProblems(walked, ledger, [])

  // Assert
  expect(problems).toContain(
    `A session (${SESSION_OF_A_ALONE.slice(0, 12)}) has no row in lib/source-ledger.json: say which entry it became.`,
  )
  expect(problems).toContain(
    `A session row of lib/source-ledger.json (${SESSION_OF_A_AND_B.slice(0, 12)}) matches no session of the walk: remove it.`,
  )
})

test('names a session row whose manifest is no longer the session’s manifest', () => {
  // Arrange
  const ledger = ledgerOfThree()
  const walked = [{ files: [HASH_A, HASH_B], manifest: HASH_A }]

  // Act
  const problems = walkProblems(walked, ledger, [])

  // Assert
  expect(problems).toContain(
    `The session row ${SESSION_OF_A_AND_B.slice(0, 12)} names the manifest cccccccccccc, but the session's manifest is aaaaaaaaaaaa.`,
  )
})

test('counts the files of a walk by destination, a file with the same bytes as another counted each time', () => {
  // Arrange
  const ledger = ledgerOfThree()
  const walked = [
    { files: [HASH_A, HASH_A, HASH_B], manifest: HASH_C },
    { files: [HASH_C], manifest: HASH_C },
  ]

  // Act
  const counts = destinationCounts(walked, ledger)

  // Assert
  expect(counts).toEqual({
    files: 4,
    hashes: 3,
    filesBy: { variant: 2, check: 1, notBroughtIn: 1 },
    hashesBy: { variant: 1, check: 1, notBroughtIn: 1 },
  })
})

test('names a found design that has no row, by the first characters of its hash, so that a capture cannot go without a destination', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [{ hash: HASH_A, to: { kind: 'not-brought-in', reason: 'log' } }],
    }),
  )

  // Act
  const problems = walkProblems([], ledger, [HASH_A, HASH_B])

  // Assert
  expect(problems).toEqual([
    'A found design (bbbbbbbbbbbb) has no row in lib/source-ledger.json: give it a destination.',
  ])
})

test('counts every capture with no row, one problem for each, so that ten captures without a destination are ten problems', () => {
  // Arrange
  const ledger = parseSourceLedger(ledgerTextWith({}))

  // Act
  const problems = walkProblems([], ledger, [HASH_A, HASH_B, HASH_C])

  // Assert
  expect(problems).toHaveLength(3)
})

test('takes a found design with a row as having a destination, and a row for a found design as matching a file of the walk', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        {
          hash: HASH_A,
          to: { kind: 'variant', variant: 'toast--plain' },
        },
        { hash: HASH_B, to: { kind: 'not-brought-in', reason: 'duplicate' } },
      ],
    }),
  )

  // Act
  const problems = walkProblems([], ledger, [HASH_A, HASH_B])

  // Assert
  expect(problems).toEqual([])
})

test('names a row that matches neither a file of a session nor a found design, so that a capture that changed leaves no row behind', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        { hash: HASH_A, to: { kind: 'not-brought-in', reason: 'log' } },
        { hash: HASH_B, to: { kind: 'not-brought-in', reason: 'log' } },
      ],
    }),
  )

  // Act
  const problems = walkProblems([], ledger, [HASH_A])

  // Assert
  expect(problems).toEqual([
    'A row of lib/source-ledger.json (bbbbbbbbbbbb) matches no file of the walk: remove it.',
  ])
})

test('does not name a found design twice when a session holds the same file, and takes the session file’s row for it', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      sessions: [
        { hash: SESSION_OF_A_ALONE, manifest: HASH_C, entry: 'settings' },
      ],
    }),
  )
  const walked = [{ files: [HASH_A], manifest: HASH_C }]

  // Act
  const problems = walkProblems(walked, ledger, [HASH_A])

  // Assert
  expect(problems).toEqual([
    'A file (aaaaaaaaaaaa) has no row in lib/source-ledger.json: give it a destination.',
  ])
})

test('counts the found designs by destination, by files and by distinct hashes', () => {
  // Arrange
  const ledger = ledgerOfThree()

  // Act
  const counts = countDestinations([HASH_A, HASH_B, HASH_C, HASH_C], ledger)

  // Assert
  expect(counts).toEqual({
    files: 4,
    hashes: 3,
    filesBy: { variant: 1, check: 1, notBroughtIn: 2 },
    hashesBy: { variant: 1, check: 1, notBroughtIn: 1 },
  })
})

test('words the counts of a folder as two lines, by files and by distinct hashes', () => {
  // Arrange
  const counts = countDestinations([HASH_A, HASH_B, HASH_C], ledgerOfThree())

  // Act
  const lines = destinationLines(counts)

  // Assert
  expect(lines).toEqual([
    'Files by destination: 1 into variants, 1 into checks, 1 not brought in.',
    'Distinct hashes by destination: 1 into variants, 1 into checks, 1 not brought in.',
  ])
})

test('counts the distinct hashes that have no row on a line of their own, so that captures without a destination are counted beside the counts', () => {
  // Arrange
  const counts = countDestinations(
    [HASH_A, HASH_B, 'd'.repeat(64)],
    ledgerOfThree(),
  )

  // Act
  const lines = destinationLines(counts)

  // Assert
  expect(lines[2]).toBe('1 distinct hashes have no row.')
})

/** A small catalog: the settings entry with three checks and one variant from a source. */
const SMALL_CATALOG: CatalogForLedger = {
  entries: [
    { id: 'settings', checks: ['one', 'two', 'three'] },
    { id: 'toast', checks: ['one', 'two', 'three'] },
  ],
  variants: [
    {
      id: 'settings--sticky-headings',
      entry: 'settings',
      origin: 'trial',
      sourceHash: HASH_A,
    },
    { id: 'toast--plain', entry: 'toast', origin: 'original' },
  ],
}

test('finds no problem when every variant, entry and check a row names exists and every source hash of a variant has a row', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        {
          hash: HASH_A,
          to: { kind: 'variant', variant: 'settings--sticky-headings' },
        },
        { hash: HASH_B, to: { kind: 'check', entry: 'settings', check: 3 } },
      ],
      sessions: [{ hash: HASH_C, manifest: HASH_B, entry: 'settings' }],
    }),
  )

  // Act
  const problems = ledgerProblems(ledger, SMALL_CATALOG)

  // Assert
  expect(problems).toEqual([])
})

test('names a row that sends a file into a variant that does not exist', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        { hash: HASH_A, to: { kind: 'variant', variant: 'settings--gone' } },
      ],
    }),
  )

  // Act
  const problems = ledgerProblems(ledger, SMALL_CATALOG)

  // Assert
  expect(problems).toContain(
    'The row aaaaaaaaaaaa sends a file into the variant "settings--gone", which does not exist.',
  )
})

test('names a row that sends a file into a variant made for this site, which came from no file', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        { hash: HASH_B, to: { kind: 'variant', variant: 'toast--plain' } },
      ],
    }),
  )

  // Act
  const problems = ledgerProblems(ledger, SMALL_CATALOG)

  // Assert
  expect(problems).toContain(
    'The row bbbbbbbbbbbb sends a file into the variant "toast--plain", which is "original": only a find or a trial came from a file.',
  )
})

test('names a check that an entry does not have, and an entry that does not exist', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        { hash: HASH_A, to: { kind: 'check', entry: 'settings', check: 4 } },
        { hash: HASH_B, to: { kind: 'check', entry: 'gone', check: 1 } },
      ],
    }),
  )

  // Act
  const problems = ledgerProblems(ledger, SMALL_CATALOG)

  // Assert
  expect(problems).toContain(
    'The row aaaaaaaaaaaa names check 4 of the entry "settings", which has 3.',
  )
  expect(problems).toContain(
    'The row bbbbbbbbbbbb sends a file into a check of the entry "gone", which does not exist.',
  )
})

test('names a session row whose entry does not exist or holds no variant from a source', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      sessions: [
        { hash: HASH_A, manifest: HASH_B, entry: 'gone' },
        { hash: HASH_B, manifest: HASH_B, entry: 'toast' },
      ],
    }),
  )

  // Act
  const problems = ledgerProblems(ledger, SMALL_CATALOG)

  // Assert
  expect(problems).toContain(
    'The session row aaaaaaaaaaaa names the entry "gone", which does not exist.',
  )
  expect(problems).toContain(
    'The session row bbbbbbbbbbbb names the entry "toast", which has no variant that came from a source.',
  )
})

test('names a variant whose source hash has no row, so that an idea cannot claim a file the ledger never saw', () => {
  // Arrange
  const ledger = parseSourceLedger(ledgerTextWith({}))

  // Act
  const problems = ledgerProblems(ledger, SMALL_CATALOG)

  // Assert
  expect(problems).toEqual([
    'The variant "settings--sticky-headings" names the source aaaaaaaaaaaa, which is no row of lib/source-ledger.json that sends a file into this variant or names this variant\'s entry.',
  ])
})

test('names a variant whose source hash is a row that sends the file into another variant', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        { hash: HASH_A, to: { kind: 'variant', variant: 'settings--other' } },
      ],
    }),
  )
  const catalog: CatalogForLedger = {
    entries: SMALL_CATALOG.entries,
    variants: [
      ...SMALL_CATALOG.variants,
      {
        id: 'settings--other',
        entry: 'settings',
        origin: 'trial',
        sourceHash: HASH_B,
      },
    ],
  }

  // Act
  const problems = ledgerProblems(ledger, catalog)

  // Assert
  expect(problems).toContain(
    'The variant "settings--sticky-headings" names the source aaaaaaaaaaaa, which is no row of lib/source-ledger.json that sends a file into this variant or names this variant\'s entry.',
  )
})

test('accepts the hash of a session of the variant’s entry as the source of an idea that left no file', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      sessions: [{ hash: HASH_A, manifest: HASH_B, entry: 'settings' }],
    }),
  )

  // Act
  const problems = ledgerProblems(ledger, SMALL_CATALOG)

  // Assert
  expect(problems).toEqual([])
})

test('names rows that are not in the order of their hashes, so that a new row has one place', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        { hash: HASH_B, to: { kind: 'not-brought-in', reason: 'log' } },
        { hash: HASH_A, to: { kind: 'not-brought-in', reason: 'log' } },
      ],
    }),
  )
  const catalog: CatalogForLedger = { entries: [], variants: [] }

  // Act
  const problems = ledgerProblems(ledger, catalog)

  // Assert
  expect(problems).toEqual([
    'The file rows are not in the order of their hashes.',
  ])
})

test('lists a file of the repository that has the hash of a file the ledger records, and leaves a short file alone', () => {
  // Arrange
  const ledger = ledgerOfThree()
  const files = [
    { path: 'specimens/settings/copied.html', hash: HASH_A, bytes: 64 },
    {
      path: 'specimens/settings/own.html',
      hash: HASH_C.replace('c', 'd'),
      bytes: 900,
    },
    { path: 'a-line.json', hash: HASH_B, bytes: 63 },
  ]

  // Act
  const copies = copiedFiles(files, ledger)

  // Assert
  expect(copies).toEqual(['specimens/settings/copied.html'])
})

test('every reason a file can stay out has a meaning that says what kind of file it is', () => {
  // Arrange
  const reasons = Object.keys(NOT_BROUGHT_IN_REASONS)

  // Act
  const meanings = Object.values(NOT_BROUGHT_IN_REASONS)

  // Assert
  expect(reasons).toEqual([
    'plumbing',
    'fixture',
    'shared-code',
    'capture-script',
    'test-output',
    'log',
    'index-page',
    'build-output',
    'recording',
    'dead-end',
    'duplicate',
    'product-specific',
    'reference-material',
  ])
  expect(meanings.every((meaning) => meaning.length > 10)).toBe(true)
})

test('the ledger of the repository agrees with the catalog: every variant, entry and check a row names exists, and every source hash of a variant has a row', () => {
  // Arrange
  const ledger = readSourceLedger()
  const catalog = loadCatalog()

  // Act
  const problems = ledgerProblems(ledger, catalog)

  // Assert
  expect(problems).toEqual([])
})

test('the ledger file holds no path: it has no slash, no backslash and no file extension, only hashes, ids, numbers and reasons', () => {
  // Arrange
  const text = readFileSync(SOURCE_LEDGER_FILE, 'utf8')

  // Act
  const pathLikeParts = text.match(/[\\/]|\.[a-z]{2,4}\b/gu)

  // Assert
  expect(pathLikeParts).toBeNull()
})

test('refuses duplicate mui-storybook item names, empty destination lists, path-like item identifiers and a reason to leave an item out that is not on the list', () => {
  // Arrange
  const validRow = {
    item: 'SingleColumnLayout',
    kind: 'layout',
    destinations: [
      { kind: 'variant', variant: 'settings--sticky-headings', added: true },
    ],
  }
  const duplicateText = ledgerTextWith({ muiStorybook: [validRow, validRow] })
  const emptyDestinationsText = ledgerTextWith({
    muiStorybook: [
      { item: 'SingleColumnLayout', kind: 'layout', destinations: [] },
    ],
  })
  const pathLikeItemText = ledgerTextWith({
    muiStorybook: [
      {
        item: 'Breakpoints.mdx',
        kind: 'document',
        destinations: [{ kind: 'not-brought-in', reason: 'library-specific' }],
      },
    ],
  })
  const listedReasonText = ledgerTextWith({
    muiStorybook: [
      {
        item: 'Breakpoints',
        kind: 'document',
        destinations: [{ kind: 'not-brought-in', reason: 'library-specific' }],
      },
    ],
  })
  const unlistedReasonText = ledgerTextWith({
    muiStorybook: [
      {
        item: 'Breakpoints',
        kind: 'document',
        destinations: [{ kind: 'not-brought-in', reason: 'too-hard' }],
      },
    ],
  })

  // Act
  const parseDuplicate = () => parseSourceLedger(duplicateText)
  const parseEmpty = () => parseSourceLedger(emptyDestinationsText)
  const parsePathLike = () => parseSourceLedger(pathLikeItemText)
  const listedReason = parseSourceLedger(listedReasonText).muiStorybook
  const parseUnlistedReason = () => parseSourceLedger(unlistedReasonText)

  // Assert
  expect(parseDuplicate).toThrow(/an item has one row\./u)
  expect(parseEmpty).toThrow(/destinations/u)
  expect(parsePathLike).toThrow(/letters, digits or hyphens only/u)
  expect(listedReason).toHaveLength(1)
  expect(parseUnlistedReason).toThrow(/expected "library-specific"/u)
})

test('names missing mui-storybook variants, entries, out-of-range checks and out-of-order item names', () => {
  // Arrange
  const ledger = parseSourceLedger(
    ledgerTextWith({
      files: [
        {
          hash: HASH_A,
          to: { kind: 'variant', variant: 'settings--sticky-headings' },
        },
      ],
      muiStorybook: [
        {
          item: 'ZebraLayout',
          kind: 'layout',
          destinations: [
            { kind: 'variant', variant: 'settings--gone', added: true },
            { kind: 'entry', entry: 'missing-entry' },
          ],
        },
        {
          item: 'AlphaDoc',
          kind: 'document',
          destinations: [
            { kind: 'check', entry: 'settings', check: 9, added: true },
            { kind: 'check', entry: 'missing-entry', check: 1, added: true },
          ],
        },
      ],
    }),
  )

  // Act
  const problems = ledgerProblems(ledger, SMALL_CATALOG)

  // Assert
  expect(problems).toEqual([
    'The mui-storybook item "ZebraLayout" names the variant "settings--gone", which does not exist.',
    'The mui-storybook item "ZebraLayout" names the entry "missing-entry", which does not exist.',
    'The mui-storybook item "AlphaDoc" names check 9 of the entry "settings", which has 3.',
    'The mui-storybook item "AlphaDoc" names a check of the entry "missing-entry", which does not exist.',
    'The mui-storybook rows are not in the order of their item names.',
  ])
})

test('records all 52 laststance/mui-storybook items with their exact counts and valid inventory rows (#170)', () => {
  // Arrange
  const ledger = readSourceLedger()
  const inventoryRowNames = new Set(readInventory().rows.map((row) => row.name))

  // Act
  const byKind = {
    layout: ledger.muiStorybook.filter((row) => row.kind === 'layout'),
    'design-token': ledger.muiStorybook.filter(
      (row) => row.kind === 'design-token',
    ),
    'page-example': ledger.muiStorybook.filter(
      (row) => row.kind === 'page-example',
    ),
    document: ledger.muiStorybook.filter((row) => row.kind === 'document'),
  }
  const addedVariantsOf = (rows: typeof ledger.muiStorybook): number =>
    rows
      .flatMap((row) => row.destinations)
      .filter((dest) => dest.kind === 'variant' && dest.added).length
  const addedEntriesOf = (rows: typeof ledger.muiStorybook): number =>
    rows
      .flatMap((row) => row.destinations)
      .filter((dest) => dest.kind === 'entry').length
  const addedChecks = ledger.muiStorybook
    .flatMap((row) => row.destinations)
    .filter((dest) => dest.kind === 'check' && dest.added)
  const notBroughtInDocs = byKind.document
    .filter((row) =>
      row.destinations.some((dest) => dest.kind === 'not-brought-in'),
    )
    .map((row) => row.item)
  const inventoryRows = ledger.muiStorybook
    .flatMap((row) => row.destinations)
    .filter((dest) => dest.kind === 'inventory-row')
  const missingInventoryRows = inventoryRows
    .filter((dest) => !inventoryRowNames.has(dest.row))
    .map((dest) => dest.row)

  // Assert
  expect(ledger.muiStorybook).toHaveLength(52)
  expect({
    layout: byKind.layout.length,
    'design-token': byKind['design-token'].length,
    'page-example': byKind['page-example'].length,
    document: byKind.document.length,
  }).toEqual({
    layout: 30,
    'design-token': 8,
    'page-example': 4,
    document: 10,
  })
  expect(addedVariantsOf(byKind.layout)).toBe(29)
  expect(
    addedVariantsOf([...byKind['design-token'], ...byKind['page-example']]),
  ).toBe(13)
  expect(addedVariantsOf(byKind.document)).toBe(3)
  expect(addedVariantsOf(ledger.muiStorybook)).toBe(45)
  expect(addedEntriesOf(byKind.layout)).toBe(7)
  expect(
    addedEntriesOf([...byKind['design-token'], ...byKind['page-example']]),
  ).toBe(3)
  expect(addedEntriesOf(byKind.document)).toBe(3)
  expect(addedEntriesOf(ledger.muiStorybook)).toBe(13)
  expect(addedChecks).toHaveLength(4)
  expect(notBroughtInDocs).toEqual([
    'Customization',
    'GettingStarted',
    'Introduction',
    'Theming',
  ])
  expect(inventoryRows).toEqual([])
  expect(missingInventoryRows).toEqual([])
})
