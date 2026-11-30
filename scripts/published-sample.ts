import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readFileSync,
} from 'node:fs'
import type { Stats } from 'node:fs'
import { join } from 'node:path'

import { entryPlaceOf, withFrontmatterValue } from '../lib/page-source.ts'

/**
 * What the sample of a partly published site is: Drawer published with its Overlay variant checked, every other entry
 * and variant a draft, whatever the real content says. The production build of it is the one state no other build has
 * (a published entry beside a draft, a checked variant beside drafts), where something of a draft could slip through.
 */

/** The address of the entry the sample publishes. */
const PUBLISHED_ENTRY = '/atlas/components/drawer'

/** The variant the sample has the owner check. */
const CHECKED_VARIANT = 'variants/drawer/drawer--overlay.json'

/** A variant's file. */
const VARIANT_FILE = /^variants\/[^/]+\/[^/]+\.json$/u

/**
 * Gives a variant's file with the status the sample wants of it.
 *
 * @param path - The file's path.
 * @param text - The file's text.
 * @returns The file's text for the sample.
 * @throws When the file is no JSON, or does not say whether the owner has checked the variant.
 */
function variantInSample(path: string, text: string): string {
  const variant: unknown = JSON.parse(text)
  // Every variant's file carries its status: one without it would show the real state instead of the sample's
  if (
    typeof variant !== 'object' ||
    variant === null ||
    !('status' in variant)
  ) {
    throw new Error(`${path} has no "status".`)
  }
  const status = path === CHECKED_VARIANT ? 'checked' : 'draft'
  return `${JSON.stringify({ ...variant, status }, null, 2)}\n`
}

/**
 * Gives a file of the project as the sample has it: an entry or a variant says what the sample wants of it, every other
 * file stays as it is.
 *
 * The sample's build script calls it for each file it copies.
 *
 * @param path - The file's path from the project root.
 * @param text - The file's text.
 * @returns The text for the sample.
 * @throws When an entry or a variant does not say whether it is published.
 *
 * @example
 * ```ts
 * asInSample('content/atlas/components/drawer.mdx', '---\ndraft: true\n---\n') // => '---\ndraft: false\n---\n'
 * asInSample('content/atlas/components/modal.mdx', '---\ndraft: true\n---\n') // => '---\ndraft: true\n---\n'
 * ```
 */
export function asInSample(path: string, text: string): string {
  const entry = entryPlaceOf(path)
  if (entry !== null) {
    return withFrontmatterValue(
      path,
      text,
      'draft',
      entry.address !== PUBLISHED_ENTRY,
    )
  }
  return VARIANT_FILE.test(path) ? variantInSample(path, text) : text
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
function kindOf(stats: Stats): string {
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
 * Reads a file of the project for the sample, as the sample has it ({@link asInSample}). A link is refused: read, it
 * would put whatever file of the machine it points to into the sample as a file of its own, where the catalog's check
 * of links can no longer see it, and the sample's build would ship it (a linked still, at the still's address). The
 * file is opened once, never through a link, and checked and read through that one descriptor, so that a link swapped
 * in after the check cannot be read instead; anything else that is no regular file is refused too.
 *
 * The sample's build script calls it for each file it copies.
 *
 * @param projectRoot - The project's folder.
 * @param path - The file's path from the project root.
 * @returns The file's content for the sample: the text of an entry's or a variant's file, the bytes of any other.
 * @throws When the file is a link, or a folder or anything else that is no regular file, naming it; when an entry or a
 * variant does not say whether it is published.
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
    const stats = fstatSync(descriptor)
    // What was opened is what is checked and what is read
    if (!stats.isFile()) {
      throw new Error(
        `${path} is ${kindOf(stats)}, not a file: put the file itself there.`,
      )
    }
    const bytes = readFileSync(descriptor)
    // An entry's or a variant's text as the sample has it; any other file's bytes as they are
    return CONTENT_FILE.test(path)
      ? asInSample(path, bytes.toString('utf8'))
      : bytes
  } finally {
    closeSync(descriptor)
  }
}
