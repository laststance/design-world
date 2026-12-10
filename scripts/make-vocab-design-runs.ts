/**
 * Fetches every vocab.design page that a live entry cites under Read or See, and writes `lib/vocab-design-runs.json`:
 * for each page, the name of its term and the hashes of the runs of six words of its main part, with no sentence of it
 * (`lib/vocab-design-runs.ts`). The test `lib/vocab-design-runs.test.ts` holds every entry's own words to the pages it
 * cites, so that no entry retells vocab.design's text (`PRODUCT_GOAL.md`: "文は写さない").
 *
 * Run it with `pnpm vocab:runs` when an entry cites a vocab.design page the file lacks (the test names it) or when the
 * site's pages change, and commit the file it writes. It asks the web, so no check runs it. The pages' text stays in
 * memory and is never written.
 */
import { writeFileSync } from 'node:fs'

import { loadCatalog } from '../lib/catalog.ts'
import {
  citedVocabPagesOf,
  VOCAB_DESIGN_RUNS_FILE,
  vocabRunsFileOf,
} from '../lib/vocab-design-runs.ts'

import { withHtmlOf } from './fetch-slowly.ts'

const pages = await withHtmlOf(
  citedVocabPagesOf(loadCatalog()).map((url) => ({ url })),
)
const runs = vocabRunsFileOf(new Date().toISOString().slice(0, 10), pages)
writeFileSync(VOCAB_DESIGN_RUNS_FILE, `${JSON.stringify(runs, null, 2)}\n`)
console.log(
  `${VOCAB_DESIGN_RUNS_FILE}: ${runs.names.length} pages, ${runs.names.reduce((sum, { hashes }) => sum + hashes.length, 0)} runs.`,
)
