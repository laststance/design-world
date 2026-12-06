/**
 * Asks the site's search box the questions of the development set and prints how often the right entry stands in the
 * first three results (the goal of `PRODUCT_GOAL.md` is 95 %), for all questions, for each language and for each area,
 * and each miss.
 *
 * Run it with `pnpm search:dev` after `pnpm build`: it reads the `dist/blume-search.json` that build writes, builds the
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
 * It exits with 1 when the first-three rate of all questions is under 95 %, so that a run can serve as a gate once the
 * ranking reaches it.
 */
import { existsSync, readFileSync } from 'node:fs'

import { searchRoutes } from '../lib/blume-search.ts'
import { entryById, loadCatalog } from '../lib/catalog.ts'
import {
  formatReport,
  parseDevQuestions,
  rankQuestions,
  rateWithin,
} from '../lib/search-dev-set.ts'
import { readMeaningFile } from '../lib/search-meaning.ts'

/** Where the build writes the index the search box reads. */
const SEARCH_INDEX = 'dist/blume-search.json'

/** The share of questions, in percent, that must find their entry in the first three results. */
const GOAL_PERCENT = 95

/** The files of the questions read while tuning: each is a group of the report. */
const TUNED_FILES = [
  'lib/search-dev-questions.json',
  'lib/search-fresh-questions.json',
  'lib/search-spent-questions.json',
  'lib/search-meaning-questions.json',
  'lib/search-reviewers-questions.json',
  'lib/search-names-questions.json',
]

/** The file of the questions held aside. */
const HELD_FILE = 'lib/search-held-questions.json'

/** Where the build writes the meaning layer's file, which the dialog fetches beside the index. */
const MEANING_FILE = 'dist/search-meaning.bin.gz'

// Without a build there is no index to ask
if (!existsSync(SEARCH_INDEX)) {
  console.error(`${SEARCH_INDEX} is missing: run pnpm build first.`)
  process.exit(2)
}

const isHeld = process.argv.includes('--held')
// The words alone, as the dialog ranks until the meaning layer has been fetched; otherwise the layer is read from the build
const wordsOnly = process.argv.includes('--words')
// Without the meaning layer's file there is nothing to fuse with
if (!wordsOnly && !existsSync(MEANING_FILE)) {
  console.error(`${MEANING_FILE} is missing: run pnpm build first.`)
  process.exit(2)
}
const meaning = wordsOnly ? undefined : readMeaningFile(MEANING_FILE)
const catalog = loadCatalog()
const documents: Parameters<typeof searchRoutes>[0] = JSON.parse(
  readFileSync(SEARCH_INDEX, 'utf8'),
)
const questionsOfFile = (isHeld ? [HELD_FILE] : TUNED_FILES).map((file) => ({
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
  documents,
  questions.map((question) => question.question),
  meaning,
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
