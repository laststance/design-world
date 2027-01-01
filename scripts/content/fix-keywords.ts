/**
 * Writes the derived search keywords into every entry: `search.keywords` follows `otherNames`, `describedAs` and
 * `describedAsJa`, and the catalog fails every command while they differ. An author writes the names and the
 * descriptions, and runs this.
 *
 * Run it with `pnpm keywords:fix`. It changes only the entries whose keywords differ, and names each one it changed.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { withDerivedKeywords } from './entry-keywords.ts'

/** The folder that holds the entries, one folder per area. */
const ATLAS = 'content/atlas'

const entryFiles = readdirSync(ATLAS, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.mdx?$/u.test(file))
  .map((file) => join(ATLAS, file))
  .toSorted()
const changed = entryFiles.filter((file) => {
  const text = readFileSync(file, 'utf8')
  const fixed = withDerivedKeywords(text)
  // Only a file whose keywords differ is written
  if (fixed !== text) {
    writeFileSync(file, fixed)
  }
  return fixed !== text
})
console.log(
  changed.length === 0
    ? `The keywords of all ${entryFiles.length} pages under ${ATLAS} are as derived.`
    : `Wrote the derived keywords into ${changed.length} of ${entryFiles.length} pages:\n${changed.join('\n')}`,
)
