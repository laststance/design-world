/**
 * Asks the site's search box the questions of the development set and prints how often the right entry stands in the
 * first three results (the goal of `PRODUCT_GOAL.md` is 95 %), for all questions, for each language and for each area,
 * and each miss.
 *
 * Run it with `pnpm search:dev` after `pnpm build`: it reads the `dist/blume-search.json` that build writes ({@link readBuiltSearch}, which `pnpm search:proof` calls too), builds the
 * index with Blume's own functions (`lib/blume-search.ts`) and ranks each question as a reader's browser does. It
 * changes no file. The questions are in `lib/search-dev-questions.json` (the first set, tuned on),
 * `lib/search-fresh-questions.json` (fresh questions, written from the title and the area of each entry alone, read
 * while tuning), `lib/search-spent-questions.json` (round 3's held half, spent), `lib/search-meaning-questions.json`
 * (round 4's fresh questions for the half of the entries that a hash of the id sends to reading) and
 * `lib/search-reviewers-questions.json` (what four reviewers typed into the deployed search box) and
 * `lib/search-names-questions.json` (the Japanese names of plain parts that a reviewer typed alone); their rules are in
 * `lib/search-dev-set.ts`. The report counts each file as a group.
 *
 * It ranks as a reader's browser does once it has fetched the meaning layer: the words' order fused with the entries'
 * closeness in meaning (`dist/search-meaning.bin.gz`, which the build writes). `pnpm search:dev --words` ranks by the
 * words alone, as the dialog does until the layer arrives.
 *
 * `pnpm search:dev --held` asks the held-aside questions of `lib/search-held-questions.json` instead and prints counts
 * alone, with no question and no miss: that set is never read while tuning, and is asked once, at the end of a piece
 * of work, for the number that forecasts a frozen proof.
 *
 * `pnpm search:dev --names-only` (`pnpm search:names:check`, run in CI after Build) asks only the Japanese names of
 * `lib/search-names-questions.json` against the built index and exits 1 if any name does not put its entry at rank 1.
 *
 * It exits with 1 when the first-three rate of all questions is under 95 %, so that a run can serve as a gate once the
 * ranking reaches it.
 */
import { readFileSync } from 'node:fs'

import { readBuiltSearch, searchRoutes } from '../lib/blume-search.ts'
import { entryById, loadCatalog } from '../lib/catalog.ts'
import {
  DEVELOPMENT_QUESTION_FILES,
  formatNamesReport,
  formatReport,
  NAMES_QUESTION_FILE,
  namesNotFirst,
  parseDevQuestions,
  rankQuestions,
  rateWithin,
} from '../lib/search-dev-set.ts'

/** The share of questions, in percent, that must find their entry in the first three results. */
const GOAL_PERCENT = 95

/** The file of the questions held aside: the last of the development files. */
const HELD_FILE = 'lib/search-held-questions.json'

/** The files of the questions read while tuning: each is a group of the report. */
const TUNED_FILES = DEVELOPMENT_QUESTION_FILES.filter(
  (file) => file !== HELD_FILE,
)

const isHeld = process.argv.includes('--held')
const isNamesOnly = process.argv.includes('--names-only')
// The words alone, as the dialog ranks until the meaning layer has been fetched; otherwise the layer is read from the build
const wordsOnly = process.argv.includes('--words')
// The index and the meaning layer's file of the build, read as `pnpm search:proof` reads them
const built = (() => {
  try {
    return readBuiltSearch(
      process.cwd(),
      wordsOnly ? 'words' : 'words and meaning',
    )
  } catch (error) {
    // Without a build there is nothing to ask
    console.error(error instanceof Error ? error.message : String(error))
    return process.exit(2)
  }
})()
const catalog = loadCatalog()
const selectedFiles = isNamesOnly
  ? [NAMES_QUESTION_FILE]
  : isHeld
    ? [HELD_FILE]
    : TUNED_FILES
const questionsOfFile = selectedFiles.map((file) => ({
  // The group of a question is the file it comes from, without its folder and its ending
  group: file.replace(/^lib\/search-|-questions\.json$/gu, ''),
  questions: parseDevQuestions(JSON.parse(readFileSync(file, 'utf8'))),
}))
const questions = questionsOfFile.flatMap(({ questions: asked }) => asked)
const groups = new Map(
  questionsOfFile.flatMap(({ group, questions: asked }) =>
    asked.map((question) => [question.id, group] as const),
  ),
)
const results = await searchRoutes(
  built.documents,
  questions.map((question) => question.question),
  built.meaning,
  built.japanese,
)
const ranked = rankQuestions(
  questions,
  (id) => {
    const entry = entryById(catalog, id)
    // A question about an entry that does not exist can never be met
    if (entry === undefined) {
      throw new Error(
        `The question names the entry "${id}", which does not exist.`,
      )
    }
    return entry.address
  },
  results,
)
// The Japanese names check requires every single name to put its entry at rank 1
if (isNamesOnly) {
  console.log(formatNamesReport(ranked))
  process.exit(namesNotFirst(ranked).length === 0 ? 0 : 1)
}
const areas = new Map(catalog.entries.map((entry) => [entry.id, entry.area]))

console.log(
  formatReport(ranked, {
    areas,
    listsMisses: !isHeld,
    groups: isHeld ? undefined : groups,
  }),
)
const { found, total } = rateWithin(ranked, 3)
process.exit((100 * found) / total >= GOAL_PERCENT ? 0 : 1)
