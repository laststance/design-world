import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

import type { Entry, Variant } from './catalog.ts'
import { ENTRY_ID, VARIANT_ID } from './schemas.ts'

/**
 * The file the ledger of destinations is kept in, from the project's root. It records where each file and each
 * session of the owner's tried ideas went (`PRODUCT_GOAL.md`, "載せるもの 2"): a variant, a check sentence of an entry,
 * or "not brought in" with a reason. It holds hashes, ids and numbers only, never a path, a file name or a sentence of
 * the owner's. {@link readSourceLedger} is the one reader of it.
 */
export const SOURCE_LEDGER_FILE = 'lib/source-ledger.json'

/**
 * How many bytes a file of the repository must have before its hash can show a copy. An empty file, or one line of
 * configuration, has the same hash in every project, so a match of that size proves nothing; a file of this size or
 * more that the ledger records is the owner's file copied in.
 */
const SHORTEST_PROVABLE_COPY = 64

/** The first characters of a hash that a message shows: enough to find the row, short enough to read. */
const SHOWN_HASH_LENGTH = 12

/** The reasons a file is not brought in, each with what it means. A row names one of them and says nothing else. */
const REASONS = [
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
] as const

/** One reason a file is not brought in. */
type NotBroughtInReason = (typeof REASONS)[number]

/**
 * What each reason of a "not brought in" row means. The script's rules and the README read this list, so that a reason
 * stands for one thing, and no sentence of the owner's is needed to say why a file stayed out.
 */
export const NOT_BROUGHT_IN_REASONS: Readonly<
  Record<NotBroughtInReason, string>
> = {
  plumbing:
    "a configuration, manifest, lock file, package file or build set-up of the trial's own harness",
  fixture: 'sample data that the ideas of the trial read',
  'shared-code':
    'code that every idea of the trial shares: its fake application, its mock back end; each specimen writes its own fake application',
  'capture-script':
    'a script that takes the trial’s screenshots or runs its checks',
  'test-output': 'a test of the trial’s code, or the result of a verification',
  log: 'the log of a run',
  'index-page': 'a page that only links the ideas of the trial together',
  'build-output': 'something a build wrote',
  recording:
    'a screen recording of a run that no specimen needed, because the picture and the words give the idea whole',
  'dead-end':
    'what an idea that went nowhere left behind, and says nothing about a pattern',
  duplicate: 'the same content as another file, under another name',
  'product-specific':
    'it says something about the product the ideas were tried in, and nothing about the pattern',
  'reference-material':
    'a reference the owner collected from somebody else, which stays out because other people’s material does',
}

/** A SHA-256 as 64 characters of 0-9 and a-f. */
const HASH = z.string().regex(/^[0-9a-f]{64}$/u, {
  error: 'Write a SHA-256: 64 characters of 0-9 and a-f.',
})

/**
 * Where a file went: into a variant, into a check sentence of an entry, or nowhere, with the reason.
 *
 * - `variant`: the idea the file belongs to became this variant.
 * - `check`: the file gave a check sentence to this entry; `check` is the sentence's 1-based place in the entry's `checks`.
 * - `not-brought-in`: the file stays out, for one of the {@link NOT_BROUGHT_IN_REASONS}.
 */
const DESTINATION = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('variant'), variant: VARIANT_ID }),
  z.strictObject({
    kind: z.literal('check'),
    entry: ENTRY_ID,
    check: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal('not-brought-in'),
    reason: z.enum(REASONS),
  }),
])

/** The kinds of item brought in or reviewed from the public `laststance/mui-storybook` repository. */
const MUI_STORYBOOK_KINDS = [
  'layout',
  'design-token',
  'page-example',
  'document',
] as const

/** Reasons an item of `laststance/mui-storybook` stays out, whole or in part. */
const MUI_STORYBOOK_REASONS = ['library-specific'] as const

/** One reason an item of `laststance/mui-storybook` is not brought in. */
type MuiStorybookNotBroughtInReason = (typeof MUI_STORYBOOK_REASONS)[number]

/**
 * What each reason of a `muiStorybook` `not-brought-in` destination means.
 */
export const MUI_STORYBOOK_NOT_BROUGHT_IN_REASONS: Readonly<
  Record<MuiStorybookNotBroughtInReason, string>
> = {
  'library-specific':
    'teaches MUI installation, overview or MUI-only APIs rather than a general interface pattern',
}

/** An item identifier from `laststance/mui-storybook` (no slashes or file extensions). */
const MUI_STORYBOOK_ITEM_ID = z.string().regex(/^[A-Za-z][A-Za-z0-9-]*$/u, {
  error: 'Write the item identifier with letters, digits or hyphens only.',
})

/** A row name from `lib/inventory.json` (no slashes or file extensions). */
const INVENTORY_ROW_NAME = z
  .string()
  .trim()
  .min(1)
  .regex(/^[^\\/.]+$/u, {
    error: 'Write the inventory row name without slashes or dots.',
  })

/**
 * One destination of an item from `laststance/mui-storybook`: a variant, a new entry, a check sentence on an entry,
 * an inventory row still awaiting its entry, or a reason it stayed out.
 */
const MUI_STORYBOOK_DESTINATION = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('variant'),
    variant: VARIANT_ID,
    added: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('entry'),
    entry: ENTRY_ID,
  }),
  z.strictObject({
    kind: z.literal('check'),
    entry: ENTRY_ID,
    check: z.int().min(1),
    added: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('inventory-row'),
    row: INVENTORY_ROW_NAME,
    issue: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal('not-brought-in'),
    reason: z.enum(MUI_STORYBOOK_REASONS),
  }),
])

/** One item from `laststance/mui-storybook` (30 layouts, 8 design tokens, 4 page examples, 10 documents). */
const MUI_STORYBOOK_ROW = z.strictObject({
  item: MUI_STORYBOOK_ITEM_ID,
  kind: z.enum(MUI_STORYBOOK_KINDS),
  destinations: z.array(MUI_STORYBOOK_DESTINATION).min(1),
})

/** One file's row: the SHA-256 of its bytes and where it went. Files with the same bytes share one row. */
const FILE_ROW = z.strictObject({ hash: HASH, to: DESTINATION })

/**
 * One session's row. `hash` is the hash of the session's listing (the file hashes of the session, sorted and joined
 * by newlines). `manifest` is the hash of the session's own manifest file when it has one, and else the hash of the
 * listing of the files that stand directly in its folder. `entry` is the entry the session became.
 */
const SESSION_ROW = z.strictObject({
  hash: HASH,
  manifest: HASH,
  entry: ENTRY_ID,
})

/** The ledger: its day, a row for each session, a row for each distinct file hash, and the public `mui-storybook` items. */
const LEDGER = z
  .strictObject({
    generatedOn: z.iso.date(),
    sessions: z.array(SESSION_ROW),
    files: z.array(FILE_ROW),
    muiStorybook: z.array(MUI_STORYBOOK_ROW),
  })
  .superRefine((ledger, context) => {
    const sessionHashes = new Set<string>()
    ledger.sessions.forEach((row, index) => {
      // A session has one row: a second one would count it twice
      if (sessionHashes.has(row.hash)) {
        context.addIssue({
          code: 'custom',
          path: ['sessions', index, 'hash'],
          message: `is on a row already (${shown(row.hash)}): a session has one row.`,
        })
      }
      sessionHashes.add(row.hash)
    })
    const fileHashes = new Set<string>()
    ledger.files.forEach((row, index) => {
      // Files with the same bytes share a row: a second one would count them twice
      if (fileHashes.has(row.hash)) {
        context.addIssue({
          code: 'custom',
          path: ['files', index, 'hash'],
          message: `is on a row already (${shown(row.hash)}): files with the same bytes share one row.`,
        })
      }
      fileHashes.add(row.hash)
    })
    const muiItems = new Set<string>()
    ledger.muiStorybook.forEach((row, index) => {
      // Each mui-storybook item has one row so counts stay exact
      if (muiItems.has(row.item)) {
        context.addIssue({
          code: 'custom',
          path: ['muiStorybook', index, 'item'],
          message: `is on a row already (${row.item}): an item has one row.`,
        })
      }
      muiItems.add(row.item)
    })
  })

/** The ledger of destinations, read and checked. */
export type SourceLedger = z.infer<typeof LEDGER>

/**
 * What a walk of the owner's folders found for one session: the hash of each of its files, and its manifest hash.
 * `scripts/source-ledger-walk.ts` makes it; {@link walkProblems} compares it with the ledger.
 */
export interface WalkedSession {
  /** The SHA-256 of each file of the session, in no order; two files with the same bytes give the same hash twice. */
  readonly files: readonly string[]
  /** The hash of the session's manifest file, or of the listing of the files directly in its folder. */
  readonly manifest: string
}

/**
 * Shortens a hash to what a message shows.
 *
 * @param hash - A SHA-256.
 * @returns Its first characters.
 */
function shown(hash: string): string {
  return hash.slice(0, SHOWN_HASH_LENGTH)
}

/**
 * Checks the text of a ledger file against its schema and hands the ledger out.
 *
 * The reader of the file calls it ({@link readSourceLedger}), and so do the tests that hand it a wrong file.
 *
 * @param text - The file's text: JSON.
 * @returns The ledger.
 * @throws When the text is no JSON, or a hash, a destination, an id or a reason is wrong, or a hash stands on two
 * rows: the error names each problem with its place.
 *
 * @example
 * ```ts
 * parseSourceLedger(text).files[0]?.to.kind // => 'variant'
 * ```
 */
export function parseSourceLedger(text: string): SourceLedger {
  const parsed = LEDGER.safeParse(JSON.parse(text))
  // A wrong file fails at once, with every problem named by its place
  if (!parsed.success) {
    throw new Error(`${SOURCE_LEDGER_FILE}:\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}

/**
 * Reads the ledger file of a project.
 *
 * It is the one reader of the file: the local script (`pnpm sources:ledger`), the consistency test and the test that
 * looks for a copied file call it.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @returns The ledger.
 * @throws When the file is missing or wrong ({@link parseSourceLedger}).
 *
 * @example
 * ```ts
 * readSourceLedger().sessions.length // => 10
 * ```
 */
export function readSourceLedger(
  projectRoot: string = process.cwd(),
): SourceLedger {
  return parseSourceLedger(
    readFileSync(join(projectRoot, SOURCE_LEDGER_FILE), 'utf8'),
  )
}

/**
 * Hashes bytes with SHA-256.
 *
 * The walk of the owner's folders hashes each file with it, and the test that looks for a copied file hashes each file
 * of the repository with it, so that both sides count the same way.
 *
 * @param bytes - The bytes of a file, or text.
 * @returns The SHA-256 as 64 characters of 0-9 and a-f.
 *
 * @example
 * ```ts
 * hashBytes('') // => 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
 * ```
 */
export function hashBytes(bytes: Uint8Array | string): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/**
 * Hashes a list of hashes, the way a session and a folder listing are named: the hashes sorted, joined by newlines,
 * hashed. The order the files were found in, and their names, do not change it, so that a moved file keeps the
 * session's hash and a changed one does not.
 *
 * The walk calls it for a session and for the listing a session without a manifest is known by.
 *
 * @param hashes - The SHA-256 of each file of the list; the same hash twice counts twice.
 * @returns The SHA-256 of the sorted list.
 *
 * @example
 * ```ts
 * hashOfHashes([b, a]) === hashOfHashes([a, b]) // => true
 * ```
 */
export function hashOfHashes(hashes: readonly string[]): string {
  return hashBytes(hashes.toSorted().join('\n'))
}

/**
 * Compares the files of a walk with the file rows of the ledger: a file or a found design with no row, and a row that
 * matches no file.
 *
 * @param walked - The sessions the walk found.
 * @param ledger - The ledger.
 * @param foundDesigns - The SHA-256 of each file of the folder of found designs.
 * @returns One sentence for each file or row that does not agree.
 */
function fileWalkProblems(
  walked: readonly WalkedSession[],
  ledger: SourceLedger,
  foundDesigns: readonly string[],
): string[] {
  const problems: string[] = []
  const sessionFiles = new Set(walked.flatMap((session) => session.files))
  const foundFiles = new Set(foundDesigns)
  const rowedFiles = new Set(ledger.files.map((row) => row.hash))
  // A file the ledger does not know has no destination yet
  for (const hash of [...sessionFiles].toSorted()) {
    // The ledger holds no row for this file
    if (!rowedFiles.has(hash)) {
      problems.push(
        `A file (${shown(hash)}) has no row in ${SOURCE_LEDGER_FILE}: give it a destination.`,
      )
    }
  }
  // A found design the ledger does not know has no destination yet, and is named by its hash
  for (const hash of [...foundFiles].toSorted()) {
    // The ledger holds no row for this capture (a hash a session holds too was named above)
    if (!rowedFiles.has(hash) && !sessionFiles.has(hash)) {
      problems.push(
        `A found design (${shown(hash)}) has no row in ${SOURCE_LEDGER_FILE}: give it a destination.`,
      )
    }
  }
  // A row for a file that is no longer there was written for another file
  for (const hash of [...rowedFiles].toSorted()) {
    // No file of the walk has this row's hash
    if (!sessionFiles.has(hash) && !foundFiles.has(hash)) {
      problems.push(
        `A row of ${SOURCE_LEDGER_FILE} (${shown(hash)}) matches no file of the walk: remove it.`,
      )
    }
  }
  return problems
}

/**
 * Compares the sessions of a walk with the session rows of the ledger: a session with no row, a row with no session,
 * and a row whose manifest is no longer the session's.
 *
 * @param walked - The sessions the walk found.
 * @param ledger - The ledger.
 * @returns One sentence for each session or row that does not agree.
 */
function sessionWalkProblems(
  walked: readonly WalkedSession[],
  ledger: SourceLedger,
): string[] {
  const problems: string[] = []
  const walkedSessions = new Map(
    walked.map((session) => [hashOfHashes(session.files), session.manifest]),
  )
  const rowedSessions = new Map(ledger.sessions.map((row) => [row.hash, row]))
  // A session the ledger does not know has no entry yet
  for (const hash of [...walkedSessions.keys()].toSorted()) {
    // The ledger holds no row for this session
    if (!rowedSessions.has(hash)) {
      problems.push(
        `A session (${shown(hash)}) has no row in ${SOURCE_LEDGER_FILE}: say which entry it became.`,
      )
    }
  }
  // A session row for a session that is not there, or whose manifest is not the one the row names
  for (const row of ledger.sessions.toSorted((a, b) =>
    a.hash.localeCompare(b.hash),
  )) {
    const manifest = walkedSessions.get(row.hash)
    // The row names a session that the walk did not find
    if (manifest === undefined) {
      problems.push(
        `A session row of ${SOURCE_LEDGER_FILE} (${shown(row.hash)}) matches no session of the walk: remove it.`,
      )
    } else if (manifest !== row.manifest) {
      problems.push(
        `The session row ${shown(row.hash)} names the manifest ${shown(row.manifest)}, but the session's manifest is ${shown(manifest)}.`,
      )
    }
  }
  return problems
}

/**
 * Compares a walk of the owner's folders with the ledger, and says each thing that does not agree: a file, a found
 * design or a session with no row, and a row that matches no file.
 *
 * `pnpm sources:ledger` calls it with the walk of this machine; CI cannot, since the folders are not there. The found
 * designs (`PRODUCT_GOAL.md`, "載せるもの 2", "見つけた design") are files with no session: each has a row of its own,
 * by hash, and a capture with no row is named by the first characters of its hash.
 *
 * @param walked - The sessions the walk found.
 * @param ledger - The ledger.
 * @param foundDesigns - The SHA-256 of each file of the folder of the owner's found designs, in no order; the same
 * hash twice counts as one file with a row.
 * @returns One sentence for each disagreement, naming the first characters of the hash; none when all agree.
 *
 * @example
 * ```ts
 * walkProblems(walkSessions(home), readSourceLedger(), walkFoundDesigns(root, home)) // => []
 * ```
 */
export function walkProblems(
  walked: readonly WalkedSession[],
  ledger: SourceLedger,
  foundDesigns: readonly string[],
): string[] {
  return [
    ...fileWalkProblems(walked, ledger, foundDesigns),
    ...sessionWalkProblems(walked, ledger),
  ]
}

/** How many files went where: by the files of the walk, and by the distinct hashes the ledger holds. */
interface DestinationCounts {
  /** The files of the walk, a file with the same bytes as another counted each time. */
  readonly files: number
  /** The distinct file hashes of the walk. */
  readonly hashes: number
  /** The files that became a variant, that gave a check, and that stayed out. */
  readonly filesBy: Readonly<{
    variant: number
    check: number
    notBroughtIn: number
  }>
  /** The same by distinct hashes. */
  readonly hashesBy: Readonly<{
    variant: number
    check: number
    notBroughtIn: number
  }>
}

/**
 * Counts a list of files by their destination: how many went into variants, how many into checks and how many stayed
 * out, by files and by distinct hashes.
 *
 * {@link destinationCounts} counts the files of the sessions with it, and `pnpm sources:ledger` counts the found designs
 * and the two together with it.
 *
 * @param files - The SHA-256 of each file; a file with the same bytes as another is counted each time.
 * @param ledger - The ledger.
 * @returns The counts; a file with no row is in none of the three (the script fails on it before it prints this).
 *
 * @example
 * ```ts
 * countDestinations(walkFoundDesigns(root, home), ledger).hashesBy // => { variant: 98, check: 3, notBroughtIn: 8 }
 * ```
 */
export function countDestinations(
  files: readonly string[],
  ledger: SourceLedger,
): DestinationCounts {
  const kindOf = new Map(ledger.files.map((row) => [row.hash, row.to.kind]))
  const filesBy = { variant: 0, check: 0, notBroughtIn: 0 }
  const hashesBy = { variant: 0, check: 0, notBroughtIn: 0 }
  const hashes = new Set(files)
  const tally = (
    by: { variant: number; check: number; notBroughtIn: number },
    hash: string,
  ): void => {
    const kind = kindOf.get(hash)
    // A hash the ledger lacks is counted nowhere
    if (kind === 'variant') {
      by.variant += 1
    } else if (kind === 'check') {
      by.check += 1
    } else if (kind === 'not-brought-in') {
      by.notBroughtIn += 1
    }
  }
  // Each file of the walk is counted, copies of one another each time
  for (const hash of files) {
    tally(filesBy, hash)
  }
  // Each distinct hash is counted once
  for (const hash of hashes) {
    tally(hashesBy, hash)
  }
  return { files: files.length, hashes: hashes.size, filesBy, hashesBy }
}

/**
 * Counts the files of a walk of the sessions by their destination, so that the script can say how many went into
 * variants, how many into checks and how many stayed out.
 *
 * @param walked - The sessions the walk found.
 * @param ledger - The ledger.
 * @returns The counts; a file with no row is in none of the three (the script fails on it before it prints this).
 *
 * @example
 * ```ts
 * destinationCounts(walked, ledger).filesBy // => { variant: 280, check: 40, notBroughtIn: 256 }
 * ```
 */
export function destinationCounts(
  walked: readonly WalkedSession[],
  ledger: SourceLedger,
): DestinationCounts {
  return countDestinations(
    walked.flatMap((session) => session.files),
    ledger,
  )
}

/**
 * Words the counts of a list of files as the lines the script prints: by files and by distinct hashes, and, when a
 * hash has no row, how many have none, so that a capture with no destination is counted where the counts are read.
 *
 * @param counts - The counts of {@link countDestinations} or {@link destinationCounts}.
 * @returns `Files by destination: ...` and `Distinct hashes by destination: ...`, and `N distinct hashes have no row.`
 * when some have none.
 *
 * @example
 * ```ts
 * destinationLines(counts)[0] // => 'Files by destination: 280 into variants, 40 into checks, 256 not brought in.'
 * ```
 */
export function destinationLines(counts: DestinationCounts): string[] {
  const hashesWithRow =
    counts.hashesBy.variant +
    counts.hashesBy.check +
    counts.hashesBy.notBroughtIn
  const hashesWithoutRow = counts.hashes - hashesWithRow
  return [
    `Files by destination: ${counts.filesBy.variant} into variants, ${counts.filesBy.check} into checks, ${counts.filesBy.notBroughtIn} not brought in.`,
    `Distinct hashes by destination: ${counts.hashesBy.variant} into variants, ${counts.hashesBy.check} into checks, ${counts.hashesBy.notBroughtIn} not brought in.`,
    // A hash with no row is named by the problems; here it is counted
    ...(hashesWithoutRow > 0
      ? [`${hashesWithoutRow} distinct hashes have no row.`]
      : []),
  ]
}

/**
 * The part of the catalog the ledger is checked against: each entry's id and checks, and each variant's id, entry,
 * origin and source. The site's whole catalog has it; a test hands in plain objects.
 */
export interface CatalogForLedger {
  readonly entries: readonly Pick<Entry, 'id' | 'checks'>[]
  readonly variants: readonly Pick<
    Variant,
    'id' | 'entry' | 'origin' | 'sourceHash'
  >[]
}

/**
 * Checks the rows that send a file somewhere: a variant that exists and came from a source, or a check an entry has.
 *
 * @param ledger - The ledger.
 * @param catalog - The part of the catalog the check reads.
 * @returns One sentence for each file row that names something that is not there.
 */
function fileRowProblems(
  ledger: SourceLedger,
  catalog: CatalogForLedger,
): string[] {
  const entries = new Map(catalog.entries.map((entry) => [entry.id, entry]))
  const variants = new Map(
    catalog.variants.map((variant) => [variant.id, variant]),
  )
  return ledger.files.flatMap((row): string[] => {
    const { to } = row
    // A file that went into a variant: the variant must be there, and from a source
    if (to.kind === 'variant') {
      const variant = variants.get(to.variant)
      // The row names a variant that is not in the catalog
      if (variant === undefined) {
        return [
          `The row ${shown(row.hash)} sends a file into the variant "${to.variant}", which does not exist.`,
        ]
      }
      return variant.origin === 'original'
        ? [
            `The row ${shown(row.hash)} sends a file into the variant "${to.variant}", which is "original": only a find or a trial came from a file.`,
          ]
        : []
    }
    // A file that gave a check: the entry must be there and have that check
    if (to.kind === 'check') {
      const entry = entries.get(to.entry)
      // The row names an entry that is not in the catalog
      if (entry === undefined) {
        return [
          `The row ${shown(row.hash)} sends a file into a check of the entry "${to.entry}", which does not exist.`,
        ]
      }
      return to.check > entry.checks.length
        ? [
            `The row ${shown(row.hash)} names check ${to.check} of the entry "${to.entry}", which has ${entry.checks.length}.`,
          ]
        : []
    }
    // A file that stays out names no variant or check to find
    return []
  })
}

/**
 * Checks the session rows: each names an entry that exists and holds a variant that came from a source.
 *
 * @param ledger - The ledger.
 * @param catalog - The part of the catalog the check reads.
 * @returns One sentence for each session row that names an entry that is not there or holds no such variant.
 */
function sessionRowProblems(
  ledger: SourceLedger,
  catalog: CatalogForLedger,
): string[] {
  const entries = new Set(catalog.entries.map((entry) => entry.id))
  return ledger.sessions.flatMap((row): string[] => {
    // A session became an entry, so the entry must be there
    if (!entries.has(row.entry)) {
      return [
        `The session row ${shown(row.hash)} names the entry "${row.entry}", which does not exist.`,
      ]
    }
    const hasVariantFromASource = catalog.variants.some(
      (variant) => variant.entry === row.entry && variant.origin !== 'original',
    )
    return hasVariantFromASource
      ? []
      : [
          `The session row ${shown(row.hash)} names the entry "${row.entry}", which has no variant that came from a source.`,
        ]
  })
}

/**
 * Checks the source hash of each variant: it is the hash of a file row that sends the file into this very variant, or
 * the hash of a session row whose entry is this variant's entry.
 *
 * @param ledger - The ledger.
 * @param catalog - The part of the catalog the check reads.
 * @returns One sentence for each variant whose source the ledger does not hold.
 */
function sourceHashProblems(
  ledger: SourceLedger,
  catalog: CatalogForLedger,
): string[] {
  const fileRows = new Map(ledger.files.map((row) => [row.hash, row.to]))
  const sessionRows = new Map(ledger.sessions.map((row) => [row.hash, row]))
  return catalog.variants.flatMap((variant): string[] => {
    // A variant without a source hash is judged by the schema (DW1108), not here
    if (variant.sourceHash === undefined) {
      return []
    }
    const file = fileRows.get(variant.sourceHash)
    const namesAFileOfIt =
      file?.kind === 'variant' && file.variant === variant.id
    const namesItsSession =
      sessionRows.get(variant.sourceHash)?.entry === variant.entry
    return namesAFileOfIt || namesItsSession
      ? []
      : [
          `The variant "${variant.id}" names the source ${shown(variant.sourceHash)}, which is no row of ${SOURCE_LEDGER_FILE} that sends a file into this variant or names this variant's entry.`,
        ]
  })
}

/**
 * Checks one destination of a `muiStorybook` row against the catalog.
 *
 * @param item - The item identifier for diagnostic messages.
 * @param destination - One destination recorded for the item.
 * @param entries - Live entries keyed by id.
 * @param variants - Live variant ids.
 * @returns One sentence when the destination names a missing variant, entry or check; none otherwise.
 */
function muiStorybookDestinationProblems(
  item: string,
  destination: SourceLedger['muiStorybook'][number]['destinations'][number],
  entries: ReadonlyMap<string, Pick<Entry, 'id' | 'checks'>>,
  variants: ReadonlySet<string>,
): string[] {
  // A variant destination must point to an existing variant in the catalog
  if (destination.kind === 'variant') {
    return variants.has(destination.variant)
      ? []
      : [
          `The mui-storybook item "${item}" names the variant "${destination.variant}", which does not exist.`,
        ]
  }
  // An entry destination must point to an existing entry in the catalog
  if (destination.kind === 'entry') {
    return entries.has(destination.entry)
      ? []
      : [
          `The mui-storybook item "${item}" names the entry "${destination.entry}", which does not exist.`,
        ]
  }
  // A check destination must point to an existing entry with that check index
  if (destination.kind === 'check') {
    const entry = entries.get(destination.entry)
    // Missing entry cannot hold the referenced check
    if (entry === undefined) {
      return [
        `The mui-storybook item "${item}" names a check of the entry "${destination.entry}", which does not exist.`,
      ]
    }
    return destination.check > entry.checks.length
      ? [
          `The mui-storybook item "${item}" names check ${destination.check} of the entry "${destination.entry}", which has ${entry.checks.length}.`,
        ]
      : []
  }
  return []
}

/**
 * Checks every `muiStorybook` row against the catalog.
 *
 * @param ledger - The ledger.
 * @param catalog - The part of the catalog the check reads.
 * @returns One sentence for each destination that names something missing from the catalog.
 */
function muiStorybookRowProblems(
  ledger: SourceLedger,
  catalog: CatalogForLedger,
): string[] {
  const entries = new Map(catalog.entries.map((entry) => [entry.id, entry]))
  const variants = new Set(catalog.variants.map((variant) => variant.id))
  return ledger.muiStorybook.flatMap((row) =>
    row.destinations.flatMap((destination) =>
      muiStorybookDestinationProblems(row.item, destination, entries, variants),
    ),
  )
}

/**
 * Tells whether `muiStorybook` rows stand in ascending order of their item identifier.
 *
 * @param rows - The `muiStorybook` rows of the ledger.
 * @returns Whether every item identifier is greater than the one before it.
 */
function areInOrderOfItems(rows: readonly { item: string }[]): boolean {
  return rows.every(
    (row, index) => index === 0 || (rows[index - 1]?.item ?? '') < row.item,
  )
}

/**
 * Tells whether rows stand in the order of their hashes, each hash after the one before.
 *
 * @param rows - Rows that have a hash.
 * @returns Whether every row's hash is greater than the one before it.
 */
function areInOrderOfHashes(rows: readonly { hash: string }[]): boolean {
  return rows.every(
    (row, index) => index === 0 || (rows[index - 1]?.hash ?? '') < row.hash,
  )
}

/**
 * Checks the ledger against the catalog: everything a row names exists, and every variant that names a source has a
 * row for it. It is the check CI can make, since the owner's folders are not there.
 *
 * - a row that sends a file into a variant names a variant that exists and came from a source (not `original`);
 * - a row that sends a file into a check names an entry that exists and has that many checks;
 * - a session row names an entry that exists and has a variant that came from a source;
 * - every `sourceHash` of a variant is the hash of a file row that sends the file into this variant, or the hash of a
 *   session row whose entry is this variant's entry;
 * - every `muiStorybook` item's variant, entry and check destinations exist in the catalog;
 * - rows stand in deterministic order (by hash for files and sessions, by item id for `muiStorybook`).
 *
 * @param ledger - The ledger.
 * @param catalog - The catalog of the site, or the part of it the check reads ({@link CatalogForLedger}).
 * @returns One sentence for each disagreement; none when all agree.
 *
 * @example
 * ```ts
 * ledgerProblems(readSourceLedger(), loadCatalog()) // => []
 * ```
 */
export function ledgerProblems(
  ledger: SourceLedger,
  catalog: CatalogForLedger,
): string[] {
  return [
    ...fileRowProblems(ledger, catalog),
    ...sessionRowProblems(ledger, catalog),
    ...sourceHashProblems(ledger, catalog),
    ...muiStorybookRowProblems(ledger, catalog),
    // Rows in deterministic order
    ...(areInOrderOfHashes(ledger.files)
      ? []
      : ['The file rows are not in the order of their hashes.']),
    ...(areInOrderOfHashes(ledger.sessions)
      ? []
      : ['The session rows are not in the order of their hashes.']),
    ...(areInOrderOfItems(ledger.muiStorybook)
      ? []
      : ['The mui-storybook rows are not in the order of their item names.']),
  ]
}

/** A file of the repository as the test that looks for copies reads it: where it is, its hash and how long it is. */
export interface RepositoryFile {
  /** The path from the project's root. */
  readonly path: string
  /** The SHA-256 of its bytes. */
  readonly hash: string
  /** How many bytes it has. */
  readonly bytes: number
}

/**
 * Lists the files of the repository that are copies of a file the ledger records: the owner's file brought in whole,
 * which the goal forbids (CEO review decision P3). A file shorter than {@link SHORTEST_PROVABLE_COPY} is never
 * listed, since an empty file or a line of configuration is the same in every project.
 *
 * `copied-files.test.ts` calls it with every file git tracks or would add.
 *
 * @param files - The files of the repository, hashed.
 * @param ledger - The ledger.
 * @returns The paths of the copies; none when no owner's file was brought in.
 *
 * @example
 * ```ts
 * copiedFiles([{ path: 'specimens/a.html', hash: 'ab…', bytes: 900 }], ledger) // => []
 * ```
 */
export function copiedFiles(
  files: readonly RepositoryFile[],
  ledger: SourceLedger,
): string[] {
  const recorded = new Set(ledger.files.map((row) => row.hash))
  return files
    .filter(
      (file) => file.bytes >= SHORTEST_PROVABLE_COPY && recorded.has(file.hash),
    )
    .map((file) => file.path)
}
