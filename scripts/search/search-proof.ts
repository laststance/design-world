/**
 * Asks the site's own search every active question of the search proof and writes what it answered: the rank of the
 * entry each question is about, the three pages the search put first, and the totals (`lib/search-results.json`),
 * which hold ids, languages, ranks and pages and no word of any question. The proof asks for 95 in 100 of the questions
 * to have their entry among the first three, and this exits with a failure when they do not.
 *
 * Run it with `pnpm search:proof`, which builds the site first: the search is asked of the files that the build wrote,
 * the ones a reader's browser fetches (`blume-search.json` and, once the dialog has opened, the meaning layer's
 * `search-meaning.bin.gz`), by the one code path that `pnpm search:dev` uses ({@link readBuiltSearch} and
 * {@link searchRoutes}), so that the ranking the proof records is the dialog's. Run it again after any change of an
 * entry, of a question, or of the search, because a test fails on a results file that is out of date.
 *
 * `pnpm search:proof:check` (the "Search proof" check of a pull request, which runs after Build) ranks the same way and
 * writes nothing: it fails when the committed file differs from the fresh ranking, and prints each difference as an id,
 * a rank and the pages, never a word.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { format, resolveConfig } from 'prettier'

import { readBuiltSearch, searchRoutes } from '../../lib/blume-search.ts'
import { loadCatalog } from '../../lib/catalog.ts'
import {
  differencesOf,
  PROOF_FILE,
  proofOf,
  proofPasses,
  questionsHashOf,
  readProof,
  readQuestions,
  splitByLiveness,
} from '../../lib/search-proof.ts'

/** The project's folder: the command runs from it. */
const projectRoot = process.cwd()

const catalog = loadCatalog({ projectRoot })
// The index and the meaning layer's file of the build, as the dialog reads them once the layer has arrived
const built = readBuiltSearch(projectRoot)
const questions = readQuestions(projectRoot)
const { active, pending } = splitByLiveness(
  questions,
  new Set(catalog.entries.map((entry) => entry.id)),
)
const routesOf = await searchRoutes(
  built.documents,
  active.map((question) => question.text),
  built.meaning,
  built.japanese,
)
const proof = proofOf({
  questionsSha256: questionsHashOf(questions),
  ranking: built.ranking,
  liveEntries: catalog.entries.length,
  indexedPages: built.documents.length,
  pending: pending.length,
  questions: active,
  addressOf: new Map(catalog.entries.map((entry) => [entry.id, entry.address])),
  routesOf,
})

const isCheck = process.argv.includes('--check')
const proofPath = join(projectRoot, PROOF_FILE)
// The check writes nothing: the committed file is held against the fresh ranking
if (isCheck) {
  const differences = differencesOf(readProof(projectRoot), proof)
  // A committed file that is not the fresh ranking is stale
  if (differences.length > 0) {
    console.error(
      `${PROOF_FILE} is not what the search gives now (run pnpm search:proof and commit the file):\n${differences.map((line) => `- ${line}`).join('\n')}`,
    )
    process.exitCode = 1
  }
} else {
  // The file is written as Prettier writes JSON, so that the format check has nothing to say about it
  writeFileSync(
    proofPath,
    await format(JSON.stringify(proof), {
      ...(await resolveConfig(proofPath)),
      filepath: proofPath,
    }),
  )
}

const { all, english, japanese } = proof.totals
console.log(
  `${all.hits} of ${all.active} questions found their entry in the first ${proof.topRanks} (${(all.hitRate * 100).toFixed(2)} %): English ${english.hits} of ${english.active}, Japanese ${japanese.hits} of ${japanese.active}. ${pending.length} questions wait for their entry.`,
)
// Each miss, by its entry and language, with where its entry stood and the pages that stood above it: no word of a question
for (const result of proof.questions.filter(({ hit }) => !hit)) {
  console.log(
    `miss: ${result.entry}:${result.language} rank ${result.rank ?? 'none'}, outranked by: ${result.top3.join(', ') || 'nothing'}`,
  )
}
// Fewer than 95 in 100 is a failed proof
if (!proofPasses(proof)) {
  console.error(
    `The proof fails: ${proof.requiredHitPercent} in 100 of the questions must find their entry in the first ${proof.topRanks}.`,
  )
  process.exitCode = 1
}
