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

/**
 * Lists what stops a version's tag: each merged pull request whose visual review is not recorded, and each problem of
 * the version's file.
 *
 * @param pending - The merged pull requests that still carry the label.
 * @param recordProblems - What is wrong with the version's file (from `lib/review-record.ts`), when a version was asked for.
 * @returns One sentence for each; none when the version may be tagged.
 *
 * @example
 * ```ts
 * releaseProblems([], []) // => []
 * ```
 */
export function releaseProblems(
  pending: readonly PendingPullRequest[],
  recordProblems: readonly string[],
): string[] {
  return [
    ...pending.map(
      (pull) =>
        `#${pull.number} "${pull.title}" is merged and still carries "${VISUAL_PENDING_LABEL}": record its visual review (${pull.url}).`,
    ),
    ...recordProblems,
  ]
}
