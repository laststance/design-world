/**
 * What the sample of a partly published site is: Drawer published with its Overlay variant checked, every other entry
 * and variant a draft, whatever the real content says. The production build of it is the one state no other build has
 * (a published entry beside a draft, a checked variant beside drafts), where something of a draft could slip through.
 */

/** The entry the sample publishes. */
const PUBLISHED_ENTRY = 'content/atlas/components/drawer.mdx'

/** The variant the sample has the owner check. */
const CHECKED_VARIANT = 'variants/drawer/drawer--overlay.json'

/** The line of an entry's frontmatter that says whether it is published. */
const DRAFT_LINE = /^draft: (?:true|false)$/mu

/** The line of a variant's file that says whether the owner has checked it. */
const STATUS_LINE = /^ {2}"status": "(?:draft|checked)"/mu

/**
 * Replaces the one line of a file that says whether it is published.
 *
 * @param path - The file's path, for the error.
 * @param text - The file's text.
 * @param line - What the line looks like.
 * @param replacement - What it says in the sample.
 * @returns The text with the line replaced.
 * @throws When the file has no such line: the sample would show the real state instead of its own.
 */
function withLine(
  path: string,
  text: string,
  line: RegExp,
  replacement: string,
): string {
  if (!line.test(text)) {
    throw new Error(`${path} has no line like ${String(line)}.`)
  }
  return text.replace(line, replacement)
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
 * asInSample('content/atlas/components/drawer.mdx', '---\\ndraft: true\\n---\\n') // => '---\\ndraft: false\\n---\\n'
 * asInSample('content/atlas/components/modal.mdx', '---\\ndraft: true\\n---\\n') // => '---\\ndraft: true\\n---\\n'
 * ```
 */
export function asInSample(path: string, text: string): string {
  const isEntry =
    /^content\/atlas\/[^/]+\/[^/]+\.mdx$/u.test(path) &&
    !path.endsWith('/index.mdx')
  if (isEntry) {
    return withLine(
      path,
      text,
      DRAFT_LINE,
      `draft: ${String(path !== PUBLISHED_ENTRY)}`,
    )
  }
  // Every variant's file carries its status
  if (/^variants\/[^/]+\/[^/]+\.json$/u.test(path)) {
    return withLine(
      path,
      text,
      STATUS_LINE,
      `  "status": "${path === CHECKED_VARIANT ? 'checked' : 'draft'}"`,
    )
  }
  return text
}
