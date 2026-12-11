/**
 * The plan job of the Production QA workflow: decides which pages a run opens. On a deploy it plans the pages that the
 * merge changed and a fixed sample of every kind of page, which ends in minutes; on the weekly schedule, and before a
 * version, it plans the whole sitemap. It writes the plan as JSON, for `pnpm qa:production --plan`, and in a workflow
 * hands the page jobs' matrix the engines of the plan's scope (`GITHUB_OUTPUT`).
 *
 * Run it as `pnpm qa:plan --scope changed --commit <sha>` (with `GH_TOKEN` and `GITHUB_REPOSITORY` in the environment)
 * or `pnpm qa:plan --scope full`. Its rules are in `production-plan.ts`.
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'

import { loadCatalog } from '../lib/catalog.ts'

import { runGitHubCli } from './github-cli.ts'
import { PRODUCTION_ADDRESS } from './live-site.ts'
import { buildPlan, planCatalogOf, planOutputs } from './production-plan.ts'
import { askForSitemap, sitemapPaths } from './production-qa.ts'
import { changedFilesOfCommit } from './pull-request-qa.ts'

/**
 * Makes the plan the command line asked for and writes it.
 *
 * @throws When the options are wrong, or GitHub refuses a request.
 */
async function plan(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      scope: { type: 'string', default: 'changed' },
      commit: { type: 'string' },
      origin: { type: 'string', default: PRODUCTION_ADDRESS },
      out: { type: 'string', default: '.qa-production/plan.json' },
    },
    strict: true,
  })
  const result = buildPlan(
    values.scope === 'full' ? 'full' : 'changed',
    changedFilesOfCommit(
      runGitHubCli,
      process.env.GITHUB_REPOSITORY,
      values.commit,
    ),
    sitemapPaths((await askForSitemap(values.origin)).text),
    planCatalogOf(loadCatalog()),
  )
  mkdirSync(dirname(values.out), { recursive: true })
  writeFileSync(values.out, `${JSON.stringify(result, null, 2)}\n`)
  const outputs = process.env.GITHUB_OUTPUT
  // In a workflow the page jobs take their engines from the plan; on a machine there is no output to write
  if (outputs !== undefined) {
    appendFileSync(outputs, planOutputs(result))
  }
  console.log(
    `Plan: ${result.scope}, ${result.addresses.length} addresses named.`,
  )
}

plan().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
