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
