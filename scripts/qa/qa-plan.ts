/**
 * The plan of a review (`PR_CYCLE.md`, steps 4 and 8): says whether the files a branch changed change what a page shows,
 * which decides whether `/design-review` runs, and lists the pages to open on a local build at 390, 768 and 1280 px.
 * The changed files are the branch's against the point where it left the base: committed and uncommitted changes, a
 * deleted or renamed file by each of its paths (`git diff --no-renames`), and new files not yet added.
 *
 * Run it as `pnpm qa:plan` (the branch against `origin/main`) or `pnpm qa:plan --base <commit>` (a fix of a version's
 * round, against the round's commit). When a changed file shows, it reads the sitemap of the hosted build
 * (`pnpm build:hosted`), never the deployed site's. Its rules are in `page-plan.ts` and `pull-request-qa.ts`.
 */
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'

import { loadCatalog } from '../../lib/catalog.ts'

import {
  hostedSitemapOf,
  planCatalogOf,
  reviewPlan,
  reviewPlanReport,
} from './page-plan.ts'
import { pageRenderingLibFiles } from './pull-request-qa.ts'

/**
 * Runs git with arguments (no shell) and gives the lines it printed.
 *
 * @param args - The arguments.
 * @returns Each line it printed that is not empty.
 * @throws When git fails, with what it said: a base it does not know, for one.
 */
function gitLines(args: readonly string[]): string[] {
  return execFileSync('git', [...args], { encoding: 'utf8' })
    .split('\n')
    .filter((line) => line !== '')
}

/**
 * Lists the files the branch changed since it left a base: committed and uncommitted changes against the merge base, and
 * new files not yet added, each once.
 *
 * @param base - The commit or branch the branch is held against.
 * @returns The paths, from the project's root, sorted.
 */
function changedFilesSince(base: string): string[] {
  const [mergeBase = base] = gitLines(['merge-base', base, 'HEAD'])
  return [
    ...new Set([
      ...gitLines(['diff', '--name-only', '--no-renames', mergeBase]),
      ...gitLines(['ls-files', '--others', '--exclude-standard']),
    ]),
  ].toSorted()
}

/**
 * Plans the review of the branch and prints it.
 *
 * @throws When the options are wrong, git fails, or a changed file shows and the hosted build's sitemap is missing or
 * older than the checkout.
 */
function plan(): void {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: { base: { type: 'string', default: 'origin/main' } },
    strict: true,
  })
  const changedFiles = changedFilesSince(values.base)
  const catalog = loadCatalog()
  const sitemap = hostedSitemapOf(catalog)
  const review = reviewPlan({
    changedFiles,
    renderingLibFiles: pageRenderingLibFiles(process.cwd()),
    sitemap: sitemap.paths,
    catalog: planCatalogOf(catalog),
  })
  console.log(
    reviewPlanReport({
      review,
      changedCount: changedFiles.length,
      base: values.base,
      sitemapProblems: sitemap.problems,
    }).join('\n'),
  )
  process.exitCode =
    review.showingFiles.length > 0 && sitemap.problems.length > 0 ? 1 : 0
}

try {
  plan()
} catch (error: unknown) {
  console.error(error)
  process.exitCode = 1
}
