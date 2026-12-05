/**
 * Records the visual review of a merged pull request (`PR_CYCLE.md`, step 6): checks the review's JSON against its
 * schema, posts it as the one comment of the pull request under the fixed heading, and takes the label
 * `qa: visual pending` off the pull request.
 *
 * Run it as `pnpm qa:record <pull request> <review.json>`, with the GitHub command line signed in. The file holds the
 * commit, the pages and the four reviews' findings, in the shape of `lib/review-record.ts`.
 */
import { readFileSync } from 'node:fs'

import { parseVisualReview } from '../lib/review-record.ts'

import { runGitHubCli } from './github-cli.ts'
import {
  recordArguments,
  recordVisualReview,
  repositoryOf,
} from './pull-request-qa.ts'

/**
 * Records the review the command line names.
 *
 * @throws When the arguments are wrong, the file is no review, or GitHub refuses a request.
 */
function record(): void {
  const { pullRequest, file } = recordArguments(process.argv.slice(2))
  const outcome = recordVisualReview({
    gh: runGitHubCli,
    repo: repositoryOf(process.env.GITHUB_REPOSITORY, runGitHubCli),
    pullRequest,
    review: parseVisualReview(readFileSync(file, 'utf8')),
  })
  console.log(
    `Recorded on pull request ${pullRequest}${outcome.wasWrittenOver ? ' (the earlier record was written over)' : ''}; the label ${outcome.wasLabelled ? 'is off' : 'was not on it'}.`,
  )
}

try {
  record()
} catch (error: unknown) {
  console.error(error)
  process.exitCode = 1
}
