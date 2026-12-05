/**
 * Asks the site's search box the questions of the development set and prints how often the right entry stands in the
 * first three results (the goal of `PRODUCT_GOAL.md` is 95 %), for all questions and for each language, and each miss.
 *
 * Run it with `pnpm search:dev` after `pnpm build`: it reads the `dist/blume-search.json` that build writes, builds the
 * index with Blume's own functions (`lib/blume-search.ts`) and ranks each question as a reader's browser does. It
 * changes no file. The questions are in `lib/search-dev-questions.json`; their rules are in `lib/search-dev-set.ts`.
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

/** Where the build writes the index the search box reads. */
const SEARCH_INDEX = 'dist/blume-search.json'

/** The share of questions, in percent, that must find their entry in the first three results. */
const GOAL_PERCENT = 95

// Without a build there is no index to ask
if (!existsSync(SEARCH_INDEX)) {
  console.error(`${SEARCH_INDEX} is missing: run pnpm build first.`)
  process.exit(2)
}

const catalog = loadCatalog()
const documents: Parameters<typeof searchRoutes>[0] = JSON.parse(
  readFileSync(SEARCH_INDEX, 'utf8'),
)
const questions = parseDevQuestions(
  JSON.parse(readFileSync('lib/search-dev-questions.json', 'utf8')),
)
const results = await searchRoutes(
  documents,
  questions.map((question) => question.question),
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

console.log(formatReport(ranked))
const { found, total } = rateWithin(ranked, 3)
process.exit((100 * found) / total >= GOAL_PERCENT ? 0 : 1)
