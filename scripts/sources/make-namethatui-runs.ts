/**
 * Fetches NameThatUI's index and the page of each name it lists, and writes `lib/namethatui-runs.json`: for each name,
 * the hashes of the runs of six words of its page and of the index's line for it, with no sentence of either
 * (`lib/namethatui-runs.ts`). The test `lib/namethatui-runs.test.ts` holds every entry's own words to the file, so that
 * no entry copies a run of NameThatUI's text (`PRODUCT_GOAL.md`, "載せるもの 1": "文は写さない").
 *
 * Run it with `pnpm namethatui:runs` when NameThatUI's pages change, and commit the file it writes. With `--check` it
 * writes nothing: it fetches the index and the same pages, compares their runs with the committed file and exits 1 when
 * one differs, naming each page ({@link runsDifferencesOf}), as the weekly Source links workflow runs it (#606). A page, or the
 * index, that the bot wall of a host the link check names keeps from the runner is named as not read and passes, as
 * the link check passes it: GitHub's runner meets Cloudflare on every NameThatUI address ({@link BOT_WALL_HOSTS}). It asks
 * the web, so no pull request's check runs it. The pages' text stays in memory and is never written.
 */
import { writeFileSync } from 'node:fs'

import {
  formatRunsCheck,
  NAMETHATUI_INDEX,
  NAMETHATUI_RUNS_FILE,
  namesOfIndex,
  readNameThatUiRuns,
  runsDifferencesOf,
  runsFileOf,
} from '../../lib/namethatui-runs.ts'

import {
  textOf,
  textUnlessWalledOf,
  withHtmlOf,
  withHtmlUnlessWalledOf,
} from './fetch-slowly.ts'

const today = new Date().toISOString().slice(0, 10)
// A check compares the pages with the committed file and writes nothing; a run writes the file anew
if (process.argv.includes('--check')) {
  const committed = readNameThatUiRuns()
  const index = await textUnlessWalledOf(NAMETHATUI_INDEX)
  // An index behind the wall names no page to read, so every page of the file stands unread
  const { pages, unread } =
    index === undefined
      ? { pages: [], unread: new Set(committed.names.map(({ url }) => url)) }
      : await withHtmlUnlessWalledOf(namesOfIndex(index))
  // A file holds one page or more, so a fetch that a wall kept from every page compares nothing
  const differences = runsDifferencesOf(
    committed,
    { names: pages.length === 0 ? [] : runsFileOf(today, pages).names },
    unread,
  )
  console.log(
    formatRunsCheck(NAMETHATUI_RUNS_FILE, pages.length, differences, unread),
  )
  process.exit(differences.length === 0 ? 0 : 1)
}
const pages = await withHtmlOf(namesOfIndex(await textOf(NAMETHATUI_INDEX)))
const runs = runsFileOf(today, pages)
writeFileSync(NAMETHATUI_RUNS_FILE, `${JSON.stringify(runs, null, 2)}\n`)
console.log(
  `${NAMETHATUI_RUNS_FILE}: ${runs.names.length} names, ${runs.names.reduce((sum, { hashes }) => sum + hashes.length, 0)} runs.`,
)
