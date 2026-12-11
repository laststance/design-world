import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, posix } from 'node:path'

import { z } from 'zod'

import {
  VISUAL_PENDING_LABEL,
  VISUAL_REVIEW_HEADING,
  visualReviewComment,
} from '../lib/review-record.ts'
import type { VisualReview } from '../lib/review-record.ts'

import { parseQaPlan, scopeOf } from './production-plan.ts'
import {
  errorSentence,
  mergeQaResults,
  parseQaResult,
  QA_WINDOWS,
  resultProblems,
  runVerdict,
  windowName,
} from './production-qa.ts'
import type { QaFailure, QaResult } from './production-qa.ts'

/** The heading that opens the comment which tells a merged pull request what the mechanical production QA found. */
const MECHANICAL_QA_HEADING = '## Production QA (mechanical)'

/** The colour of the label {@link VISUAL_PENDING_LABEL} when the workflow has to make it. */
const LABEL_COLOR = 'fbca04'

/** What the label says to whoever opens it. */
const LABEL_DESCRIPTION =
  'Merged and deployed; its visual review is not recorded yet (PR_CYCLE.md, steps 5 and 6)'

/**
 * Runs the GitHub command line with arguments and gives what it printed.
 *
 * The production report calls it through this type, so that a test hands it a fake and nothing goes to GitHub.
 */
export type GitHubCli = (args: readonly string[]) => string

/**
 * The folders whose files are what a page shows; a file in one of them changes the pages. `scripts/patches/` holds the
 * patches of Blume, Astro, its React renderer and Base UI, which change the search dialog, the page tree, the social
 * cards and the hover of every page (#545).
 */
const FOLDERS_THAT_SHOW = [
  'components/',
  'features/',
  'specimens/',
  'pages/',
  'content/',
  'variants/',
  'scripts/patches/',
]

/** The files at the root that shape every page: the theme, the registry of the site's tags and the site's configuration. */
const ROOT_FILES_THAT_SHOW = ['theme.css', 'components.ts', 'blume.config.ts']

/** A unit test: it renders no page, whatever folder it stands in. */
const UNIT_TEST = /\.test\.tsx?$/u

/**
 * What a module imports from a file next to it or above it: `from './x.ts'`, `import './x.css'` and
 * `import('./x.ts')`.
 */
const RELATIVE_IMPORT =
  /(?:\bfrom|\bimport)\s*\(?\s*['"](?<specifier>\.{1,2}\/[^'"]+)['"]/gu

/** The kinds of file that hold imports. */
const CODE_FILE = /\.(?:astro|tsx?|mjs)$/u

/**
 * Lists the paths a module imports, resolved from the project's root, that name a file of `lib/`.
 *
 * @param file - The importing file's path from the project's root.
 * @param text - Its text.
 * @param exists - Whether a path from the project's root is a file.
 * @returns The paths of the files of `lib/` it imports, each as a file that exists.
 *
 * @example
 * ```ts
 * libImportsOf('features/a/A.astro', "import { x } from '../../lib/catalog.ts'", () => true) // => ['lib/catalog.ts']
 * ```
 */
export function libImportsOf(
  file: string,
  text: string,
  exists: (path: string) => boolean,
): string[] {
  return [...text.matchAll(RELATIVE_IMPORT)].flatMap((match) => {
    const specifier = match.groups?.specifier ?? ''
    // A module may name a `.ts` file with `.js`, as TypeScript lets it
    const resolved = posix
      .normalize(posix.join(posix.dirname(file), specifier))
      .replace(/\.js$/u, '.ts')
    return resolved.startsWith('lib/') &&
      CODE_FILE.test(resolved) &&
      !UNIT_TEST.test(resolved) &&
      exists(resolved)
      ? [resolved]
      : []
  })
}

/**
 * Lists the files of a folder and under it that hold code a page is made from, as paths from the project's root.
 *
 * @param projectRoot - The project's folder.
 * @param folder - The folder, from the root.
 * @returns The files that are code and no unit test.
 */
function codeFilesUnder(projectRoot: string, folder: string): string[] {
  const path = join(projectRoot, folder)
  return existsSync(path)
    ? readdirSync(path, { recursive: true, encoding: 'utf8' })
        .map((file) => posix.join(folder, file))
        .filter((file) => CODE_FILE.test(file) && !UNIT_TEST.test(file))
    : []
}

/**
 * Finds the files of `lib/` that a page is rendered from: the ones that the components, the features, the pages, the
 * specimens and the site's configuration import, and the ones those import in turn.
 *
 * {@link changesWhatAPageShows} asks it, so that a change to such a file puts the visual review on a merge. Read from
 * the code each time, so that a new file of `lib/` is counted from the commit that imports it.
 *
 * @param projectRoot - The project's folder.
 * @returns The paths from the project's root.
 *
 * @example
 * ```ts
 * pageRenderingLibFiles('.').has('lib/catalog.ts') // => true
 * ```
 */
export function pageRenderingLibFiles(projectRoot: string): Set<string> {
  const exists = (path: string): boolean => existsSync(join(projectRoot, path))
  const roots = [
    ...['components', 'features', 'pages', 'specimens'].flatMap((folder) =>
      codeFilesUnder(projectRoot, folder),
    ),
    ...ROOT_FILES_THAT_SHOW.filter(
      (file) => CODE_FILE.test(file) && exists(file),
    ),
  ]
  const found = new Set<string>()
  const queue = [...roots]
  // Each file is read once, and a file of lib/ it imports is read in its turn
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    const text = readFileSync(join(projectRoot, file), 'utf8')
    // Each file of lib/ the file imports is followed once
    for (const imported of libImportsOf(file, text, exists)) {
      // A file already found has had its imports followed
      if (!found.has(imported)) {
        found.add(imported)
        queue.push(imported)
      }
    }
  }
  return found
}

/**
 * Says whether a merge changed what a page shows: the theme, a component, a feature, a specimen, a page, the content,
 * a variant, a patch of a package the site is built with, or a file of `lib/` that a page is rendered from. A unit test
 * shows nothing, wherever it stands.
 *
 * The report step asks it of the files of a merged pull request; a yes puts the label {@link VISUAL_PENDING_LABEL} on it.
 *
 * @param changedFiles - The pull request's files, as paths from the project's root.
 * @param renderingLibFiles - The files of `lib/` a page is rendered from ({@link pageRenderingLibFiles}).
 * @returns Whether any changed file is one that shows.
 *
 * @example
 * ```ts
 * changesWhatAPageShows(['theme.css'], new Set()) // => true
 * changesWhatAPageShows(['README.md', 'lib/catalog.test.ts'], new Set(['lib/catalog.ts'])) // => false
 * ```
 */
export function changesWhatAPageShows(
  changedFiles: readonly string[],
  renderingLibFiles: ReadonlySet<string>,
): boolean {
  return changedFiles.some(
    (file) =>
      !UNIT_TEST.test(file) &&
      (ROOT_FILES_THAT_SHOW.includes(file) ||
        FOLDERS_THAT_SHOW.some((folder) => file.startsWith(folder)) ||
        renderingLibFiles.has(file)),
  )
}

/**
 * Groups the failures of a run by page and problem, each with the engines and the windows it showed in, the windows in
 * the order the QA opens them ({@link QA_WINDOWS}).
 *
 * @param failures - The failures of a merged run.
 * @returns One group for each page and problem, by page.
 *
 * @example
 * ```ts
 * groupedFailures(failures)[0]?.where // => 'chromium 390 px touch, 768 px mouse; firefox 390 px touch'
 * ```
 */
export function groupedFailures(
  failures: readonly QaFailure[],
): { address: string; problem: string; where: string }[] {
  const windowOrder = QA_WINDOWS.map(windowName)
  const groups = new Map<string, Map<string, Set<string>>>()
  // Each failing problem of each page lands in the group of its page and its words
  for (const failure of failures) {
    // A failure may name several problems of the page
    for (const problem of failure.problems) {
      const key = `${failure.address}\u0000${problem}`
      const engines = groups.get(key) ?? new Map<string, Set<string>>()
      const windows = engines.get(failure.engine) ?? new Set<string>()
      windows.add(windowName(failure))
      engines.set(failure.engine, windows)
      groups.set(key, engines)
    }
  }
  return [...groups.entries()]
    .map(([key, engines]) => {
      const [address = '', problem = ''] = key.split('\u0000')
      const where = [...engines.entries()]
        .map(
          ([engine, windows]) =>
            `${engine} ${[...windows]
              .toSorted(
                (first, second) =>
                  windowOrder.indexOf(first) - windowOrder.indexOf(second),
              )
              .join(', ')}`,
        )
        .join('; ')
      return { address, problem, where }
    })
    .toSorted((first, second) => first.address.localeCompare(second.address))
}

/** How many failing pages the comment lists before it counts the rest. */
const GROUPS_LISTED = 30

/**
 * Writes the rows of a table of failing pages, as many as the comment lists.
 *
 * @param groups - The failures, grouped by page and problem ({@link groupedFailures}).
 * @returns One Markdown row for each of the first groups.
 *
 * @example
 * ```ts
 * tableRows(groupedFailures(failures))[0] // => '| `/licence` | chromium 390 | The page is 13px wider than the window. |'
 * ```
 */
function tableRows(
  groups: readonly { address: string; problem: string; where: string }[],
): string[] {
  return groups
    .slice(0, GROUPS_LISTED)
    .map(
      (group) =>
        `| \`${group.address}\` | ${group.where} | ${group.problem.replaceAll('|', '\\|')} |`,
    )
}

/**
 * Writes the comment that tells a merged pull request what the mechanical production QA found: the fixed heading, a
 * verdict, the size of the run, each problem, and what the merge asks for next when it changed a page.
 *
 * @param result - The merged result of the run.
 * @param needsVisualReview - Whether the merge changed what a page shows.
 * @returns The comment's Markdown.
 *
 * @example
 * ```ts
 * mechanicalComment(result, false).startsWith('## Production QA (mechanical)') // => true
 * ```
 */
export function mechanicalComment(
  result: QaResult,
  needsVisualReview: boolean,
): string {
  const problems = resultProblems(result)
  const groups = groupedFailures(result.failures)
  const runProblems = resultProblems({ ...result, failures: [] })
  const rows = tableRows(groups)
  const flakyRows = tableRows(groupedFailures(result.flaky))
  const rest =
    groups.length > GROUPS_LISTED
      ? [`And ${groups.length - GROUPS_LISTED} more.`, '']
      : []
  return [
    MECHANICAL_QA_HEADING,
    '',
    problems.length === 0
      ? '**Pass.** Every address answered 200, with no horizontal overflow and no console error.'
      : `**Fail.** ${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}.`,
    '',
    `${result.origin}, commit ${result.commit ?? 'unknown'}: ${result.addresses} addresses in ${result.engines.join(', ')} in windows of ${result.windows.map(windowName).join(', ')}, ${result.checked} page loads, the longest part took ${Math.round(result.seconds)} s.`,
    '',
    ...runProblems.map((problem) => `- ${problem}`),
    ...(runProblems.length > 0 ? [''] : []),
    ...(rows.length > 0
      ? ['| Page | Where | Problem |', '| --- | --- | --- |', ...rows, '']
      : []),
    ...rest,
    ...(flakyRows.length > 0
      ? [
          'Failed at a first look and passed at a second (a moment of the host; not counted as failures):',
          '',
          '| Page | Where | Problem |',
          '| --- | --- | --- |',
          ...flakyRows,
          '',
        ]
      : []),
    ...(needsVisualReview
      ? [
          `This merge changed what a page shows, so the pull request now carries the label \`${VISUAL_PENDING_LABEL}\`. Record its visual review (\`PR_CYCLE.md\`, steps 5 and 6).`,
          '',
        ]
      : []),
  ].join('\n')
}

/** The part of a pull request that the lookup of a commit's pull request reads. */
const COMMIT_PULL_REQUESTS = z.array(
  z.object({
    number: z.int(),
    merged_at: z.string().nullable(),
    base: z.object({ ref: z.string() }),
  }),
)

/**
 * Finds the pull request that was merged into `main` with a commit.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`.
 * @param sha - The commit.
 * @returns The pull request's number, or `null` for a commit that came in with no pull request.
 * @throws When GitHub does not answer ({@link GitHubCli}) or answers in a shape other than a list of pull requests.
 *
 * @example
 * ```ts
 * mergedPullRequestOf(gh, 'laststance/design-world', 'a1b2c3d') // => 73
 * ```
 */
export function mergedPullRequestOf(
  gh: GitHubCli,
  repo: string,
  sha: string,
): number | null {
  const pulls = COMMIT_PULL_REQUESTS.parse(
    JSON.parse(gh(['api', `repos/${repo}/commits/${sha}/pulls`])),
  )
  return (
    pulls.find((pull) => pull.merged_at !== null && pull.base.ref === 'main')
      ?.number ?? null
  )
}

/**
 * Lists the files of a pull request, as paths from the project's root.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`.
 * @param pullRequest - The pull request's number.
 * @returns The paths of the files it changed, added or removed.
 * @throws When GitHub refuses the request.
 *
 * @example
 * ```ts
 * pullRequestFiles(gh, 'laststance/design-world', 73) // => ['PR_CYCLE.md', 'scripts/qa-production.ts']
 * ```
 */
export function pullRequestFiles(
  gh: GitHubCli,
  repo: string,
  pullRequest: number,
): string[] {
  return gh([
    'api',
    `repos/${repo}/pulls/${pullRequest}/files`,
    '--paginate',
    '--jq',
    '.[].filename',
  ])
    .split('\n')
    .filter((file) => file !== '')
}

/**
 * Lists the files of the pull request that was merged with a commit.
 *
 * The plan job of the Production QA workflow calls it, to find the pages a merge changed.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`; none outside a workflow.
 * @param sha - The commit; none for a run on a schedule.
 * @returns The paths; none for a commit that came in with no pull request, and none outside a workflow.
 * @throws When GitHub refuses a request.
 *
 * @example
 * ```ts
 * changedFilesOfCommit(gh, 'laststance/design-world', 'a1b2c3d') // => ['theme.css']
 * ```
 */
export function changedFilesOfCommit(
  gh: GitHubCli,
  repo: string | undefined,
  sha: string | undefined,
): string[] {
  // Outside a workflow, or on a schedule, there is no commit to look up
  if (repo === undefined || sha === undefined) {
    return []
  }
  const pullRequest = mergedPullRequestOf(gh, repo, sha)
  return pullRequest === null ? [] : pullRequestFiles(gh, repo, pullRequest)
}

/**
 * Finds the comment of a pull request that opens with a heading.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`.
 * @param pullRequest - The pull request's number.
 * @param heading - The heading the comment opens with.
 * @returns The comment's id, or `undefined` when the pull request has none under that heading.
 * @throws When GitHub refuses the request.
 *
 * @example
 * ```ts
 * commentUnder(gh, 'laststance/design-world', 73, '## Visual review of the deployed pages') // => undefined
 * ```
 */
export function commentUnder(
  gh: GitHubCli,
  repo: string,
  pullRequest: number,
  heading: string,
): string | undefined {
  return gh([
    'api',
    `repos/${repo}/issues/${pullRequest}/comments`,
    '--paginate',
    '--jq',
    `.[] | select(.body | startswith(${JSON.stringify(heading)})) | .id`,
  ])
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line !== '')
}

/**
 * Puts a comment on a pull request, or, when the pull request has a comment under the same heading already, writes
 * the new text over it, so that a second run does not stack a second comment.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`.
 * @param pullRequest - The pull request's number.
 * @param heading - The heading the comment opens with.
 * @param body - The comment's Markdown, which opens with the heading.
 * @returns Whether an earlier comment was written over (`true`) or a new one was posted (`false`).
 * @throws When GitHub refuses a request.
 *
 * @example
 * ```ts
 * upsertComment(gh, 'laststance/design-world', 73, '## Production QA (mechanical)', body) // => false
 * ```
 */
export function upsertComment(
  gh: GitHubCli,
  repo: string,
  pullRequest: number,
  heading: string,
  body: string,
): boolean {
  const earlier = commentUnder(gh, repo, pullRequest, heading)
  // A comment under the heading is written over: a rerun never stacks a second
  if (earlier !== undefined) {
    gh([
      'api',
      '--method',
      'PATCH',
      `repos/${repo}/issues/comments/${earlier}`,
      '-f',
      `body=${body}`,
    ])
    return true
  }
  gh([
    'api',
    `repos/${repo}/issues/${pullRequest}/comments`,
    '-f',
    `body=${body}`,
  ])
  return false
}

/**
 * Makes the label {@link VISUAL_PENDING_LABEL} in the repository when it is missing.
 *
 * GitHub is asked for the label first: `gh api` prints the reason of a refusal on its standard output and only
 * "Validation Failed (HTTP 422)" in its error, so a refused creation cannot tell "there already" from another fault.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`.
 * @throws When GitHub refuses the question or the creation for another reason than the label not being there.
 *
 * @example
 * ```ts
 * ensureVisualPendingLabel(gh, 'laststance/design-world')
 * ```
 */
export function ensureVisualPendingLabel(gh: GitHubCli, repo: string): void {
  try {
    gh([
      'api',
      `repos/${repo}/labels/${encodeURIComponent(VISUAL_PENDING_LABEL)}`,
    ])
    // GitHub answered with the label: it is there already
    return
  } catch (error) {
    // Only a label that is not there is made; any other refusal goes through
    if (!(error instanceof Error && error.message.includes('(HTTP 404)'))) {
      throw error
    }
  }
  gh([
    'api',
    `repos/${repo}/labels`,
    '-f',
    `name=${VISUAL_PENDING_LABEL}`,
    '-f',
    `color=${LABEL_COLOR}`,
    '-f',
    `description=${LABEL_DESCRIPTION}`,
  ])
}

/**
 * Takes the label {@link VISUAL_PENDING_LABEL} off a pull request, when it carries it.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`.
 * @param pullRequest - The pull request's number.
 * @returns Whether the label was on the pull request.
 * @throws When GitHub refuses for another reason than the label not being on the pull request.
 *
 * @example
 * ```ts
 * removeVisualPendingLabel(gh, 'laststance/design-world', 73) // => true
 * ```
 */
export function removeVisualPendingLabel(
  gh: GitHubCli,
  repo: string,
  pullRequest: number,
): boolean {
  try {
    gh([
      'api',
      '--method',
      'DELETE',
      `repos/${repo}/issues/${pullRequest}/labels/${encodeURIComponent(VISUAL_PENDING_LABEL)}`,
    ])
    return true
  } catch (error) {
    // A pull request that never had the label, or lost it, is as it should be
    if (error instanceof Error && error.message.includes('404')) {
      return false
    }
    throw error
  }
}

/**
 * Records the visual review of a merged pull request: posts it as the one comment under the fixed heading (writing
 * over an earlier one) and takes the label {@link VISUAL_PENDING_LABEL} off the pull request.
 *
 * `qa:record` calls it with a review that the schema has checked.
 *
 * @param input - The GitHub command line, the repository, the pull request and its checked review.
 * @returns Whether an earlier record was written over, and whether the label was on the pull request.
 * @throws When the pull request is not merged, or GitHub refuses a request.
 *
 * @example
 * ```ts
 * recordVisualReview({ gh, repo: 'laststance/design-world', pullRequest: 73, review }) // => { wasWrittenOver: false, wasLabelled: true }
 * ```
 */
export function recordVisualReview(input: {
  readonly gh: GitHubCli
  readonly repo: string
  readonly pullRequest: number
  readonly review: VisualReview
}): { wasWrittenOver: boolean; wasLabelled: boolean } {
  const { gh, repo, pullRequest, review } = input
  const merged = gh([
    'api',
    `repos/${repo}/pulls/${pullRequest}`,
    '--jq',
    '.merged',
  ]).trim()
  // The review is of what was deployed: a pull request that is not merged has nothing deployed to review
  if (merged !== 'true') {
    throw new Error(
      `Pull request ${pullRequest} is not merged: only a merged and deployed pull request gets a visual review.`,
    )
  }
  const wasWrittenOver = upsertComment(
    gh,
    repo,
    pullRequest,
    VISUAL_REVIEW_HEADING,
    visualReviewComment(review),
  )
  return {
    wasWrittenOver,
    wasLabelled: removeVisualPendingLabel(gh, repo, pullRequest),
  }
}

/**
 * Reads the arguments of `pnpm qa:record`: the pull request's number and the file that holds the review.
 *
 * @param args - The arguments after the script's name.
 * @returns The pull request and the file.
 * @throws When there are not exactly two, or the first is no pull request's number.
 *
 * @example
 * ```ts
 * recordArguments(['73', 'review.json']) // => { pullRequest: 73, file: 'review.json' }
 * ```
 */
export function recordArguments(args: readonly string[]): {
  pullRequest: number
  file: string
} {
  const [number, file, ...others] = args
  // Two arguments, a pull request's number and a file, and no more
  if (
    number === undefined ||
    file === undefined ||
    others.length > 0 ||
    !/^[1-9]\d*$/u.test(number)
  ) {
    throw new Error(
      'Give the pull request and the file of its review: pnpm qa:record <pull request> <review.json>.',
    )
  }
  return { pullRequest: Number(number), file }
}

/**
 * Names the repository a command works on: the one the workflow runs in, or else the one the GitHub command line
 * finds for the checkout.
 *
 * @param fromEnvironment - The environment's `GITHUB_REPOSITORY`, which the workflows set.
 * @param gh - The GitHub command line.
 * @returns The repository, `owner/name`.
 * @throws When the environment does not say and GitHub does not answer.
 *
 * @example
 * ```ts
 * repositoryOf(undefined, gh) // => 'laststance/design-world'
 * ```
 */
export function repositoryOf(
  fromEnvironment: string | undefined,
  gh: GitHubCli,
): string {
  return (
    fromEnvironment ??
    gh([
      'repo',
      'view',
      '--json',
      'nameWithOwner',
      '--jq',
      '.nameWithOwner',
    ]).trim()
  )
}

/** What {@link reportProductionQa} did. */
interface ReportOutcome {
  /** The merged pull request of the commit; `null` when the commit came in without one. */
  readonly pullRequest: number | null
  /** Whether the pull request got the label. */
  readonly labelled: boolean
}

/**
 * Tells the pull request that was merged with a commit what the mechanical production QA found, and marks it for its
 * visual review when the merge changed what a page shows.
 *
 * The report step of the Production QA workflow calls it once the page jobs have written their results.
 *
 * @param input - The GitHub command line, the repository, the commit, the merged result and the files of `lib/` a
 * page is rendered from.
 * @returns The pull request, and whether it got the label.
 * @throws When GitHub refuses a request.
 *
 * @example
 * ```ts
 * reportProductionQa({ gh, repo: 'laststance/design-world', sha, result, renderingLibFiles }) // => { pullRequest: 73, labelled: true }
 * ```
 */
export function reportProductionQa(input: {
  readonly gh: GitHubCli
  readonly repo: string
  readonly sha: string
  readonly result: QaResult
  readonly renderingLibFiles: ReadonlySet<string>
}): ReportOutcome {
  const { gh, repo, sha, result, renderingLibFiles } = input
  const pullRequest = mergedPullRequestOf(gh, repo, sha)
  // A commit that came in with no pull request has none to tell
  if (pullRequest === null) {
    return { pullRequest, labelled: false }
  }
  const changedFiles = pullRequestFiles(gh, repo, pullRequest)
  // A pull request whose visual review is recorded does not get the label again when the run is run again
  const labelled =
    changesWhatAPageShows(changedFiles, renderingLibFiles) &&
    commentUnder(gh, repo, pullRequest, VISUAL_REVIEW_HEADING) === undefined
  // The label goes on before the comment says it did
  if (labelled) {
    ensureVisualPendingLabel(gh, repo)
    gh([
      'api',
      `repos/${repo}/issues/${pullRequest}/labels`,
      '-f',
      `labels[]=${VISUAL_PENDING_LABEL}`,
    ])
  }
  upsertComment(
    gh,
    repo,
    pullRequest,
    MECHANICAL_QA_HEADING,
    mechanicalComment(result, labelled),
  )
  return { pullRequest, labelled }
}

/**
 * Reads the result files a run's page jobs uploaded, all in one folder.
 *
 * @param folder - The folder.
 * @returns The results, and one sentence for each file that is no result (a job that died while it wrote).
 *
 * @example
 * ```ts
 * readResultFolder('qa-results').results.length // => 12
 * ```
 */
export function readResultFolder(folder: string): {
  results: QaResult[]
  problems: string[]
} {
  const files = existsSync(folder)
    ? readdirSync(folder)
        .filter((file) => file.endsWith('.json'))
        .toSorted()
    : []
  const results: QaResult[] = []
  const problems: string[] = []
  // Each file is a result or a problem of its own
  for (const file of files) {
    try {
      results.push(parseQaResult(readFileSync(join(folder, file), 'utf8')))
    } catch (error) {
      problems.push(`${file} is no result: ${errorSentence(error)}.`)
    }
  }
  return { results, problems }
}

/**
 * Runs the report of a Production QA run: reads the run's plan and its result files, puts the results together as the
 * plan's scope asks ({@link scopeOf}; the whole sitemap for a run with no plan), says what was wrong and, when the run
 * knows its repository and its commit, tells the pull request that was merged with the commit.
 *
 * `qa:report` calls it in the last job of the Production QA workflow.
 *
 * @param input - The folder of the result files, the run's plan file (none for a run of the whole sitemap), the commit,
 * the site, the repository (none outside the workflow), the GitHub command line and how to find the files of `lib/` a
 * page is rendered from.
 * @returns The merged result (with the problems of the files that were no result), the lines to print and whether the
 * run is sound.
 * @throws When the plan file cannot be read or is no plan, or GitHub refuses a request.
 *
 * @example
 * ```ts
 * reportRun({ folder: 'qa-results', plan: '.qa-production/plan.json', commit: sha, origin, repo: 'laststance/design-world', gh, renderingLibFiles }).isSound // => true
 * ```
 */
export function reportRun(input: {
  readonly folder: string
  readonly plan: string | undefined
  readonly commit: string | null
  readonly origin: string
  readonly repo: string | undefined
  readonly gh: GitHubCli
  readonly renderingLibFiles: () => ReadonlySet<string>
}): { result: QaResult; lines: string[]; isSound: boolean } {
  const { results, problems } = readResultFolder(input.folder)
  const merged = mergeQaResults(results, {
    origin: input.origin,
    commit: input.commit,
    scope: scopeOf(
      input.plan === undefined
        ? null
        : parseQaPlan(readFileSync(input.plan, 'utf8')),
    ),
  })
  const result = { ...merged, problems: [...merged.problems, ...problems] }
  const verdict = runVerdict(result)
  // Outside the workflow (no repository, no commit) there is no pull request to tell
  if (input.repo === undefined || input.commit === null) {
    return { result, lines: [verdict.text], isSound: verdict.isSound }
  }
  const outcome = reportProductionQa({
    gh: input.gh,
    repo: input.repo,
    sha: input.commit,
    result,
    renderingLibFiles: input.renderingLibFiles(),
  })
  return {
    result,
    lines: [
      verdict.text,
      outcome.pullRequest === null
        ? 'The commit came in with no pull request: nothing was posted.'
        : `Posted on pull request ${outcome.pullRequest}${outcome.labelled ? ', which now waits for its visual review' : ''}.`,
    ],
    isSound: verdict.isSound,
  }
}

/**
 * Writes the files a report leaves: the merged result as JSON, and, where the workflow gives a file for it, the
 * comment as the pull request has it, appended to the summary of the workflow run.
 *
 * `qa:report` calls it after {@link reportRun}.
 *
 * @param result - The merged result.
 * @param outFile - The file the merged result is written to; its folders are made.
 * @param summaryFile - The file of the run's summary (`GITHUB_STEP_SUMMARY`), or `undefined` outside a workflow.
 * @returns Whether the summary was written.
 *
 * @example
 * ```ts
 * writeReportFiles(result, '.qa-production/merged.json', process.env.GITHUB_STEP_SUMMARY) // => true
 * ```
 */
export function writeReportFiles(
  result: QaResult,
  outFile: string,
  summaryFile: string | undefined,
): boolean {
  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, `${JSON.stringify(result, null, 2)}\n`)
  // Outside a workflow there is no summary to write
  if (summaryFile === undefined) {
    return false
  }
  appendFileSync(summaryFile, mechanicalComment(result, false))
  return true
}
