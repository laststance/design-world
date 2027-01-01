/**
 * Runs the end-to-end suite on the builds that `pnpm build:e2e` made: the whole suite as one run of Playwright for each
 * project, one after another, each with a report of its own in `playwright-report/<project>/`. One process for the five
 * projects ended red after every test had passed, since their one report is too large to write (#1152).
 *
 * Run it as `pnpm test:e2e:built`, which `pnpm test:e2e` and `pnpm verify` do. With arguments it is `playwright test`
 * with those arguments (`pnpm test:e2e:built --project=firefox --last-failed`). Its rules are in `lib/e2e-runs.ts`.
 */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { rmSync } from 'node:fs'

import {
  E2E_REPORT_FOLDER,
  e2eRunsOf,
  e2eVerdict,
  INTERRUPTED,
  takeE2eRuns,
  type E2eRun,
} from '../../lib/e2e-runs.ts'

/**
 * Starts one run of Playwright in this terminal and waits for its end.
 *
 * @param run - The run.
 * @returns Its exit status; {@link INTERRUPTED} when a signal ended it.
 * @throws When Playwright cannot be started.
 */
async function startPlaywright(run: E2eRun): Promise<number> {
  const playwright = spawn('playwright', run.args, {
    stdio: 'inherit',
    env: { ...process.env, ...run.env },
  })
  const [status]: unknown[] = await once(playwright, 'exit')
  return typeof status === 'number' ? status : INTERRUPTED
}

// Ctrl+C reaches Playwright too, which closes its browsers and its server: this process waits for that end
process.on('SIGINT', () => undefined)

const runs = e2eRunsOf(process.argv.slice(2))
// A whole run takes the older reports away first: one of them would pass for that of a project that did not run this time
if (runs.length > 1) {
  rmSync(E2E_REPORT_FOLDER, { recursive: true, force: true })
}
const verdict = e2eVerdict(runs, await takeE2eRuns(runs, startPlaywright))
console.log(verdict.lines.join('\n'))
process.exitCode = verdict.status
