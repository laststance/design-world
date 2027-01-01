/**
 * Fetches every vocab.design page that a live entry is tied to (a page it cites under Read or See, or the page of an
 * inventory row that names it), and writes `lib/vocab-design-runs.json`: for each page, the name of its term and the
 * hashes of the runs of six words of its main part, with no sentence of it (`lib/vocab-design-runs.ts`). The test
 * `lib/vocab-design-runs.test.ts` holds every entry's own words to its pages, so that no entry retells vocab.design's
 * text (`PRODUCT_GOAL.md`: "文は写さない").
 *
 * Run it with `pnpm vocab:runs` when an entry is tied to a vocab.design page the file lacks (the test names it) or when
 * the site's pages change, and commit the file it writes. With `--check` it writes nothing: it fetches the same pages,
 * compares their runs with the committed file and exits 1 when one differs, naming each page ({@link runsDifferencesOf}), as
 * the weekly Source links workflow runs it (#606). It asks the web, so no pull request's check runs it. The pages' text
 * stays in memory and is never written.
 */
import { writeFileSync } from 'node:fs'

import { loadCatalog } from '../../lib/catalog.ts'
import { readInventory } from '../../lib/inventory.ts'
import {
  formatRunsCheck,
  runsDifferencesOf,
} from '../../lib/namethatui-runs.ts'
import {
  readVocabDesignRuns,
  VOCAB_DESIGN_RUNS_FILE,
  vocabPagesOfFile,
  vocabRunsFileOf,
} from '../../lib/vocab-design-runs.ts'

import { withHtmlOf, withHtmlUnlessWalledOf } from './fetch-slowly.ts'

const asked = vocabPagesOfFile(loadCatalog(), readInventory().rows).map(
  (url) => ({ url }),
)
const today = new Date().toISOString().slice(0, 10)
// A check compares the pages with the committed file and writes nothing; a run writes the file anew
if (process.argv.includes('--check')) {
  const { pages, unread } = await withHtmlUnlessWalledOf(asked)
  // A file holds one page or more, so a fetch that a wall kept from every page compares nothing
  const differences = runsDifferencesOf(
    readVocabDesignRuns(),
    { names: pages.length === 0 ? [] : vocabRunsFileOf(today, pages).names },
    unread,
  )
  console.log(
    formatRunsCheck(VOCAB_DESIGN_RUNS_FILE, pages.length, differences, unread),
  )
  process.exit(differences.length === 0 ? 0 : 1)
}
const runs = vocabRunsFileOf(today, await withHtmlOf(asked))
writeFileSync(VOCAB_DESIGN_RUNS_FILE, `${JSON.stringify(runs, null, 2)}\n`)
console.log(
  `${VOCAB_DESIGN_RUNS_FILE}: ${runs.names.length} pages, ${runs.names.reduce((sum, { hashes }) => sum + hashes.length, 0)} runs.`,
)
