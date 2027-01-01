/**
 * Writes the fixes of the three rules of the site's words into every page and variant file: sentence case for a
 * title (`DW3101`), the straight marks of quotation (`DW3102`) and the British spelling of the site's own sentences
 * (`DW3103`). An author writes the words, and runs this when the catalog names one of the three codes.
 *
 * Run it with `pnpm writing:fix`. It changes only the texts a rule names, writes each in the style it had, and names
 * every file it changed and every text it could not write (a block scalar of YAML, a file that is no JSON).
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { fixedPage, fixedVariant } from '../../lib/writing-fixes.ts'
import type { FixedFile } from '../../lib/writing-fixes.ts'

/** The folder that holds the pages. */
const CONTENT = 'content'

/** The folder that holds the variant files, one folder for each entry. */
const VARIANTS = 'variants'

/** A page that Blume builds: Markdown or MDX, with no part of its path starting with `_` or `.`. */
const PAGE_FILE = /^(?:[^_.][^/]*\/)*[^_.][^/]*\.mdx?$/u

/** Every file below a folder with a name that ends as asked, as paths under the folder, in order. */
const filesBelow = (folder: string, ending: RegExp): string[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => ending.test(file))
    .toSorted()

const pageFiles = filesBelow(CONTENT, /\.mdx?$/u).filter((file) =>
  PAGE_FILE.test(file),
)
const variantFiles = filesBelow(VARIANTS, /\.json$/u)

const changed: string[] = []
const unfixed: string[] = []

/**
 * Writes one file's fix when the file changed, and notes what changed and what could not be written.
 *
 * @param file - The file's path from the project root.
 * @param before - The file's text.
 * @param fixed - What fixing the file gave.
 */
function record(file: string, before: string, fixed: FixedFile): void {
  // A file that follows the rules is left untouched
  if (fixed.source !== before) {
    writeFileSync(file, fixed.source)
    changed.push(
      `${file}: ${fixed.fixes.length} ${fixed.fixes.length === 1 ? 'text' : 'texts'}`,
    )
  }
  unfixed.push(...fixed.unfixed.map((reason) => `${file}, ${reason}`))
}

// Every page is fixed on its own
for (const file of pageFiles) {
  const path = join(CONTENT, file)
  const before = readFileSync(path, 'utf8')
  record(path, before, fixedPage(before))
}
// Every variant is fixed on its own
for (const file of variantFiles) {
  const path = join(VARIANTS, file)
  const before = readFileSync(path, 'utf8')
  record(path, before, fixedVariant(before))
}
console.log(
  changed.length === 0
    ? `The words of all ${pageFiles.length} pages and ${variantFiles.length} variant files follow the rules.`
    : `Wrote the fixes into ${changed.length} of ${pageFiles.length + variantFiles.length} files:\n${changed.join('\n')}`,
)
// What the fix could not write is the author's to write
if (unfixed.length > 0) {
  console.log(`Write by hand:\n${unfixed.join('\n')}`)
  process.exitCode = 1
}
