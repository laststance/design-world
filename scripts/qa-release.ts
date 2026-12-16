/**
 * The release gate of `PR_CYCLE.md` (step 8): asks GitHub for the newest run of every workflow of `.github/workflows/`
 * (some runs judge what no pull request runs, so a version is where they are looked at; a workflow that the merge queue
 * tests counts by its run of the commit at `main`'s head, any other by its newest run on `main`; E2E's whole run of the
 * five projects counts on its own, the schedule's or a run by hand, a green one once its jobs say that each project ran
 * and a red one whatever it ran, and the newest runs of Page QA and of the link check must be 7 days old at most), for
 * the open issues (a version ships with none), and for the merged pull requests that each `fixedBy` of a version file
 * must be, and fails when one of them stops the tag, naming each. Given a version (`pnpm qa:release 3`), it also holds
 * the version's file `reviews/v3.json` to the gate: written, with no finding open, with every page of the version's
 * round among its `pages`, and with its round's commit, Page QA's newest run and a green whole run of E2E each standing
 * for `main`'s head (the head is that commit, or follows it with the version's record alone between them). It always
 * ends by saying that `pnpm verify` is outside what it sees.
 *
 * `pnpm qa:release 3 --round` prints the pages of version 3's round instead, one to a line, for the round's planner:
 * the round's list is drawn from the catalog of the checkout and the sitemap of its local hosted build
 * (`pnpm build:hosted`), never from the deployed site, which bills each request.
 *
 * Run it before a version's tag, with the GitHub command line signed in (`gh auth status`) and, for a version, the
 * hosted build of the checkout made. Its rules are in `release-gate.ts` and `lib/review-record.ts`.
 */
import { loadCatalog } from '../lib/catalog.ts'
import {
  readVersionRecords,
  reviewRecordProblems,
} from '../lib/review-record.ts'

import { askedOnce, runGitHubCli } from './github-cli.ts'
import { hostedSitemapOf, planCatalogOf } from './page-plan.ts'
import {
  fixesOf,
  gateAsked,
  gateReport,
  mergedPullRequestNumbers,
  openIssues,
  recordsAsked,
  releaseProblems,
  requiredWorkflowProblems,
  unmergedFixProblems,
  VERIFY_UNSEEN,
  versionRoundPages,
  versionRoundProblems,
} from './release-gate.ts'

/**
 * Lists the pages of a version's round from the checkout's catalog and the sitemap of its local hosted build.
 *
 * @param version - The version asked about, if any.
 * @returns The round's pages ({@link versionRoundPages}); none when no version is asked about.
 * @throws When the hosted build has no sitemap or its sitemap lacks a page of the checkout: the list would be short.
 */
function roundPagesOf(version: number | undefined): string[] {
  // A round is a version's: with none asked about there is no round to draw
  if (version === undefined) {
    return []
  }
  const catalog = loadCatalog()
  const sitemap = hostedSitemapOf(catalog)
  // A sitemap that is missing or older than the checkout would leave pages out of the round
  if (sitemap.problems.length > 0) {
    throw new Error(sitemap.problems.join('\n'))
  }
  return versionRoundPages(version, sitemap.paths, planCatalogOf(catalog))
}

/**
 * Asks, and says what stops the release; or prints the version's round of pages when asked with `--round`.
 *
 * @throws When GitHub does not answer, the hosted build's sitemap is missing or old, or the arguments are wrong.
 */
function gate(): void {
  const { version, listsRound } = gateAsked(process.argv.slice(2))
  const { records, versionFile } = recordsAsked(
    readVersionRecords(process.cwd()),
    version,
  )
  const roundPages = roundPagesOf(version)
  // --round prints the list for the round's planner and asks GitHub nothing
  if (listsRound) {
    console.log(roundPages.join('\n'))
    return
  }
  // One state of GitHub for every check of this run: the round's check and the rows read the same runs
  const gh = askedOnce(runGitHubCli)
  const problems = releaseProblems({
    recordProblems: reviewRecordProblems(process.cwd(), version),
    roundProblems: versionRoundProblems(gh, versionFile, roundPages),
    fixProblems: unmergedFixProblems(
      fixesOf(records),
      mergedPullRequestNumbers(gh),
    ),
    workflows: requiredWorkflowProblems(gh, new Date()),
    issues: openIssues(gh),
  })
  console.log(gateReport(problems))
  process.exitCode = problems.length === 0 ? 0 : 1
}

try {
  gate()
} catch (error: unknown) {
  console.error(error)
  console.log(VERIFY_UNSEEN)
  process.exitCode = 1
}
