import { z } from 'zod'

import { VISUAL_PENDING_LABEL } from '../lib/review-record.ts'

import type { GitHubCli } from './pull-request-qa.ts'

/** The merged pull requests that still carry the label of a visual review that is not recorded. */
const PENDING_PULL_REQUESTS = z.array(
  z.object({ number: z.int(), title: z.string(), url: z.string() }),
)

/** A merged pull request whose visual review is not recorded. */
type PendingPullRequest = z.infer<typeof PENDING_PULL_REQUESTS>[number]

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
export function pendingPullRequests(gh: GitHubCli): PendingPullRequest[] {
  return PENDING_PULL_REQUESTS.parse(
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

/** The runs of the workflows on `main`, as `gh run list` gives them. */
const WORKFLOW_RUNS = z.array(
  z.object({
    workflowName: z.string(),
    status: z.string(),
    conclusion: z.string(),
    createdAt: z.string(),
    url: z.string(),
  }),
)

/** One run of a workflow. */
type WorkflowRun = z.infer<typeof WORKFLOW_RUNS>[number]

/**
 * Asks GitHub for the latest runs of the workflows on `main`.
 *
 * `qa:release` calls it, since `main` must be all green when a version is tagged (`PRODUCT_GOAL.md`, Proof), and the
 * slow suites are no merge gate.
 *
 * @param gh - The GitHub command line.
 * @returns The runs, newest first.
 * @throws When GitHub does not answer, or answers in another shape.
 *
 * @example
 * ```ts
 * workflowRunsOfMain(gh)[0]?.workflowName // => 'E2E'
 * ```
 */
export function workflowRunsOfMain(gh: GitHubCli): WorkflowRun[] {
  return WORKFLOW_RUNS.parse(
    JSON.parse(
      gh([
        'run',
        'list',
        '--branch',
        'main',
        '--limit',
        '300',
        '--json',
        'workflowName,status,conclusion,createdAt,url',
      ]),
    ),
  ).toSorted((first, second) => second.createdAt.localeCompare(first.createdAt))
}

/** The conclusions that say nothing of the code: a run that was called off or had nothing to do. */
const SAYS_NOTHING = ['cancelled', 'skipped', 'neutral', 'stale']

/**
 * Lists the workflows of `main` that are not green: the newest run of each that said something (a run that was
 * cancelled or skipped says nothing) must have ended in success.
 *
 * @param runs - The runs of the workflows on `main`, newest first.
 * @returns One sentence for each workflow that is red or still running; none when `main` is all green.
 *
 * @example
 * ```ts
 * workflowProblems([{ workflowName: 'E2E', status: 'completed', conclusion: 'success', createdAt: '2026-12-05T10:00:00Z', url: '' }]) // => []
 * ```
 */
export function workflowProblems(runs: readonly WorkflowRun[]): string[] {
  const newest = new Map<string, WorkflowRun>()
  // The newest run of each workflow that said something stands for the workflow
  for (const run of runs) {
    // A run that was called off or skipped says nothing of the code, and a workflow already seen has its newer run
    if (
      !SAYS_NOTHING.includes(run.conclusion) &&
      !newest.has(run.workflowName)
    ) {
      newest.set(run.workflowName, run)
    }
  }
  return [...newest.values()]
    .filter((run) => run.status !== 'completed' || run.conclusion !== 'success')
    .map((run) =>
      run.status === 'completed'
        ? `The workflow ${run.workflowName} is red on main (${run.conclusion}): ${run.url}`
        : `The workflow ${run.workflowName} is still running on main: ${run.url}`,
    )
    .toSorted()
}

/**
 * Lists what stops a version's tag: each merged pull request whose visual review is not recorded, each problem of the
 * version's file, and each workflow of `main` that is not green.
 *
 * @param pending - The merged pull requests that still carry the label.
 * @param recordProblems - What is wrong with the version's file (from `lib/review-record.ts`), when a version was asked for.
 * @param workflows - The workflows of `main` that are not green ({@link workflowProblems}).
 * @returns One sentence for each; none when the version may be tagged.
 *
 * @example
 * ```ts
 * releaseProblems([], [], []) // => []
 * ```
 */
export function releaseProblems(
  pending: readonly PendingPullRequest[],
  recordProblems: readonly string[],
  workflows: readonly string[],
): string[] {
  return [
    ...pending.map(
      (pull) =>
        `#${pull.number} "${pull.title}" is merged and still carries "${VISUAL_PENDING_LABEL}": record its visual review (${pull.url}).`,
    ),
    ...recordProblems,
    ...workflows,
  ]
}
