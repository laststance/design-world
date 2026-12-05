/**
 * The report step of the Production QA workflow: puts the results that the page jobs uploaded together, writes the
 * merged result, tells the pull request that was merged with the commit what was found, labels it for its visual review
 * when the merge changed a page, and fails when anything was wrong.
 *
 * Run it as `pnpm qa:report <folder of result files> --commit <sha>`, with `GH_TOKEN` and `GITHUB_REPOSITORY` in the
 * environment (the workflow gives both). Its rules are in `production-qa.ts` and `pull-request-qa.ts`.
 */
import { parseArgs } from 'node:util'

import { runGitHubCli } from './github-cli.ts'
import { PRODUCTION_ADDRESS } from './live-site.ts'
import {
  pageRenderingLibFiles,
  reportRun,
  writeReportFiles,
} from './pull-request-qa.ts'

/**
 * Reports the run and says what was wrong.
 *
 * @throws When the options are wrong, or GitHub refuses a request.
 */
function report(): void {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      commit: { type: 'string' },
      origin: { type: 'string', default: PRODUCTION_ADDRESS },
      out: { type: 'string', default: '.qa-production/merged.json' },
    },
    allowPositionals: true,
    strict: true,
  })
  const run = reportRun({
    folder: positionals[0] ?? '',
    commit: values.commit ?? null,
    origin: values.origin,
    repo: process.env.GITHUB_REPOSITORY,
    gh: runGitHubCli,
    renderingLibFiles: () => pageRenderingLibFiles(process.cwd()),
  })
  writeReportFiles(run.result, values.out, process.env.GITHUB_STEP_SUMMARY)
  console.log(run.lines.join('\n'))
  process.exitCode = run.isSound ? 0 : 1
}

try {
  report()
} catch (error: unknown) {
  console.error(error)
  process.exitCode = 1
}
