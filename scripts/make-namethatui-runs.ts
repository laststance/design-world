/**
 * Fetches NameThatUI's index and the page of each name it lists, and writes `lib/namethatui-runs.json`: for each name,
 * the hashes of the runs of six words of its page and of the index's line for it, with no sentence of either (`lib/namethatui-runs.ts`). The test
 * `lib/namethatui-runs.test.ts` holds every entry's own words to the file, so that no entry copies a run of NameThatUI's
 * text (`PRODUCT_GOAL.md`, "載せるもの 1": "文は写さない").
 *
 * Run it with `pnpm namethatui:runs` when NameThatUI's pages change, and commit the file it writes. It asks the web,
 * so no check runs it. The pages' text stays in memory and is never written.
 */
import { writeFileSync } from 'node:fs'

import {
  NAMETHATUI_INDEX,
  NAMETHATUI_RUNS_FILE,
  namesOfIndex,
  runsFileOf,
} from '../lib/namethatui-runs.ts'

import { textOf, withHtmlOf } from './fetch-slowly.ts'

const pages = await withHtmlOf(namesOfIndex(await textOf(NAMETHATUI_INDEX)))
const runs = runsFileOf(new Date().toISOString().slice(0, 10), pages)
writeFileSync(NAMETHATUI_RUNS_FILE, `${JSON.stringify(runs, null, 2)}\n`)
console.log(
  `${NAMETHATUI_RUNS_FILE}: ${runs.names.length} names, ${runs.names.reduce((sum, { hashes }) => sum + hashes.length, 0)} runs.`,
)
