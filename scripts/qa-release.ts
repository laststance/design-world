/**
 * The release gate of `PR_CYCLE.md` (step 8): asks GitHub for the merged pull requests that still carry the label
 * `qa: visual pending`, for the newest run of every workflow of `.github/workflows/` (some runs judge what no pull
 * request runs, so a version is where they are looked at; a workflow that the merge queue tests counts by its run of the
 * commit at `main`'s head, any other by its newest run on `main`; the daily run of E2E and the weekly run of Production
 * QA's whole sitemap, on its schedule or by hand, count on their own, and the weekly runs of Production QA's whole
 * sitemap and of the link check must be 7 days old at most), for the open
 * issues (a version ships with none), and for the merged pull requests that each `fixedBy` of a version file must
 * be, and fails when one of them stops the tag, naming each. Given a version (`pnpm qa:release 3`), it also holds the
 * version's file `reviews/v3.json` to the gate: written, with no finding open, with every page of the version's round
 * among its `pages`, and with its round's commit and Production QA's newest whole run each standing for `main`'s head
 * (the head is that commit, or follows it with the version's record alone between them). It always ends by saying that
 * `pnpm verify` is outside what it sees.
 *
 * `pnpm qa:release 3 --round` prints the pages of version 3's round instead, one to a line, for the round's planner:
 * the round's list is drawn from the catalog of the checkout and the sitemap of production.
 *
 * Run it before a version's tag, with the GitHub command line signed in (`gh auth status`). Its rules are in
 * `release-gate.ts` and `lib/review-record.ts`.
 */
import { loadCatalog } from '../lib/catalog.ts'
import {
  readVersionRecords,
  reviewRecordProblems,
} from '../lib/review-record.ts'

import { runGitHubCli } from './github-cli.ts'
import { PRODUCTION_ADDRESS } from './live-site.ts'
import { planCatalogOf } from './production-plan.ts'
import { askForSitemap, sitemapReading } from './production-qa.ts'
import {
  fixesOf,
  gateAsked,
  gateReport,
  mergedPullRequestNumbers,
  openIssues,
  pendingPullRequests,
  recordsAsked,
  releaseProblems,
  requiredWorkflowProblems,
  unmergedFixProblems,
  VERIFY_UNSEEN,
  versionRoundPages,
  versionRoundProblems,
} from './release-gate.ts'

/**
 * Lists the pages of a version's round from the checkout's catalog and the sitemap production serves.
 *
 * @param version - The version asked about, if any.
 * @returns The round's pages ({@link versionRoundPages}); none when no version is asked about.
 * @throws When production's sitemap does not answer 200 or lacks a page of the checkout: the list would be short.
 */
async function roundPagesOf(version: number | undefined): Promise<string[]> {
  // A round is a version's: with none asked about there is no round to draw
  if (version === undefined) {
    return []
  }
  const catalog = loadCatalog()
  const sitemap = sitemapReading(await askForSitemap(PRODUCTION_ADDRESS), [
    ...catalog.entries.map((entry) => entry.address),
    ...catalog.decisions.map((decision) => decision.address),
  ])
  // A sitemap that is missing or behind the checkout would leave pages out of the round
  if (sitemap.problems.length > 0) {
    throw new Error(sitemap.problems.join('\n'))
  }
  return versionRoundPages(version, sitemap.paths, planCatalogOf(catalog))
}

/**
 * Asks, and says what stops the release; or prints the version's round of pages when asked with `--round`.
 *
 * @throws When GitHub or production does not answer, or the arguments are wrong.
 */
async function gate(): Promise<void> {
  const { version, listsRound } = gateAsked(process.argv.slice(2))
  const { records, versionFile } = recordsAsked(
    readVersionRecords(process.cwd()),
    version,
  )
  const roundPages = await roundPagesOf(version)
  // --round prints the list for the round's planner and asks GitHub nothing
  if (listsRound) {
    console.log(roundPages.join('\n'))
    return
  }
  const problems = releaseProblems({
    pending: pendingPullRequests(runGitHubCli),
    recordProblems: reviewRecordProblems(process.cwd(), version),
    roundProblems: versionRoundProblems(runGitHubCli, versionFile, roundPages),
    fixProblems: unmergedFixProblems(
      fixesOf(records),
      mergedPullRequestNumbers(runGitHubCli),
    ),
    workflows: requiredWorkflowProblems(runGitHubCli, new Date()),
    issues: openIssues(runGitHubCli),
  })
  console.log(gateReport(problems))
  process.exitCode = problems.length === 0 ? 0 : 1
}

gate().catch((error: unknown) => {
  console.error(error)
  console.log(VERIFY_UNSEEN)
  process.exitCode = 1
})
