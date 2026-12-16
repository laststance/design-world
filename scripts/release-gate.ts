import { createHash } from 'node:crypto'

import { z } from 'zod'

import type { readVersionRecords } from '../lib/review-record.ts'

import type { GitHubCli } from './github-cli.ts'
import { fixedSample } from './page-plan.ts'
import type { PlanCatalog } from './page-plan.ts'

/** A list of pull requests or issues, as `gh pr list` and `gh issue list` give them with `--json number,title,url`. */
const GITHUB_ITEMS = z.array(
  z.object({ number: z.int(), title: z.string(), url: z.string() }),
)

/** A pull request or an issue: its number, its title and its address. */
type GitHubItem = z.infer<typeof GITHUB_ITEMS>[number]

/**
 * Reads the version that `pnpm qa:release` was asked about.
 *
 * @param args - The arguments after the script's name.
 * @returns The version, or `undefined` when none was asked about: then the gate holds no version's file and round.
 * @throws When the argument is no whole number from 1, or more than one is given.
 *
 * @example
 * ```ts
 * versionAsked(['3']) // => 3
 * versionAsked([]) // => undefined
 * ```
 */
export function versionAsked(args: readonly string[]): number | undefined {
  const [first, ...others] = args
  // No version asked about: the gate holds no version's file and round
  if (first === undefined) {
    return undefined
  }
  // A version is one whole number from 1, such as 3 or v3
  if (others.length > 0 || !/^v?[1-9]\d*$/u.test(first)) {
    throw new Error(
      `"${args.join(' ')}" is no version: give one whole number, such as 3.`,
    )
  }
  return Number(first.replace(/^v/u, ''))
}

/** The option of `pnpm qa:release <N>` that prints the version's round of pages and asks GitHub nothing. */
const ROUND_OPTION = '--round'

/**
 * Reads what `pnpm qa:release` was asked: the version, and whether to print the version's round of pages
 * ({@link versionRoundPages}) in place of the gate.
 *
 * `qa:release` calls it first.
 *
 * @param args - The arguments after the script's name.
 * @returns The version (`undefined` when none was asked about) and whether `--round` was given.
 * @throws When the version is wrong ({@link versionAsked}), or `--round` is given with no version.
 *
 * @example
 * ```ts
 * gateAsked(['1', '--round']) // => { version: 1, listsRound: true }
 * gateAsked([]) // => { version: undefined, listsRound: false }
 * ```
 */
export function gateAsked(args: readonly string[]): {
  version: number | undefined
  listsRound: boolean
} {
  const listsRound = args.includes(ROUND_OPTION)
  const version = versionAsked(args.filter((arg) => arg !== ROUND_OPTION))
  // A round is a version's: there is none to list without one
  if (listsRound && version === undefined) {
    throw new Error(
      `${ROUND_OPTION} lists the round of a version: give one, such as "pnpm qa:release 2 ${ROUND_OPTION}".`,
    )
  }
  return { version, listsRound }
}

/** Of each area's entries, one in this many is drawn into a version's round, beside its first and its last entry. */
const ROUND_DRAW_SHARE = 10

/** The fewest entries drawn from an area beside its first and its last, while it has that many more. */
const ROUND_DRAW_LEAST = 2

/**
 * Gives the key an entry is drawn by into a version's round: the SHA-256 of `v<N>:<the entry's address>`, so that
 * anyone can draw the same entries again, and each version draws others.
 *
 * @param version - The version.
 * @param address - The entry's page.
 * @returns The key, as hexadecimal digits.
 */
function roundDrawKey(version: number, address: string): string {
  return createHash('sha256').update(`v${version}:${address}`).digest('hex')
}

/**
 * Lists the pages a version's round of the four reviews opens (`PR_CYCLE.md`, step 8): the fixed sample
 * ({@link fixedSample}: each page of the sitemap that is no entry, and each area's first and last entry with their
 * specimen pages), and of each area's other entries one in {@link ROUND_DRAW_SHARE} of the
 * area's entries, rounded up and at least {@link ROUND_DRAW_LEAST}, those with the lowest {@link roundDrawKey}, each
 * with the specimen page of every variant. The draw is a share of every area, so a fault that a shared cause leaves on
 * a share of the site shows in it, and the list grows with the site at a tenth of its entries.
 *
 * `pnpm qa:release <N> --round` prints it for the planner of the round, and the gate holds the version file's `pages`
 * to it ({@link roundPageProblems}).
 *
 * @param version - The version whose round it is: the seed of the draw.
 * @param sitemap - The paths the sitemap of a local hosted build of the commit names, never the deployed site's.
 * @param catalog - What the plan knows of the commit ({@link PlanCatalog}).
 * @returns The pages, each once, sorted.
 *
 * @example
 * ```ts
 * versionRoundPages(1, sitemap, catalog).length // => 229
 * ```
 */
export function versionRoundPages(
  version: number,
  sitemap: readonly string[],
  catalog: PlanCatalog,
): string[] {
  const sample = fixedSample(sitemap, catalog)
  const areas = [...new Set(catalog.entries.map((entry) => entry.area))]
  const drawn = areas.flatMap((area) => {
    const pages = catalog.entries
      .filter((entry) => entry.area === area)
      .map((entry) => entry.address)
    const share = Math.max(
      ROUND_DRAW_LEAST,
      Math.ceil(pages.length / ROUND_DRAW_SHARE),
    )
    // The lowest keys are drawn, compared digit by digit as the hexadecimal text reads
    return pages
      .filter((page) => !sample.includes(page))
      .map((page) => ({ page, key: roundDrawKey(version, page) }))
      .toSorted((first, second) => (first.key < second.key ? -1 : 1))
      .slice(0, share)
      .map(({ page }) => page)
  })
  const specimens = catalog.variants
    .filter((variant) => drawn.includes(variant.entryAddress))
    .map((variant) => variant.address)
  return [...new Set([...sample, ...drawn, ...specimens])].toSorted()
}

/** How many of the missing pages a problem names before it says how many more there are. */
const PAGES_NAMED = 5

/** A version file as `lib/review-record.ts` reads it: its path and its record. */
type VersionFile = ReturnType<typeof readVersionRecords>[number]

/**
 * Picks the version files the gate reads: the asked version's alone, or every file when no version is asked about.
 *
 * `qa:release` calls it with every file of `reviews/`.
 *
 * @param records - Every version file ({@link readVersionRecords}).
 * @param version - The version asked about, if any.
 * @returns The files whose fixes the gate looks up, and the asked version's file, whose round it holds (`undefined`
 * when no version is asked about or its file is not written).
 *
 * @example
 * ```ts
 * recordsAsked(readVersionRecords(), 1).versionFile?.file // => 'reviews/v1.json'
 * recordsAsked(readVersionRecords(), undefined).versionFile // => undefined
 * ```
 */
export function recordsAsked(
  records: readonly VersionFile[],
  version: number | undefined,
): { records: VersionFile[]; versionFile: VersionFile | undefined } {
  const asked = records.filter(
    ({ record }) => version === undefined || record.version === version,
  )
  // With no version asked about, every file's fixes count and no round is held
  return {
    records: asked,
    versionFile: version === undefined ? undefined : asked[0],
  }
}

/**
 * Says what keeps a version file's list of pages from standing for its round: no list, or a page of the round's list
 * ({@link versionRoundPages}) that the four reviews did not open.
 *
 * {@link versionRoundProblems} calls it for the version the gate is asked about.
 *
 * @param versionFile - The version file: its `pages` are the pages its round opened.
 * @param roundPages - The round's list.
 * @returns One sentence when the file lists no pages or lacks some; none when it holds every page of the list.
 *
 * @example
 * ```ts
 * roundPageProblems({ file: 'reviews/v2.json', record }, ['/', '/atlas']) // => ['reviews/v2.json: its round opened 2 pages and lacks 1 of the 2 of the round (pnpm qa:release 2 --round lists them): /atlas.']
 * ```
 */
export function roundPageProblems(
  versionFile: VersionFile,
  roundPages: readonly string[],
): string[] {
  const { file, record } = versionFile
  const listing = `pnpm qa:release ${record.version} ${ROUND_OPTION} lists them`
  // A file with no list cannot show that its round looked at the site
  if (record.pages === undefined) {
    return [
      `${file} lists no pages: write the ${roundPages.length} pages its round opened as "pages" (${listing}).`,
    ]
  }
  const opened = record.pages
  const missing = roundPages.filter((page) => !opened.includes(page))
  // Every page of the round's list was opened
  if (missing.length === 0) {
    return []
  }
  return [
    `${file}: its round opened ${opened.length} pages and lacks ${missing.length} of the ${roundPages.length} of the round (${listing}): ${namedAndCounted(missing)}.`,
  ]
}

/**
 * Names the first {@link PAGES_NAMED} of a list and counts the rest, for a sentence of the gate.
 *
 * @param items - The pages or files.
 * @returns `/a, /b` for a short list, `/a, /b, /c, /d, /e and 2 more` for a long one.
 */
function namedAndCounted(items: readonly string[]): string {
  const named = items.slice(0, PAGES_NAMED).join(', ')
  // The rest of a long list is counted, not named
  return items.length > PAGES_NAMED
    ? `${named} and ${items.length - PAGES_NAMED} more`
    : named
}

/** A workflow, or one kind of its runs, that must be green on `main` before a version's tag. */
interface RequiredWorkflow {
  /** Its file in `.github/workflows/`, which `gh run list --workflow` takes. */
  readonly file: string
  /** What the problems call it: the file's `name:`, and which of its runs when the row reads only some. */
  readonly name: string
  /** The triggers whose runs count (`gh run list --event`, asked once for each); every trigger's when not given. */
  readonly events?: readonly string[]
  /** How many days old its newest run may be; any age when not given. */
  readonly maxAgeDays?: number
  /**
   * The projects that a green run by hand (`workflow_dispatch`) must have run to count, which its jobs say: each
   * project's jobs are named for it (`iphone 3/32`), and a project that the run's `projects` input leaves out has no
   * job named for it. A green run by hand of fewer says nothing of the whole and is passed over, as a cancelled run is;
   * a red one counts whatever it ran, since a project red in part of a run is red in the whole run of its commit
   * ({@link saysSomething}). When not given, a run by hand counts as any other run does.
   */
  readonly projects?: readonly string[]
  /**
   * Set when the workflow runs on `merge_group` and not on a push: the runs that count are then those of the commit at
   * `main`'s head (the run of the merge group that became that commit, or a schedule's or a run by hand of the same
   * commit), not the newest runs on the branch `main`, where no push starts it.
   */
  readonly testedByTheQueue?: true
}

/**
 * Page QA: every page of a local build of the commit in three engines and four windows, on its weekly schedule or
 * started by hand; it asks the deployed site for nothing. Every run of it is a whole run, so its newest must be 7 days
 * old at most, and before a version it is started by hand once the round's last fix has merged, so that it stands on the
 * round's commit ({@link versionRoundProblems}).
 */
const PAGE_QA: RequiredWorkflow = {
  file: 'page-qa.yml',
  name: 'Page QA',
  maxAgeDays: 7,
}

/**
 * E2E's whole run: the newest run on `main` of the schedule or by hand, a green run by hand counting once its jobs say
 * that each of the five projects ran (`projects`). Before a version it is started by hand beside Page QA's run, and a
 * green one must stand on the round's commit, as Page QA's run must ({@link versionRoundProblems}, #1080).
 */
const E2E_WHOLE_RUN: RequiredWorkflow = {
  file: 'e2e.yml',
  name: 'E2E, the whole run of all five projects',
  events: ['schedule', 'workflow_dispatch'],
  projects: ['chromium', 'firefox', 'webkit', 'iphone', 'ipad'],
}

/**
 * The workflows that must be green on `main` before a version's tag: every file of `.github/workflows/`, since
 * `PRODUCT_GOAL.md` (Proof) asks for every workflow of `main`, and a pull request runs only some of what they judge.
 * The eight that the merge queue runs (`merge_group`) run on no push: a commit reaches `main` only as the head of a
 * merge group, whose runs tested that very commit, so their rows read the runs of `main`'s head (`testedByTheQueue`).
 * A workflow whose runs differ by what started them has a row for each kind that must be green: E2E runs Chromium
 * alone on a merge group and all five projects on its daily schedule and by hand, so a green partial run never hides a
 * red whole one. Its whole run is the newest run on `main` of the schedule or by hand, a green run by hand counting
 * once its jobs say that each of the five projects ran (`projects`), so that a run by hand before a version counts and
 * a red one is seen. A weekly run must also be recent: the link check, so that a source that died since its last run
 * does not ship, and Page QA, which a run by hand before a version renews. `release-gate.test.ts` fails when
 * a file of the folder has no row here, or a row no file, and when the rows tested by the queue are not the files that
 * run on `merge_group`.
 */
export const REQUIRED_WORKFLOWS: readonly RequiredWorkflow[] = [
  { file: 'build.yml', name: 'Build', testedByTheQueue: true },
  { file: 'e2e.yml', name: 'E2E', testedByTheQueue: true },
  E2E_WHOLE_RUN,
  { file: 'fallow.yml', name: 'Fallow', testedByTheQueue: true },
  { file: 'format.yml', name: 'Format', testedByTheQueue: true },
  { file: 'lint.yml', name: 'Lint', testedByTheQueue: true },
  { file: 'live.yml', name: 'Live' },
  PAGE_QA,
  { file: 'source-links.yml', name: 'Source links', maxAgeDays: 7 },
  { file: 'test.yml', name: 'Test', testedByTheQueue: true },
  { file: 'typecheck.yml', name: 'TypeCheck', testedByTheQueue: true },
  { file: 'walk.yml', name: 'Walk', testedByTheQueue: true },
]

/**
 * How many of a workflow's newest runs the gate reads, on `main` or of its head, for each trigger a row names. Live
 * skips about half of its runs (every status of a commit starts it), so 100 holds a run that says something for every
 * workflow.
 */
const RUNS_READ = 100

/** A commit's whole SHA, as GitHub gives it: 40 hexadecimal digits. */
const COMMIT_SHA = z.string().regex(/^[0-9a-f]{40}$/u)

/** How many digits of a SHA a sentence of the gate shows, as GitHub's pages show a commit. */
const SHORT_SHA_LENGTH = 7

/**
 * Where the runs that count for a row stand: on the branch `main`, or of the commit at `main`'s head, for a row that
 * the merge queue tests ({@link RequiredWorkflow}).
 */
type RunsPlace = { readonly branch: 'main' } | { readonly head: string }

/**
 * Asks GitHub for the commit at `main`'s head, whose runs count for the workflows that the merge queue tests.
 *
 * {@link requiredWorkflowProblems} calls it once, at the first such row.
 *
 * @param gh - The GitHub command line.
 * @returns The commit's whole SHA.
 * @throws When GitHub does not answer, or answers with no SHA.
 *
 * @example
 * ```ts
 * mainHead(gh) // => '84ebc6d57eb24962b7461ecd55357621625b68ea'
 * ```
 */
function mainHead(gh: GitHubCli): string {
  return COMMIT_SHA.parse(
    gh(['api', 'repos/{owner}/{repo}/commits/main', '--jq', '.sha']).trim(),
  )
}

/** The runs of one workflow, as `gh run list` gives them: `event` says what started each, `databaseId` is its id. */
const WORKFLOW_RUNS = z.array(
  z.object({
    status: z.string(),
    conclusion: z.string(),
    createdAt: z.string(),
    url: z.string(),
    headSha: COMMIT_SHA,
    event: z.string(),
    databaseId: z.int(),
  }),
)

/** One run of a workflow. */
type WorkflowRun = z.infer<typeof WORKFLOW_RUNS>[number]

/** The conclusions that say nothing of the code: a run that was called off or had nothing to do. */
const SAYS_NOTHING = ['cancelled', 'skipped', 'neutral', 'stale']

/** A day, in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Asks GitHub for the newest runs of one required workflow at its place, of each trigger the row names (once for each,
 * so that a busy trigger never pushes a rare one out of the list), or of every trigger.
 *
 * {@link requiredWorkflowProblems} calls it for each of the {@link REQUIRED_WORKFLOWS}: asked one by one, a weekly
 * workflow is never pushed out of the list by the runs of the busy ones. `--branch main` lists the runs of `main`
 * itself (a status, the schedule, a run by hand). A workflow that the merge queue tests runs on no push: a commit
 * reaches `main` only as the head of a merge group, and the group's run tested that very commit before `main` held it
 * (#625, #728). That run stands on the group's branch (`gh-readonly-queue/main/pr-<n>-<base>`), so for such a row
 * `--commit` with no branch lists every run of `main`'s head: its group's, and a schedule's or a run by hand of it.
 *
 * @param gh - The GitHub command line.
 * @param workflow - The required workflow.
 * @param place - Where its runs that count stand: the branch `main`, or `main`'s head for a row the queue tests.
 * @returns Its newest runs at that place that the row counts, {@link RUNS_READ} at most for each trigger, newest first;
 * of two runs made in the same second, the later one by its id first, whatever trigger made it.
 * @throws When GitHub does not answer, knows no such workflow, or answers in another shape.
 *
 * @example
 * ```ts
 * workflowRunsOf(gh, { file: 'live.yml', name: 'Live' }, { branch: 'main' })[0]?.conclusion // => 'success'
 * ```
 */
export function workflowRunsOf(
  gh: GitHubCli,
  workflow: RequiredWorkflow,
  place: RunsPlace,
): WorkflowRun[] {
  const { file, events } = workflow
  // A row with no trigger reads the runs of every trigger in one question
  return (events ?? [undefined])
    .flatMap((event) =>
      WORKFLOW_RUNS.parse(
        JSON.parse(
          gh([
            'run',
            'list',
            '--workflow',
            file,
            // The runs of main's head stand on any branch; the other runs on main itself
            ...('head' in place
              ? ['--commit', place.head]
              : ['--branch', place.branch]),
            ...(event === undefined ? [] : ['--event', event]),
            '--limit',
            String(RUNS_READ),
            '--json',
            'status,conclusion,createdAt,url,headSha,event,databaseId',
          ]),
        ),
      ),
    )
    .toSorted(
      (first, second) =>
        // A run's time has whole seconds, so two runs of one second stand by their ids, which GitHub gives in order
        second.createdAt.localeCompare(first.createdAt) ||
        second.databaseId - first.databaseId,
    )
}

/** The names of a run's jobs, as {@link projectsRanBy} asks `gh run view` for them. */
const JOB_NAMES = z.array(z.string())

/**
 * The name of a job of one project's matrix in `e2e.yml`, which writes it
 * `${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}` (`iphone 3/32`): the project, then the job's number
 * among the project's jobs.
 */
const PROJECT_JOB_NAME = /^(?<project>\S+) \d+\/\d+$/u

/**
 * Asks GitHub which projects a run ran: those that a job of the run is named for ({@link PROJECT_JOB_NAME}). A project
 * that a run by hand leaves out of its `projects` input has its jobs skipped before they are named, and a skipped job
 * keeps the name as `e2e.yml` writes it, `${{ matrix.project }} …`, so no job is named for that project.
 *
 * {@link saysSomething} calls it for a run by hand of a row that names its projects, once the run has ended green.
 *
 * @param gh - The GitHub command line.
 * @param runId - The run's id (`databaseId`).
 * @returns The projects that a job of the run is named for.
 * @throws When GitHub does not answer, or answers in another shape.
 *
 * @example
 * ```ts
 * projectsRanBy(gh, 49723437078) // => Set { 'ipad', 'iphone', 'chromium', 'firefox', 'webkit' }
 * ```
 */
function projectsRanBy(gh: GitHubCli, runId: number): ReadonlySet<string> {
  const names = JOB_NAMES.parse(
    JSON.parse(
      gh([
        'run',
        'view',
        String(runId),
        '--json',
        'jobs',
        '--jq',
        '[.jobs[].name]',
      ]),
    ),
  )
  return new Set(
    names
      .map((name) => PROJECT_JOB_NAME.exec(name)?.groups?.project)
      .filter((project) => project !== undefined),
  )
}

/**
 * Says whether a run says anything of the code for its row, so that the newest run that does stands for the row
 * ({@link workflowProblem}). A run that was called off or had nothing to do says nothing ({@link SAYS_NOTHING}). For a
 * row that names its projects, a green run by hand says nothing either unless each of them ran in it
 * ({@link projectsRanBy}): a green run of some projects says nothing of the whole. A red run by hand counts whatever it
 * ran, since a project red in part of a run is red in the whole run of its commit, and a run by hand still going is
 * still running, whatever it runs. The schedule runs every project, so a scheduled run is never asked about. So the
 * jobs are read only of a green run by hand, and a fault in reading them can only pass over a green run, never hide a
 * red one.
 *
 * @param gh - The GitHub command line, asked only for the jobs of a green run by hand of a row that names its projects.
 * @param workflow - The required workflow.
 * @param run - One of its runs.
 * @returns Whether the run says something of the code.
 * @throws When GitHub does not answer ({@link projectsRanBy}).
 *
 * @example
 * ```ts
 * saysSomething(gh, { file: 'walk.yml', name: 'Walk' }, cancelledRun) // => false
 * ```
 */
function saysSomething(
  gh: GitHubCli,
  workflow: RequiredWorkflow,
  run: WorkflowRun,
): boolean {
  // A run that was called off or had nothing to do says nothing of the code
  if (SAYS_NOTHING.includes(run.conclusion)) {
    return false
  }
  const { projects } = workflow
  // A row that names no projects counts every run, the schedule runs them all, and a run by hand still going or red
  // speaks whatever it ran
  if (
    projects === undefined ||
    run.event !== 'workflow_dispatch' ||
    run.conclusion !== 'success'
  ) {
    return true
  }
  const ran = projectsRanBy(gh, run.databaseId)
  return projects.every((project) => ran.has(project))
}

/**
 * Says what keeps one required workflow from counting as green at its place. The newest run that says something stands
 * for the workflow ({@link saysSomething}: a run that was cancelled or skipped says nothing of the code, nor does a
 * green run by hand of some of the projects that the row names). The runs are read newest first and the reading stops
 * at that run, so a run by hand's jobs are asked only while no newer run has spoken.
 *
 * @param gh - The GitHub command line, which {@link saysSomething} asks for a green run by hand's jobs.
 * @param workflow - The required workflow.
 * @param place - Where its runs stand ({@link workflowRunsOf}): a sentence names `main`, or its head by a short SHA.
 * @param runs - Its newest runs at that place, newest first ({@link workflowRunsOf}).
 * @param now - The moment the gate runs, against which the age of the run is measured.
 * @returns One sentence when the workflow has no run, no run that says something, a run still going, a red run, or a
 * run older than its greatest age; nothing when it is green.
 * @throws When GitHub does not answer ({@link saysSomething}).
 *
 * @example
 * ```ts
 * workflowProblem(gh, { file: 'walk.yml', name: 'Walk' }, { branch: 'main' }, [], new Date()) // => 'The workflow Walk (walk.yml) has no run on main.'
 * ```
 */
function workflowProblem(
  gh: GitHubCli,
  workflow: RequiredWorkflow,
  place: RunsPlace,
  runs: readonly WorkflowRun[],
  now: Date,
): string | undefined {
  const { file, name, maxAgeDays } = workflow
  // A sentence names main's head by its short SHA, and the branch main by its name
  const where =
    'head' in place
      ? `for main's head ${place.head.slice(0, SHORT_SHA_LENGTH)}`
      : 'on main'
  // A workflow that never ran there has shown nothing
  if (runs.length === 0) {
    // The queue runs every workflow it tests on every commit it puts on main, so a head with no run skipped the queue
    const why =
      'head' in place
        ? ': the merge queue tests every commit before main holds it, so a head with no run came in another way'
        : ''
    return `The workflow ${name} (${file}) has no run ${where}${why}.`
  }
  const newest = runs.find((run) => saysSomething(gh, workflow, run))
  // Runs that were all called off or skipped have shown nothing either
  if (newest === undefined) {
    // A row that names its projects has passed over its green runs by hand of some of them as well
    const passedOver =
      workflow.projects === undefined
        ? ''
        : ', or green runs by hand of some of its projects'
    return `The workflow ${name} (${file}) has no run ${where} that says anything: its newest ${runs.length} were cancelled or skipped${passedOver}.`
  }
  // A run still going is not green yet
  if (newest.status !== 'completed') {
    return `The workflow ${name} is still running ${where}: ${newest.url}`
  }
  // A run that ended in anything but success is red
  if (newest.conclusion !== 'success') {
    return `The workflow ${name} is red ${where} (${newest.conclusion}): ${newest.url}`
  }
  // A workflow that must be recent fails when its green run is older than it may be
  if (
    maxAgeDays !== undefined &&
    now.getTime() - Date.parse(newest.createdAt) > maxAgeDays * DAY_MS
  ) {
    return `The workflow ${name} last ran ${where} on ${newest.createdAt.slice(0, 10)}, over ${maxAgeDays} days ago: run it again (gh workflow run ${file}): ${newest.url}`
  }
  return undefined
}

/**
 * Asks GitHub for the runs of each required workflow, on `main` or of its head for a workflow the merge queue tests,
 * and for the jobs of a run by hand where a row needs them ({@link saysSomething}), and lists the ones that are not
 * green.
 *
 * `qa:release` calls it, since `main` must be all green when a version is tagged (`PRODUCT_GOAL.md`, Proof).
 *
 * @param gh - The GitHub command line.
 * @param now - The moment the gate runs.
 * @param required - The workflows to ask about; {@link REQUIRED_WORKFLOWS} unless given.
 * @returns One sentence for each workflow that is not green, in the order of the list; none when `main` is all green.
 * @throws When GitHub does not answer ({@link mainHead}, {@link workflowRunsOf}, {@link saysSomething}).
 *
 * @example
 * ```ts
 * requiredWorkflowProblems(gh, new Date()) // => []
 * ```
 */
export function requiredWorkflowProblems(
  gh: GitHubCli,
  now: Date,
  required: readonly RequiredWorkflow[] = REQUIRED_WORKFLOWS,
): string[] {
  let head: string | undefined
  return required.flatMap((workflow) => {
    // A row the queue tests reads main's head, asked of GitHub once at the first such row; any other row the branch
    const place: RunsPlace =
      workflow.testedByTheQueue === true
        ? { head: (head ??= mainHead(gh)) }
        : { branch: 'main' }
    const problem = workflowProblem(
      gh,
      workflow,
      place,
      workflowRunsOf(gh, workflow, place),
      now,
    )
    return problem === undefined ? [] : [problem]
  })
}

/** How a later commit stands to an earlier one, and the files between them, as {@link comparisonOf} asks GitHub. */
const COMPARISON = z.object({
  status: z.string(),
  files: z.array(z.string()),
})

/**
 * Asks GitHub how `main`'s head stands to an earlier commit (`identical`, `ahead`, `behind` or `diverged`) and which
 * files differ between them.
 *
 * @param gh - The GitHub command line.
 * @param base - The earlier commit.
 * @param head - `main`'s head.
 * @returns The status and the files' paths; GitHub lists 300 files at most, which is more than a record changes.
 * @throws When GitHub does not answer, or answers in another shape.
 */
function comparisonOf(
  gh: GitHubCli,
  base: string,
  head: string,
): z.infer<typeof COMPARISON> {
  return COMPARISON.parse(
    JSON.parse(
      gh([
        'api',
        `repos/{owner}/{repo}/compare/${base}...${head}`,
        '--jq',
        '{status: .status, files: [.files[]?.filename]}',
      ]),
    ),
  )
}

/** What to do when files beyond the version's record stand between the round's commit, or Page QA's run, and the head. */
const LOOK_AGAIN =
  "look again at the pages they changed, on main's head (PR_CYCLE.md, step 8)"

/** What to do when files beyond the version's record stand between the commit of E2E's whole run and the head. */
const START_THE_WHOLE_RUN =
  "start E2E's whole run on main's head (gh workflow run e2e.yml --ref main)"

/**
 * Says what keeps a commit from standing for `main`'s head, the commit to be tagged: the head is the commit, or follows
 * it with the version's own record alone between them (`CHANGELOG.md` and `reviews/v<N>.json`, which change the page
 * `/changelog` by the version's row and no other page).
 *
 * @param gh - The GitHub command line.
 * @param what - What the commit is, for the sentence: the round, Page QA's newest run, or E2E's whole run by its address.
 * @param commit - The commit.
 * @param head - `main`'s head.
 * @param version - The version, whose record's files may differ.
 * @param remedy - What to do when other files stand between ({@link LOOK_AGAIN}, {@link START_THE_WHOLE_RUN}).
 * @returns One sentence when the head does not follow the commit or differs from it by other files; nothing when it
 * stands for the head.
 */
function standsForHeadProblem(
  gh: GitHubCli,
  what: string,
  commit: string,
  head: string,
  version: number,
  remedy: string,
): string | undefined {
  const where = `${what} stands on ${commit.slice(0, SHORT_SHA_LENGTH)} and main's head is ${head.slice(0, SHORT_SHA_LENGTH)}`
  const { status, files } = comparisonOf(gh, commit, head)
  // The head is the commit, or a commit after it on main
  if (status !== 'identical' && status !== 'ahead') {
    return `${where}, which does not follow it (GitHub says "${status}").`
  }
  const recordFiles = ['CHANGELOG.md', `reviews/v${version}.json`]
  const others = files.filter((path) => !recordFiles.includes(path))
  // Only the version's own record may stand between: any other file changed what the commit's checks did not see
  if (others.length > 0) {
    return `${where}, with files beyond the version's record between them (${namedAndCounted(others)}): ${remedy}.`
  }
  return undefined
}

/**
 * Says what keeps a version's round from standing for the commit to be tagged: the pages of its file
 * ({@link roundPageProblems}), the commit its round looked at, the commit of Page QA's newest run (a run that was
 * called off says nothing) and the commit of E2E's whole run that counts when it is green ({@link E2E_WHOLE_RUN}: a red
 * or a going one is named by the workflows' problems, whatever its commit), each of which `main`'s head must be or
 * follow with the version's record alone between them ({@link standsForHeadProblem}). Without it, a green whole run of
 * an older commit would pass a version whose five projects never ran on the commit to be tagged (#1080).
 *
 * `qa:release` calls it for the version it is asked about.
 *
 * @param gh - The GitHub command line.
 * @param versionFile - The version file; `undefined` while it is not written, which the record's problems name.
 * @param roundPages - The round's list ({@link versionRoundPages}).
 * @returns One sentence for each problem; none when the round stands for `main`'s head.
 * @throws When GitHub does not answer.
 *
 * @example
 * ```ts
 * versionRoundProblems(gh, { file: 'reviews/v2.json', record }, roundPages) // => []
 * ```
 */
export function versionRoundProblems(
  gh: GitHubCli,
  versionFile: VersionFile | undefined,
  roundPages: readonly string[],
): string[] {
  // A version file that is not written has nothing to hold to the head
  if (versionFile === undefined) {
    return []
  }
  const { file, record } = versionFile
  const head = mainHead(gh)
  const pageQaRun = workflowRunsOf(gh, PAGE_QA, {
    branch: 'main',
  }).find((run) => !SAYS_NOTHING.includes(run.conclusion))
  const wholeRun = workflowRunsOf(gh, E2E_WHOLE_RUN, {
    branch: 'main',
  }).find((run) => saysSomething(gh, E2E_WHOLE_RUN, run))
  return [
    ...roundPageProblems(versionFile, roundPages),
    standsForHeadProblem(
      gh,
      `The round of ${file}`,
      record.commit,
      head,
      record.version,
      LOOK_AGAIN,
    ),
    // A Page QA that never ran is named by the workflows' problems
    pageQaRun === undefined
      ? undefined
      : standsForHeadProblem(
          gh,
          "Page QA's newest run",
          pageQaRun.headSha,
          head,
          record.version,
          LOOK_AGAIN,
        ),
    // A green whole run counts for the tag only on its commit; a red or a going one is named by the workflows' problems
    wholeRun?.conclusion === 'success'
      ? standsForHeadProblem(
          gh,
          `E2E's whole run ${wholeRun.url}`,
          wholeRun.headSha,
          head,
          record.version,
          START_THE_WHOLE_RUN,
        )
      : undefined,
  ].filter((problem) => problem !== undefined)
}

/**
 * Asks GitHub for the open issues of the repository: a version ships only when none is open (`PRODUCT_GOAL.md`,
 * Proof).
 *
 * `qa:release` calls it before a version's tag.
 *
 * @param gh - The GitHub command line.
 * @returns The open issues, by number; past 1,000 the first 1,000, which fail the gate all the same.
 * @throws When GitHub does not answer, or answers in another shape.
 *
 * @example
 * ```ts
 * openIssues(gh).map((issue) => issue.number) // => [466, 467]
 * ```
 */
export function openIssues(gh: GitHubCli): GitHubItem[] {
  return GITHUB_ITEMS.parse(
    JSON.parse(
      gh([
        'issue',
        'list',
        '--state',
        'open',
        '--json',
        'number,title,url',
        '--limit',
        '1000',
      ]),
    ),
  ).toSorted((first, second) => first.number - second.number)
}

/** A finding that a version file says a pull request fixed. */
interface Fix {
  /** The version file, which the problem names. */
  readonly file: string
  /** The finding's id. */
  readonly id: string
  /** The number of the pull request that fixed it. */
  readonly fixedBy: number
}

/**
 * Lists the findings of version files that a pull request fixed (`fixed` and `fixed-with-rule`), with that pull
 * request's number.
 *
 * `qa:release` calls it on the file of the version it is about to release (every file when none is asked about).
 *
 * @param records - Version files as {@link readVersionRecords} reads them.
 * @returns One fix for each such finding, in the order of the files and their findings.
 *
 * @example
 * ```ts
 * fixesOf(readVersionRecords())[0] // => { file: 'reviews/v1.json', id: 'v1-dr-1', fixedBy: 458 }
 * ```
 */
export function fixesOf(records: ReturnType<typeof readVersionRecords>): Fix[] {
  return records.flatMap(({ file, record }) =>
    record.findings.flatMap((finding) =>
      'fixedBy' in finding
        ? [{ file, id: finding.id, fixedBy: finding.fixedBy }]
        : [],
    ),
  )
}

/**
 * Asks GitHub for the numbers of every merged pull request of the repository, once, so that each `fixedBy` of a
 * version file can be looked up.
 *
 * `qa:release` calls it before a version's tag.
 *
 * @param gh - The GitHub command line.
 * @returns The numbers.
 * @throws When GitHub does not answer, or answers in another shape.
 *
 * @example
 * ```ts
 * mergedPullRequestNumbers(gh).has(458) // => true
 * ```
 */
export function mergedPullRequestNumbers(gh: GitHubCli): Set<number> {
  const merged = z
    .array(z.object({ number: z.int() }))
    .parse(
      JSON.parse(
        gh([
          'pr',
          'list',
          '--state',
          'merged',
          '--json',
          'number',
          '--limit',
          '10000',
        ]),
      ),
    )
  return new Set(merged.map((pull) => pull.number))
}

/**
 * Names each fix whose pull request is no merged pull request of the repository: an issue's number, an open or closed
 * pull request, or a number nobody used would close a finding with nothing.
 *
 * @param fixes - The fixes of the version files ({@link fixesOf}).
 * @param merged - The numbers of the merged pull requests ({@link mergedPullRequestNumbers}).
 * @returns One sentence for each such fix; none when every fix is a merged pull request.
 *
 * @example
 * ```ts
 * unmergedFixProblems([{ file: 'reviews/v1.json', id: 'v1-dr-1', fixedBy: 7 }], new Set([458])) // => ['reviews/v1.json: v1-dr-1 is fixed by #7, which is no merged pull request of the repository.']
 * ```
 */
export function unmergedFixProblems(
  fixes: readonly Fix[],
  merged: ReadonlySet<number>,
): string[] {
  return fixes
    .filter((fix) => !merged.has(fix.fixedBy))
    .map(
      (fix) =>
        `${fix.file}: ${fix.id} is fixed by #${fix.fixedBy}, which is no merged pull request of the repository.`,
    )
}

/** What the gate found, each part from its own question to GitHub or the project. */
interface GateFindings {
  /** What is wrong with the version files (from `lib/review-record.ts`). */
  readonly recordProblems: readonly string[]
  /** What keeps the version's round from standing for the commit to be tagged ({@link versionRoundProblems}). */
  readonly roundProblems: readonly string[]
  /** The fixes that name no merged pull request ({@link unmergedFixProblems}). */
  readonly fixProblems: readonly string[]
  /** The required workflows that are not green ({@link requiredWorkflowProblems}). */
  readonly workflows: readonly string[]
  /** The open issues ({@link openIssues}). */
  readonly issues: readonly GitHubItem[]
}

/**
 * Lists what stops a version's tag: each problem of the version's file, each problem of its round, each fix that names no merged pull request, each workflow of `main` that
 * is not green, and each open issue.
 *
 * @param findings - What the gate found.
 * @returns One sentence for each; none when the version may be tagged.
 *
 * @example
 * ```ts
 * releaseProblems({ recordProblems: [], roundProblems: [], fixProblems: [], workflows: [], issues: [] }) // => []
 * ```
 */
export function releaseProblems(findings: GateFindings): string[] {
  return [
    ...findings.recordProblems,
    ...findings.roundProblems,
    ...findings.fixProblems,
    ...findings.workflows,
    ...findings.issues.map(
      (issue) =>
        `Issue #${issue.number} "${issue.title}" is open: a version ships only when no issue is open (${issue.url}).`,
    ),
  ]
}

/** The line the gate prints after its verdict: `pnpm verify` runs on a machine, and no workflow runs it whole. */
export const VERIFY_UNSEEN =
  "The gate cannot see pnpm verify (PRODUCT_GOAL.md, Proof): run it whole on main's head, the commit to be tagged, once the version's record has merged, see it exit 0 and keep its log."

/**
 * Words what `pnpm qa:release` prints: each problem on a line of its own, or the line that says there is none, and
 * then always the line that says what the gate cannot see, so that a green gate is not read as "`pnpm verify` exits 0".
 *
 * @param problems - What stops the tag ({@link releaseProblems}).
 * @returns The text to print.
 *
 * @example
 * ```ts
 * gateReport(['The workflow Walk (walk.yml) has no run on main.']).split('\n').length // => 2
 * ```
 */
export function gateReport(problems: readonly string[]): string {
  const verdict =
    problems.length === 0
      ? 'Every fix is a merged pull request, every workflow of main is green and no issue is open.'
      : problems.join('\n')
  return `${verdict}\n${VERIFY_UNSEEN}`
}
