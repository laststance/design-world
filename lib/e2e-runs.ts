/**
 * The projects of the end-to-end suite, in the order a whole run takes them: the names of `playwright.config.ts`, which
 * `ci-workflows.test.ts` holds this list to.
 */
const E2E_PROJECTS = [
  'chromium',
  'firefox',
  'webkit',
  'iphone',
  'ipad',
] as const

/** One run of Playwright: what it is called, its arguments and the variables it gets beside the environment's own. */
export interface E2eRun {
  readonly name: string
  readonly args: readonly string[]
  readonly env: Readonly<Record<string, string>>
}

/** How one run of Playwright ended. */
interface E2eOutcome {
  readonly name: string
  /** Its exit status; {@link INTERRUPTED} when a person stopped it. */
  readonly status: number
}

/** The exit status of a run that a person stopped with Ctrl+C, as a shell gives it and as Playwright ends. */
export const INTERRUPTED = 130

/** The folder of the HTML reports, one folder in it for each project of a whole run. */
export const E2E_REPORT_FOLDER = 'playwright-report'

/** The option that names a project, as the documents write it (`--project=firefox`). */
const PROJECT_OPTION = '--project='

/**
 * Makes the run of one project, with a report and an output folder of its own: Playwright empties both folders, so a
 * shared one would lose the reports and the traces of the other projects. The output folder also keeps which tests
 * failed, which `--last-failed` reads.
 *
 * @param project - The project.
 * @param args - What else the run was asked; an option of it outranks the same one here, since Playwright takes the last.
 * @returns The run.
 */
function runOfProject(project: string, args: readonly string[]): E2eRun {
  return {
    name: project,
    args: [
      'test',
      `${PROJECT_OPTION}${project}`,
      `--output=test-results/${project}`,
      ...args,
    ],
    env: { PLAYWRIGHT_HTML_OUTPUT_DIR: `${E2E_REPORT_FOLDER}/${project}` },
  }
}

/**
 * Lists the runs of Playwright that a run of the end-to-end suite takes: one for each project when it is asked for the
 * whole suite, each with a report and an output folder of its own; the same run of one project when it is asked for that
 * project alone, so that `--project=firefox --last-failed` takes the tests that failed in the whole run; and any other
 * run as it is asked.
 *
 * It exists because a process of Playwright holds every step of its tests until it writes its HTML report, and the
 * report of the five projects together is past two limits (#1152): Node's default heap (4,288 MB), and behind it V8's
 * longest string (536,870,888 characters), which the results of one spec file pass. So a whole run ended red after
 * every test had passed. A project on its own stays far under both (`docs/end-to-end-tests.md`, "One report for each
 * project").
 *
 * `scripts/qa/run-e2e.ts` (`pnpm test:e2e:built`) calls it once, before the first run.
 *
 * @param args - The arguments the suite is run with: none for the whole suite. `E2E_WORKERS` and `E2E_SHARD`, which are
 * variables, hold for each run of a whole suite.
 * @returns The runs, in the order they go one after another.
 *
 * @example
 * ```ts
 * e2eRunsOf([])[0]?.args // => ['test', '--project=chromium', '--output=test-results/chromium']
 * e2eRunsOf(['-g', 'Escape']) // => [{ name: 'playwright', args: ['test', '-g', 'Escape'], env: {} }]
 * ```
 */
export function e2eRunsOf(args: readonly string[]): E2eRun[] {
  // No argument asks for the whole suite
  if (args.length === 0) {
    return E2E_PROJECTS.map((project) => runOfProject(project, []))
  }
  const named = E2E_PROJECTS.filter((project) =>
    args.includes(`${PROJECT_OPTION}${project}`),
  )
  const [project] = named
  // One project named alone gets the folders that a whole run gives it
  if (project !== undefined && named.length === 1) {
    const others = args.filter((arg) => arg !== `${PROJECT_OPTION}${project}`)
    return [runOfProject(project, others)]
  }
  return [{ name: 'playwright', args: ['test', ...args], env: {} }]
}

/**
 * Takes the runs one after another, each to its end whatever the one before it gave, so that a red project hides none
 * of the others: the suite's server holds one port, and the workers of one run take the machine's cores.
 *
 * `scripts/qa/run-e2e.ts` calls it with a function that starts Playwright, and the tests with one that starts nothing.
 *
 * @param runs - The runs ({@link e2eRunsOf}).
 * @param start - Starts one run and gives its exit status once it has ended.
 * @returns How each run that started ended; the runs after one that a person stopped do not start.
 * @throws What `start` throws, when Playwright cannot be started.
 *
 * @example
 * ```ts
 * await takeE2eRuns(e2eRunsOf([]), async () => 0) // => [{ name: 'chromium', status: 0 }, …]
 * ```
 */
export async function takeE2eRuns(
  runs: readonly E2eRun[],
  start: (run: E2eRun) => Promise<number>,
): Promise<E2eOutcome[]> {
  const outcomes: E2eOutcome[] = []
  // One run at a time: each serves the site on the suite's one port
  for (const run of runs) {
    const status = await start(run)
    outcomes.push({ name: run.name, status })
    // A person who stops one run stops the suite
    if (status === INTERRUPTED) {
      break
    }
  }
  return outcomes
}

/**
 * Says how a whole run of the suite ended: its exit status, and one part for each project, with the commands that
 * open the report of a red one and take its failed tests again.
 *
 * `scripts/qa/run-e2e.ts` prints the lines after the last run, since the lines of the first projects have scrolled away
 * by then, and ends with the status.
 *
 * @param runs - The runs that were asked for.
 * @param outcomes - How those that started ended ({@link takeE2eRuns}).
 * @returns `status`: 0 when every run was asked and ended green, {@link INTERRUPTED} when one was stopped, else 1.
 * `lines`: none for a single run, whose own last lines say it all.
 *
 * @example
 * ```ts
 * e2eVerdict(runs, [{ name: 'chromium', status: 1 }]).lines[0]
 * // => 'chromium: failed (exit 1)', then the two commands, each on a line of its own
 * ```
 */
export function e2eVerdict(
  runs: readonly E2eRun[],
  outcomes: readonly E2eOutcome[],
): { readonly status: number; readonly lines: readonly string[] } {
  const statuses = outcomes.map(({ status }) => status)
  const allGreen =
    outcomes.length === runs.length && statuses.every((status) => status === 0)
  const redStatus = statuses.includes(INTERRUPTED) ? INTERRUPTED : 1
  const lines = runs.map(({ name }) => {
    const outcome = outcomes.find((ended) => ended.name === name)
    // A run after the one that a person stopped
    if (outcome === undefined) {
      return `${name}: did not run`
    }
    return outcome.status === 0
      ? `${name}: passed`
      : `${name}: failed (exit ${outcome.status})\n  Its report: pnpm exec playwright show-report ${E2E_REPORT_FOLDER}/${name}\n  Its failed tests again: pnpm test:e2e:built ${PROJECT_OPTION}${name} --last-failed`
  })
  return {
    status: allGreen ? 0 : redStatus,
    lines: runs.length > 1 ? lines : [],
  }
}
