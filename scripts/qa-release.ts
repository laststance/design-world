/**
 * The release gate of `PR_CYCLE.md` (step 8): asks GitHub for the merged pull requests that still carry the label
 * `qa: visual pending`, and for the workflows of `main` that are not green (the slow suites are no merge gate, so a
 * version is where they are looked at), and fails when there is one, naming each. Given a version (`pnpm qa:release 3`),
 * it also holds the version's file `reviews/v3.json` to the gate: written, and with no finding open.
 *
 * Run it before a version's tag, with the GitHub command line signed in (`gh auth status`). Its rules are in
 * `release-gate.ts` and `lib/review-record.ts`.
 */
import { reviewRecordProblems } from '../lib/review-record.ts'

import { runGitHubCli } from './github-cli.ts'
import {
  pendingPullRequests,
  releaseProblems,
  versionAsked,
  workflowProblems,
  workflowRunsOfMain,
} from './release-gate.ts'

/**
 * Asks, and says what stops the release.
 *
 * @throws When GitHub does not answer, or the version asked for is no whole number.
 */
function gate(): void {
  const version = versionAsked(process.argv.slice(2))
  const problems = releaseProblems(
    pendingPullRequests(runGitHubCli),
    reviewRecordProblems(process.cwd(), version),
    workflowProblems(workflowRunsOfMain(runGitHubCli)),
  )
  // Each problem on a line of its own; a release with none says so
  console.log(
    problems.length === 0
      ? 'No merged pull request waits for its visual review, and every workflow of main is green.'
      : problems.join('\n'),
  )
  process.exitCode = problems.length === 0 ? 0 : 1
}

try {
  gate()
} catch (error: unknown) {
  console.error(error)
  process.exitCode = 1
}
