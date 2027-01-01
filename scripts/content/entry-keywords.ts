import { parseDocument } from 'yaml'

import { TERM_KEYS } from '../../lib/schemas.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

/** A page file: its frontmatter between two lines of dashes, then its body. */
const PAGE = /^---\r?\n(?<frontmatter>[\s\S]*?)\r?\n---(?<body>\r?\n[\s\S]*|)$/u

/**
 * Gives an entry's file with the search keywords its names, kinds and descriptions derive
 * ({@link deriveSearchKeywords}), written under `search.keywords` using single quotes where YAML requires quotes
 * (matching Prettier); every other line of the file stays as it is written. A page that is no entry, and an entry whose
 * names or descriptions the schema refuses, come back unchanged: the catalog reports what is wrong with them.
 *
 * `pnpm keywords:fix` calls it for every page under `content/atlas/`, so that an author never types the keywords.
 *
 * @param text - The file's text.
 * @returns The file's text with the derived keywords, or the same text when there is nothing to derive from.
 *
 * @example
 * ```ts
 * withDerivedKeywords('---\ntype: term\notherNames:\n  - side panel\ndescribedAs:\n  - panel that slides in\n  - opens beside a list\ndescribedAsJa:\n  - 横から出るパネル\n  - 一覧の横に開く\n---\n')
 * // => the same file with "search:\n  keywords:\n    - side panel\n    - slides\n    - opens\n    - list\n    - 横から出るパネル\n    - 一覧の横に開く" in its frontmatter
 * ```
 */
export function withDerivedKeywords(text: string): string {
  const { frontmatter, body } = PAGE.exec(text)?.groups ?? {}
  // A file without frontmatter is no page
  if (frontmatter === undefined || body === undefined) {
    return text
  }
  const document = parseDocument(frontmatter)
  const otherNames = TERM_KEYS.otherNames.safeParse(document.toJS().otherNames)
  const kinds = TERM_KEYS.kinds.safeParse(document.toJS().kinds)
  const describedAs = TERM_KEYS.describedAs.safeParse(
    document.toJS().describedAs,
  )
  const describedAsJa = TERM_KEYS.describedAsJa.safeParse(
    document.toJS().describedAsJa,
  )
  const namesJa = TERM_KEYS.namesJa.safeParse(document.toJS().namesJa)
  const isEntry = document.get('type') === 'term'
  // Only an entry has keywords, and only names and descriptions the schema takes derive them
  if (
    !isEntry ||
    !otherNames.success ||
    !kinds.success ||
    !describedAs.success ||
    !describedAsJa.success ||
    !namesJa.success
  ) {
    return text
  }
  document.setIn(
    ['search', 'keywords'],
    deriveSearchKeywords(
      [...otherNames.data, ...kinds.data],
      describedAs.data,
      describedAsJa.data,
      namesJa.data.map(({ name }) => name),
    ),
  )
  return `---\n${document.toString({ lineWidth: 0, singleQuote: true }).trimEnd()}\n---${body}`
}
