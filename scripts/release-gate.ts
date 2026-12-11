import { z } from 'zod'

import { VISUAL_PENDING_LABEL } from '../lib/review-record.ts'
import type { readVersionRecords } from '../lib/review-record.ts'

import type { GitHubCli } from './pull-request-qa.ts'

/** A list of pull requests or issues, as `gh pr list` and `gh issue list` give them with `--json number,title,url`. */
const GITHUB_ITEMS = z.array(
  z.object({ number: z.int(), title: z.string(), url: z.string() }),
)

/** A pull request or an issue: its number, its title and its address. */
type GitHubItem = z.infer<typeof GITHUB_ITEMS>[number]

/**
 * Asks GitHub for the merged pull requests that still carry the label {@link VISUAL_PENDING_LABEL}.
 *
 * `qa:release` calls it before a version's tag.
 *
 * @param gh - The GitHub command line.
 * @returns The pull requests, by number; none when every merged pull request is reviewed.
 * @throws When GitHub does not answer, or answers in another shape.
 *
 * @example
 * ```ts
 * pendingPullRequests(gh).map((pull) => pull.number) // => [73, 75]
 * ```
 */
export function pendingPullRequests(gh: GitHubCli): GitHubItem[] {
  return GITHUB_ITEMS.parse(
    JSON.parse(
      gh([
        'pr',
        'list',
        '--state',
        'merged',
        '--label',
        VISUAL_PENDING_LABEL,
        '--json',
        'number,title,url',
        '--limit',
        '1000',
      ]),
    ),
  ).toSorted((first, second) => first.number - second.number)
}

/**
 * Reads the version that `pnpm qa:release` was asked about.
 *
 * @param args - The arguments after the script's name.
 * @returns The version, or `undefined` when none was asked about: then the gate looks at the pull requests alone.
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
  // No version asked about: the gate looks at the pull requests alone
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
   * Set when the workflow runs on `merge_group` and not on a push: the runs that count are then those of the commit at
   * `main`'s head (the run of the merge group that became that commit, or a schedule's or a run by hand of the same
   * commit), not the newest runs on the branch `main`, where no push starts it.
   */
  readonly testedByTheQueue?: true
}

/**
 * The workflows that must be green on `main` before a version's tag: every file of `.github/workflows/`, since
 * `PRODUCT_GOAL.md` (Proof) asks for every workflow of `main`, and a pull request runs only some of what they judge.
 * The eight that the merge queue runs (`merge_group`) run on no push: a commit reaches `main` only as the head of a
 * merge group, whose runs tested that very commit, so their rows read the runs of `main`'s head (`testedByTheQueue`).
 * A workflow whose runs differ by what started them has a row for each kind that must be green: E2E runs Chromium
 * alone on a merge group and all five projects on its daily schedule, Production QA a plan of the pages on a deploy and
 * the whole sitemap on its weekly schedule or when started by hand, so a green partial run never hides a red whole
 * one. A weekly run must also be recent: the link check, so that a source that died since its last run does not ship,
 * and Production QA's whole run, which a run by hand before a version renews (#794). `release-gate.test.ts` fails when
 * a file of the folder has no row here, or a row no file, and when the rows tested by the queue are not the files that
 * run on `merge_group`.
 */
export const REQUIRED_WORKFLOWS: readonly RequiredWorkflow[] = [
  { file: 'build.yml', name: 'Build', testedByTheQueue: true },
  { file: 'e2e.yml', name: 'E2E', testedByTheQueue: true },
  {
    file: 'e2e.yml',
    name: 'E2E, the daily run of all five projects',
    events: ['schedule'],
  },
  { file: 'fallow.yml', name: 'Fallow', testedByTheQueue: true },
  { file: 'format.yml', name: 'Format', testedByTheQueue: true },
  { file: 'lint.yml', name: 'Lint', testedByTheQueue: true },
  { file: 'live.yml', name: 'Live' },
  { file: 'production-qa.yml', name: 'Production QA' },
  {
    file: 'production-qa.yml',
    name: 'Production QA, the weekly run of the whole sitemap',
    events: ['schedule', 'workflow_dispatch'],
    maxAgeDays: 7,
  },
  { file: 'rebuild.yml', name: 'Rebuild' },
  { file: 'source-links.yml', name: 'Source links', maxAgeDays: 7 },
  { file: 'test.yml', name: 'Test', testedByTheQueue: true },
  { file: 'typecheck.yml', name: 'TypeCheck', testedByTheQueue: true },
  { file: 'walk.yml', name: 'Walk', testedByTheQueue: true },
]

/**
 * How many of a workflow's newest runs the gate reads, on `main` or of its head, for each trigger a row names. Live and
 * Production QA skip about half of their runs (every status of a commit starts them), so 100 holds a run that says
 * something for every workflow.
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

/** The runs of one workflow, as `gh run list` gives them. */
const WORKFLOW_RUNS = z.array(
  z.object({
    status: z.string(),
    conclusion: z.string(),
    createdAt: z.string(),
    url: z.string(),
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
 * @returns Its newest runs at that place that the row counts, {@link RUNS_READ} at most for each trigger, newest first.
 * @throws When GitHub does not answer, knows no such workflow, or answers in another shape.
 *
 * @example
 * ```ts
 * workflowRunsOf(gh, { file: 'rebuild.yml', name: 'Rebuild' }, { branch: 'main' })[0]?.conclusion // => 'success'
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
            'status,conclusion,createdAt,url',
          ]),
        ),
      ),
    )
    .toSorted((first, second) =>
      second.createdAt.localeCompare(first.createdAt),
    )
}

/**
 * Says what keeps one required workflow from counting as green at its place. The newest run that says something stands
 * for the workflow (a run that was cancelled or skipped says nothing of the code).
 *
 * @param workflow - The required workflow.
 * @param place - Where its runs stand ({@link workflowRunsOf}): a sentence names `main`, or its head by a short SHA.
 * @param runs - Its newest runs at that place, newest first ({@link workflowRunsOf}).
 * @param now - The moment the gate runs, against which the age of the run is measured.
 * @returns One sentence when the workflow has no run, no run that says something, a run still going, a red run, or a
 * run older than its greatest age; nothing when it is green.
 *
 * @example
 * ```ts
 * workflowProblem({ file: 'walk.yml', name: 'Walk' }, { branch: 'main' }, [], new Date()) // => 'The workflow Walk (walk.yml) has no run on main.'
 * ```
 */
function workflowProblem(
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
  const newest = runs.find((run) => !SAYS_NOTHING.includes(run.conclusion))
  // Runs that were all called off or skipped have shown nothing either
  if (newest === undefined) {
    return `The workflow ${name} (${file}) has no run ${where} that says anything: its newest ${runs.length} were cancelled or skipped.`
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
 * and lists the ones that are not green.
 *
 * `qa:release` calls it, since `main` must be all green when a version is tagged (`PRODUCT_GOAL.md`, Proof).
 *
 * @param gh - The GitHub command line.
 * @param now - The moment the gate runs.
 * @param required - The workflows to ask about; {@link REQUIRED_WORKFLOWS} unless given.
 * @returns One sentence for each workflow that is not green, in the order of the list; none when `main` is all green.
 * @throws When GitHub does not answer ({@link mainHead}, {@link workflowRunsOf}).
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
      workflow,
      place,
      workflowRunsOf(gh, workflow, place),
      now,
    )
    return problem === undefined ? [] : [problem]
  })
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
  /** The merged pull requests that still carry the label ({@link pendingPullRequests}). */
  readonly pending: readonly GitHubItem[]
  /** What is wrong with the version files (from `lib/review-record.ts`). */
  readonly recordProblems: readonly string[]
  /** The fixes that name no merged pull request ({@link unmergedFixProblems}). */
  readonly fixProblems: readonly string[]
  /** The required workflows that are not green ({@link requiredWorkflowProblems}). */
  readonly workflows: readonly string[]
  /** The open issues ({@link openIssues}). */
  readonly issues: readonly GitHubItem[]
}

/**
 * Lists what stops a version's tag: each merged pull request whose visual review is not recorded, each problem of the
 * version's file, each fix that names no merged pull request, each workflow of `main` that is not green, and each open
 * issue.
 *
 * @param findings - What the gate found.
 * @returns One sentence for each; none when the version may be tagged.
 *
 * @example
 * ```ts
 * releaseProblems({ pending: [], recordProblems: [], fixProblems: [], workflows: [], issues: [] }) // => []
 * ```
 */
export function releaseProblems(findings: GateFindings): string[] {
  return [
    ...findings.pending.map(
      (pull) =>
        `#${pull.number} "${pull.title}" is merged and still carries "${VISUAL_PENDING_LABEL}": record its visual review (${pull.url}).`,
    ),
    ...findings.recordProblems,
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
  'The gate cannot see pnpm verify (PRODUCT_GOAL.md, Proof): run it on the commit to be tagged and see it exit 0.'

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
      ? 'No merged pull request waits for its visual review, every fix is a merged pull request, every workflow of main is green and no issue is open.'
      : problems.join('\n')
  return `${verdict}\n${VERIFY_UNSEEN}`
}
