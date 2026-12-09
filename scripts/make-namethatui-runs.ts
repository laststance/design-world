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
  type FetchedPage,
} from '../lib/namethatui-runs.ts'

/** Milliseconds allowed for each request. */
const REQUEST_TIMEOUT_MS = 30_000

/** Milliseconds between two requests, so that the site is asked one page at a time and slowly. */
const PAUSE_MS = 300

/**
 * Fetches one address as text, and fails on any answer but 200.
 *
 * @param url - The address.
 * @returns The text of the answer.
 * @throws When the answer is not 200.
 */
async function textOf(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (a check of copied words)' },
    redirect: 'follow',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  // Any other answer is no page to hash
  if (response.status !== 200) {
    throw new Error(`${url} answered ${response.status}.`)
  }
  return response.text()
}

const names = namesOfIndex(await textOf(NAMETHATUI_INDEX))
const pages: FetchedPage[] = []
// One page at a time, with a pause between two
for (const name of names) {
  pages.push({ ...name, html: await textOf(name.url) })
  await new Promise<void>((resolve) => {
    setTimeout(resolve, PAUSE_MS)
  })
}
const runs = runsFileOf(new Date().toISOString().slice(0, 10), pages)
writeFileSync(NAMETHATUI_RUNS_FILE, `${JSON.stringify(runs, null, 2)}\n`)
console.log(
  `${NAMETHATUI_RUNS_FILE}: ${runs.names.length} names, ${runs.names.reduce((sum, { hashes }) => sum + hashes.length, 0)} runs.`,
)
