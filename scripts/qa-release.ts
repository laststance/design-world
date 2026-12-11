/**
 * The release gate of `PR_CYCLE.md` (step 8): asks GitHub for the merged pull requests that still carry the label
 * `qa: visual pending`, for the newest run of every workflow of `.github/workflows/` (some runs judge what no pull
 * request runs, so a version is where they are looked at; a workflow that the merge queue tests counts by its run of the
 * commit at `main`'s head, any other by its newest run on `main`; the daily run of E2E and the weekly run of Production
 * QA's whole sitemap, on its schedule or by hand, count on their own, and the weekly runs of Production QA's whole
 * sitemap and of the link check must be 7 days old at most), for the open
 * issues (a version ships with none), and for the merged pull requests that each `fixedBy` of a version file must
 * be, and fails when one of them stops the tag, naming each. Given a version (`pnpm qa:release 3`), it also holds the
 * version's file `reviews/v3.json` to the gate: written, and with no finding open. It always ends by saying that
 * `pnpm verify` is outside what it sees.
 *
 * Run it before a version's tag, with the GitHub command line signed in (`gh auth status`). Its rules are in
 * `release-gate.ts` and `lib/review-record.ts`.
 */
import {
  readVersionRecords,
  reviewRecordProblems,
} from '../lib/review-record.ts'

import { runGitHubCli } from './github-cli.ts'
import {
  fixesOf,
  gateReport,
  mergedPullRequestNumbers,
  openIssues,
  pendingPullRequests,
  releaseProblems,
  requiredWorkflowProblems,
  unmergedFixProblems,
  VERIFY_UNSEEN,
  versionAsked,
} from './release-gate.ts'

/**
 * Asks, and says what stops the release.
 *
 * @throws When GitHub does not answer, or the version asked for is no whole number.
 */
function gate(): void {
  const version = versionAsked(process.argv.slice(2))
  const records = readVersionRecords(process.cwd()).filter(
    ({ record }) => version === undefined || record.version === version,
  )
  const problems = releaseProblems({
    pending: pendingPullRequests(runGitHubCli),
    recordProblems: reviewRecordProblems(process.cwd(), version),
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

try {
  gate()
} catch (error: unknown) {
  console.error(error)
  console.log(VERIFY_UNSEEN)
  process.exitCode = 1
}
