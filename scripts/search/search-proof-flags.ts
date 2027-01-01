/**
 * Holds the search proof's questions against the proof's checks that need a person to answer them (a name held, a copied
 * run) and writes what the replacement of a flagged question needs, and nothing of any question's words.
 *
 * `pnpm search:proof:flags --out <folder>` writes two files into the folder, outside the repository:
 * `proof-flagged.json` (for each flagged question its entry's id, its language and the rule that flagged it) and
 * `proof-replace-brief.json` (for each, the entry's title, its area's title and the language: what a writer who has
 * never seen the entry's text is told). It prints the counts of the flagged questions by rule and language, and their
 * ids. A question's words are never printed or written: this script reads them, and its reader does not.
 *
 * The rules are in `lib/search-proof-guards.ts`, and `lib/search-proof.test.ts` holds the list of the ids that are
 * flagged and wait for their replacement.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { entryById, loadCatalog, shownVariantsOf } from '../../lib/catalog.ts'
import {
  flaggedQuestions,
  replacementBriefOf,
} from '../../lib/search-proof-guards.ts'
import { readQuestions } from '../../lib/search-proof.ts'

const outIndex = process.argv.indexOf('--out')
const folder = outIndex === -1 ? undefined : process.argv[outIndex + 1]
// The files go outside the repository, into a folder the caller names
if (folder === undefined) {
  console.error('Give the folder to write to: --out <folder>')
  process.exit(2)
}

const catalog = loadCatalog()
const questions = readQuestions()
const flagged = flaggedQuestions(questions, (id) => {
  const entry = entryById(catalog, id)
  return entry === undefined
    ? undefined
    : { entry, variants: shownVariantsOf(catalog, entry) }
})
const brief = replacementBriefOf(flagged, (id) => entryById(catalog, id))

mkdirSync(folder, { recursive: true })
writeFileSync(
  join(folder, 'proof-flagged.json'),
  `${JSON.stringify(flagged, null, 2)}\n`,
)
writeFileSync(
  join(folder, 'proof-replace-brief.json'),
  `${JSON.stringify(brief, null, 2)}\n`,
)

// The counts, by rule and by language
const counts = new Map<string, number>()
// Each flagged question adds to the count of its rule and language
for (const { rule, language } of flagged) {
  counts.set(
    `${rule} ${language}`,
    (counts.get(`${rule} ${language}`) ?? 0) + 1,
  )
}
console.log(`${flagged.length} of ${questions.length} questions are flagged.`)
// One line for each rule and language
for (const [key, count] of [...counts].toSorted()) {
  console.log(`  ${key}: ${count}`)
}
// And one for each flagged question, by id
for (const { entryId, language, rule } of flagged) {
  console.log(`  ${entryId}:${language} ${rule}`)
}
