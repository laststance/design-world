import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  readSync,
  realpathSync,
} from 'node:fs'
import type { BigIntStats } from 'node:fs'
import { join } from 'node:path'

import { buildCatalog, variantFileReviewHash } from '../lib/catalog.ts'
import {
  entryPlaceOf,
  withFrontmatterValue,
  withSourceSeen,
  withSourcesSeen,
} from '../lib/page-source.ts'
import { useReviewHash } from '../lib/review-hash.ts'

import type { ProjectFiles } from './review-items.ts'
import {
  CHECKED_VARIANTS_FILE,
  variantCheckedWrites,
  withVariantReview,
} from './review-writes.ts'
import type { FileWrite } from './review-writes.ts'

/**
 * What the sample of a partly published site is: Drawer published with its Overlay variant checked, every other entry
 * and variant a draft, whatever the real content says. The production build of it is the one state no other build has
 * (a published entry beside a draft, a checked variant beside drafts), where something of a draft could slip through.
 *
 * It also says where each source stands with the owner, whatever the real content says: the owner opened Drawer's
 * first source to read on 2026-05-31 and no other source, and the build judges that from a moment of its own,
 * 2026-11-27T12:00:00.000Z, 180 days later. From that moment the source was seen 180 days ago, no more, so the page and
 * its Markdown copy say "Seen May 31, 2026"; judged from any later clock it would be "over 180 days ago", which is how
 * the production tests tell a page or a copy that judged from a clock of its own.
 *
 * The copy leaves every source unopened and every variant a draft ({@link asInSample}); the owner's two reviews are
 * then written into it by the review helper's own writers ({@link sampleReviewWrites}), with the hashes the catalog
 * holds them to, so that the sample is published the way the site is.
 */

/** The address of the entry the sample publishes. */
const PUBLISHED_ENTRY = '/atlas/components/drawer'

/** The variant the sample has the owner check. */
const CHECKED_VARIANT = 'variants/drawer/drawer--overlay.json'

/** The day the sample has the owner open the published entry's first source to read. */
const SEEN_DAY = '2026-05-31'

/**
 * The moment the sample's build judges its sources from (`DESIGN_WORLD_BUILD_MOMENT`), 180 days after the owner opened
 * {@link SEEN_SOURCE}, and before any day the tests run on.
 *
 * @example
 * ```ts
 * execFileSync(blume, ['build'], { env: { ...process.env, DESIGN_WORLD_BUILD_MOMENT: SAMPLE_BUILD_MOMENT } })
 * ```
 */
export const SAMPLE_BUILD_MOMENT = '2026-11-27T12:00:00.000Z'

/** A variant's file. */
const VARIANT_FILE = /^variants\/[^/]+\/[^/]+\.json$/u

/** A decision's file. */
const DECISION_FILE = /^content\/decisions\/[^/]+\.mdx?$/u

/**
 * Gives a file of the project as the sample's copy has it before the owner's reviews are written into it: Drawer is
 * published and every other entry a draft, no source of any entry was opened, every variant is a draft, the list of
 * checked variants is empty, a decision is a draft, and every other file stays as it is.
 *
 * The sample's build script calls it for each file it copies; {@link sampleReviewWrites} then gives what the owner's
 * two reviews write.
 *
 * @param path - The file's path from the project root.
 * @param text - The file's text.
 * @returns The text for the sample.
 * @throws When an entry or a variant does not say whether it is published.
 *
 * @example
 * ```ts
 * asInSample('content/atlas/components/drawer.mdx', "---\ndraft: true\nread:\n  - source: a\n    lastSeen: '2026-11-24'\n    reviewHash: 9be1…\n---\n")
 * // => '---\ndraft: false\nread:\n  - source: a\n---\n'
 * asInSample('content/atlas/components/modal.mdx', '---\ndraft: true\n---\n') // => '---\ndraft: true\n---\n'
 * ```
 */
export function asInSample(path: string, text: string): string {
  const entry = entryPlaceOf(path)
  // An entry, whose state is the sample's and whose sources nobody opened; a variant, a draft; any other file as it is
  if (entry !== null) {
    return withSourcesSeen(
      path,
      withFrontmatterValue(
        path,
        text,
        'draft',
        entry.address !== PUBLISHED_ENTRY,
      ),
      [],
    )
  }
  // The owner has checked no variant yet
  if (path === CHECKED_VARIANTS_FILE) {
    return '[]\n'
  }
  // A decision compares variants the sample leaves drafts, so it is a draft itself
  if (DECISION_FILE.test(path)) {
    return withFrontmatterValue(path, text, 'draft', true)
  }
  return VARIANT_FILE.test(path) ? withVariantReview(path, text, null) : text
}

/**
 * Gives what the owner's two reviews write into the sample's copy, by the review helper's own writers: the published
 * entry's first source to read was opened on the sample's day, and the Overlay variant is checked, each with the hash
 * of what was looked at, and the list of checked variants holds the variant.
 *
 * The sample's build script calls it once every file is copied, and writes each file it returns.
 *
 * @param sample - The copy's files as the catalog's reader gives them, and how to read one of them by its path.
 * @returns Each file with its new text.
 * @throws When the copy has no published entry, that entry lists no source to read, or the copy has no Overlay variant:
 * the sample would have nothing to judge.
 *
 * @example
 * ```ts
 * sampleReviewWrites({ files: readCatalogFiles('.published-sample'), read }).map(({ file }) => file)
 * // => ['content/atlas/components/drawer.mdx', 'variants/drawer/drawer--overlay.json', 'content/checked-variants.json']
 * ```
 */
export function sampleReviewWrites(sample: {
  readonly files: ProjectFiles
  readonly read: (file: string) => string
}): FileWrite[] {
  const catalog = buildCatalog({ ...sample.files, showDrafts: true })
  const entry = catalog.entries.find(
    ({ address }) => address === PUBLISHED_ENTRY,
  )
  const firstSource = entry?.read[0]
  // The sample judges the state of one opened source: an entry without one gives it nothing to judge
  if (entry === undefined || firstSource === undefined) {
    throw new Error(
      `The entry at ${PUBLISHED_ENTRY} has no source 1 under "read" for the owner to have opened.`,
    )
  }
  const variant = sample.files.variantFiles.find(
    ({ path }) => path === CHECKED_VARIANT,
  )
  // The sample shows one checked variant beside drafts
  if (variant === undefined) {
    throw new Error(`${CHECKED_VARIANT} is missing: the sample checks it.`)
  }
  return [
    {
      file: entry.file,
      text: withSourceSeen(entry.file, sample.read(entry.file), {
        list: 'read',
        index: 0,
        day: SEEN_DAY,
        reviewHash: useReviewHash(firstSource),
      }),
    },
    ...variantCheckedWrites({
      file: CHECKED_VARIANT,
      text: sample.read(CHECKED_VARIANT),
      id: CHECKED_VARIANT.replace(/^.*\/|\.json$/gu, ''),
      reviewHash: variantFileReviewHash(variant),
      checkedList: sample.read(CHECKED_VARIANTS_FILE),
    }),
  ]
}

/** The files whose text the sample may change; everything else is copied as bytes (the stills are pictures). */
const CONTENT_FILE = /^(?:content|variants)\/.*\.(?:mdx?|json)$/u

/**
 * How a file of the project is opened for the sample: to read, never through a link in its place (`O_NOFOLLOW`), and
 * without waiting for a writer when a named pipe stands there (`O_NONBLOCK`, which a regular file ignores).
 */
const OPEN_FILE_ITSELF =
  constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK

/**
 * Names what stands at a path of the project in place of a regular file, for the error that stops the sample.
 *
 * @param stats - What `fstat` says of what was opened there.
 * @returns "a folder", "a named pipe", or "a device or a socket".
 */
function kindOf(stats: BigIntStats): string {
  // A folder is what a checkout most often holds in a file's place
  if (stats.isDirectory()) {
    return 'a folder'
  }
  // Beside a named pipe, a device or a socket is all that fstat can say of a path opened without following a link
  return stats.isFIFO() ? 'a named pipe' : 'a device or a socket'
}

/**
 * Opens a file of the project as {@link OPEN_FILE_ITSELF} says.
 *
 * @param file - The file's full path.
 * @param path - The file's path from the project root, for the error.
 * @returns The descriptor of what was opened; the caller closes it.
 * @throws When a link stands there, naming the file; when the file cannot be opened.
 */
function openFileItself(file: string, path: string): number {
  try {
    return openSync(file, OPEN_FILE_ITSELF)
  } catch (error) {
    // The system refuses to open a link in the file's place
    if (error instanceof Error && 'code' in error && error.code === 'ELOOP') {
      throw new Error(`${path} is a link: put the file itself there.`)
    }
    throw error
  }
}

/**
 * Makes sure that what was opened for a file of the project is that file, in its own place. `O_NOFOLLOW` looks at the
 * file's own name only: the system follows a link in place of a folder on the way, which would open a file of the
 * same name in any folder of the machine. So, once the file is open, its path must lead to its place through real
 * folders, no link on the way, and the file at that place must be the one opened (the same device and inode), which a
 * folder swapped for a link just before the open and back just after it would leave apart. The path is looked at
 * first: a link that stood on the way at the open and is gone by then leaves another file at the place, and one that
 * is still there is seen on the path.
 *
 * Each look finds the path anew from the project's folder: Node has no `openat`, which would open each folder of the
 * way, and the file, through the folder before it, and no look can hold the path still for the next one. A process
 * that swaps a folder on the way for a link at the open, back for the look at the path and for a link again for the
 * look at the place can still pass a file from elsewhere off as the project's; so the looks are made again once the
 * file is read, and such a process must also swap the folder back and forth, in time, between those two. That narrows
 * the window; it does not close it.
 *
 * {@link sampleFileOf} calls it once the file is open, before it reads a byte, and again once it has read them.
 *
 * @param opened - What `fstat` says of what was opened.
 * @param projectRoot - The project's folder, which may itself be reached through a link.
 * @param path - The file's path from the project root.
 * @throws When the path leads elsewhere through a link, or when the file at its place is not the one opened, naming
 * it.
 */
function assertOpenedInItsPlace(
  opened: BigIntStats,
  projectRoot: string,
  path: string,
): void {
  const place = join(realpathSync(projectRoot), path)
  // A link on the way, or in the file's own place by now, leads out of the project's folders
  if (realpathSync(join(projectRoot, path)) !== place) {
    throw new Error(
      `${path} is reached through a link: put each folder on its way, and the file, there themselves.`,
    )
  }
  const found = lstatSync(place, { bigint: true })
  // Another file stands at the place than the one opened: a folder or the file was swapped meanwhile
  if (found.dev !== opened.dev || found.ino !== opened.ino) {
    throw new Error(
      `${path} changed while it was opened: build the sample again once nothing else changes the project.`,
    )
  }
}

/**
 * Reads a file again through its descriptor, from its start to its end, or until it has the bytes asked for: each read
 * takes what it gives (a read may give fewer bytes than it asked for, and the next one goes on from there), and only a
 * read that gives nothing ends the file.
 *
 * {@link sampleFileOf} calls it for the second reading, asking for one byte more than the first gave, so that a file
 * that grew shows.
 *
 * @param descriptor - The file's descriptor.
 * @param upTo - How many bytes to ask for at most.
 * @returns The bytes read, from the file's start.
 */
function bytesFromStart(descriptor: number, upTo: number): Buffer {
  const buffer = Buffer.alloc(upTo)
  let filled = 0
  let bytesRead = -1
  // Each read goes on where the one before it stopped, until the end of the file or the bytes asked for
  while (bytesRead !== 0 && filled < upTo) {
    bytesRead = readSync(descriptor, buffer, filled, upTo - filled, filled)
    filled += bytesRead
  }
  return buffer.subarray(0, filled)
}

/**
 * Makes sure that a file of the project did not change while the sample read it: its size and its modification and
 * change times, as its descriptor tells them, are the same after the two readings as before them, the first reading
 * gave as many bytes as that size, and the second, through the same descriptor from the file's start to its end and a
 * byte further ({@link bytesFromStart}), gave the same bytes and no more. A file written in its place while it is read
 * (cut short, written again, its modification time set back after) would otherwise give the sample some of its old
 * bytes and some of its new ones, or none; a write that falls within one tick of the clock by which a disk keeps a
 * file's times leaves the times as they were, and the second reading still shows it, as it shows a file that grew.
 * Node gives no snapshot of a file, so a change that neither the times nor the two readings show is not seen.
 *
 * {@link sampleFileOf} calls it once it has read the file twice.
 *
 * @param before - What `fstat` said of the file before the readings.
 * @param after - What `fstat` says of it after them.
 * @param bytes - What the first reading gave.
 * @param bytesAgain - What the second reading gave ({@link bytesFromStart}).
 * @param path - The file's path from the project root, for the error.
 * @throws When any of those differ, naming the file.
 */
function assertUnchangedWhileRead(
  before: BigIntStats,
  after: BigIntStats,
  bytes: Buffer,
  bytesAgain: Buffer,
  path: string,
): void {
  // Another size or time after the readings than before them, another number of bytes read than the size, or other
  // bytes at the second reading than at the first
  if (
    after.size !== before.size ||
    after.mtimeNs !== before.mtimeNs ||
    after.ctimeNs !== before.ctimeNs ||
    BigInt(bytes.length) !== before.size ||
    !bytesAgain.equals(bytes)
  ) {
    throw new Error(
      `${path} changed while it was read: build the sample again once nothing else changes the project.`,
    )
  }
}

/**
 * Reads a file of the project for the sample, as the sample has it ({@link asInSample}). A link is refused: read, it
 * would put whatever file of the machine it points to into the sample as a file of its own, where the catalog's check
 * of links can no longer see it, and the sample's build would ship it (a linked still, at the still's address). The
 * file is opened once, never through a link, then found at its own place, reached through real folders only
 * ({@link assertOpenedInItsPlace}), before it is read and again after, and checked and read twice through that one
 * descriptor, so that a link swapped in for the file, or for a folder on its way and left there, cannot be read
 * instead; anything else that is no regular file is refused too, and so is a file that changed while it was read
 * ({@link assertUnchangedWhileRead}: its size and times, and the two readings). A folder swapped for a link and back
 * between each of those looks, which Node cannot rule out, is the limit of what it can see; and Node gives no snapshot
 * of a file, so a change that neither the times nor the two readings show is not seen.
 *
 * The sample's build script calls it for each file it copies.
 *
 * @param projectRoot - The project's folder.
 * @param path - The file's path from the project root.
 * @returns The file's content for the sample: the text of an entry's or a variant's file, the bytes of any other.
 * @throws When the file is a link or is reached through one, when it changed while it was opened or read, or when it is
 * a folder or anything else that is no regular file, naming it; when an entry or a variant does not say whether it is
 * published.
 *
 * @example
 * ```ts
 * sampleFileOf(process.cwd(), 'variants/drawer/drawer--overlay.json') // => '{\n  "id": "drawer--overlay", …, "status": "checked"\n}\n'
 * sampleFileOf(process.cwd(), 'variants/drawer/drawer--overlay.png') // => <Buffer 89 50 4e 47 …>
 * sampleFileOf(process.cwd(), 'variants/drawer') // throws 'variants/drawer is a folder, not a file: put the file itself there.'
 * ```
 */
export function sampleFileOf(
  projectRoot: string,
  path: string,
): string | Buffer {
  const descriptor = openFileItself(join(projectRoot, path), path)
  try {
    // In full: a number cannot hold every inode a disk gives
    const opened = fstatSync(descriptor, { bigint: true })
    assertOpenedInItsPlace(opened, projectRoot, path)
    // What was opened is what is checked and what is read
    if (!opened.isFile()) {
      throw new Error(
        `${path} is ${kindOf(opened)}, not a file: put the file itself there.`,
      )
    }
    const bytes = readFileSync(descriptor)
    // Once more through the same descriptor, to the file's end and a byte further: a write its times do not show, or a
    // file that grew, can show in the bytes
    const bytesAgain = bytesFromStart(descriptor, bytes.length + 1)
    // What the descriptor says after both readings: a file written in its place meanwhile is not what it said before
    assertUnchangedWhileRead(
      opened,
      fstatSync(descriptor, { bigint: true }),
      bytes,
      bytesAgain,
      path,
    )
    // Once more after the read: a folder swapped for a link for the looks before it must be swapped again for these
    assertOpenedInItsPlace(opened, projectRoot, path)
    // An entry's or a variant's text as the sample has it; any other file's bytes as they are
    return CONTENT_FILE.test(path)
      ? asInSample(path, bytes.toString('utf8'))
      : bytes
  } finally {
    closeSync(descriptor)
  }
}
