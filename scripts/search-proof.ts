/**
 * Asks the site's own search every active question of the search proof and writes what it answered: the rank of the
 * entry each question is about, the three pages the search put first, and the totals (`lib/search-results.json`). The
 * proof asks for 95 in 100 of the questions to have their entry among the first three, and this exits with a failure
 * when they do not.
 *
 * Run it with `pnpm search:proof`, which builds the site first: the search is asked of the `blume-search.json` that the
 * build wrote, the file a reader's browser fetches. Run it again after any change of an entry, of a question, or of
 * Blume's search, because a test fails on a results file that is out of date.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { format, resolveConfig } from 'prettier'

import { readSearchIndex, searchRoutes } from '../lib/blume-search.ts'
import { loadCatalog } from '../lib/catalog.ts'
import {
  PROOF_FILE,
  proofOf,
  proofPasses,
  readQuestions,
  splitByLiveness,
} from '../lib/search-proof.ts'

/** The project's folder: the command runs from it. */
const projectRoot = process.cwd()

/** The index of the build, which a reader's browser fetches as `/blume-search.json`. */
const indexFile = join(projectRoot, 'dist/blume-search.json')

const catalog = loadCatalog({ projectRoot })
const documents = readSearchIndex(indexFile)
const { active, pending } = splitByLiveness(
  readQuestions(projectRoot),
  new Set(catalog.entries.map((entry) => entry.id)),
)
const routesOf = await searchRoutes(
  documents,
  active.map((question) => question.text),
)
const proof = proofOf({
  liveEntries: catalog.entries.length,
  indexedPages: documents.length,
  pending: pending.length,
  questions: active,
  addressOf: new Map(catalog.entries.map((entry) => [entry.id, entry.address])),
  routesOf,
})

// The file is written as Prettier writes JSON, so that the format check has nothing to say about it
const proofPath = join(projectRoot, PROOF_FILE)
writeFileSync(
  proofPath,
  await format(JSON.stringify(proof), {
    ...(await resolveConfig(proofPath)),
    filepath: proofPath,
  }),
)

const { all, english, japanese } = proof.totals
console.log(
  `${all.hits} of ${all.active} questions found their entry in the first ${proof.topRanks} (${(all.hitRate * 100).toFixed(2)} %): English ${english.hits} of ${english.active}, Japanese ${japanese.hits} of ${japanese.active}. ${pending.length} questions wait for their entry.`,
)
// Each miss, with where its entry stood and what the search put first
for (const result of proof.questions.filter(({ hit }) => !hit)) {
  console.log(
    `miss: ${result.entry} (${result.language}) "${result.text}" rank ${result.rank ?? 'none'}, first: ${result.top3.join(', ') || 'nothing'}`,
  )
}
// Fewer than 95 in 100 is a failed proof
if (!proofPasses(proof)) {
  console.error(
    `The proof fails: ${proof.requiredHitPercent} in 100 of the questions must find their entry in the first ${proof.topRanks}.`,
  )
  process.exitCode = 1
}
