import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'

/**
 * Why this file exists. The checks of this project sent 16.86 million requests to its deployed site in December 2026,
 * and the bill from Vercel was five times the usual one. The owner had every check that asked the site removed
 * (2026-12-31): a review, a script, a workflow and a test read a local build. This file fails when one of them names
 * a host of Vercel again, or takes the address of a server from outside.
 */

/** A host that Vercel serves a deployment at: the production site's, or a preview's. */
const VERCEL_HOST = /[\w-]+\.vercel\.app/u

/** The files that run a check: the workflows, the scripts, the tests a browser runs, the skills and the runners' settings. */
const RUNS_A_CHECK =
  /^(?:\.github\/|\.claude\/skills\/|scripts\/|tests\/|package\.json$|playwright[^/]*\.config\.ts$)/u

/** The files that may name the host, each with its reason. None of them asks it for anything. */
const NAMES_THE_HOST_ONLY: Readonly<Record<string, string>> = {
  'scripts/build-inventory.py':
    'the address of the entries, written into lib/inventory.json as the name of a source',
  'scripts/page-qa.ts': 'the host whose requests Page QA aborts',
  'scripts/page-qa.test.ts': 'the proof that Page QA refuses the host',
  'tests/site/agents.spec.ts': 'the commands that the page For agents shows',
  'tests/site/code-lines.spec.ts':
    'the commands that the page For agents shows',
}

/** The settings of the runners that open pages. */
const RUNNER_SETTINGS = [
  'playwright.config.ts',
  'playwright.walk.config.ts',
  'tests/verify/verify.config.ts',
]

test('no workflow, script, skill or browser test names a host of Vercel, but the few that only write the name, so that no check can send a billed request to the deployed site', () => {
  // Arrange
  const files = projectFiles().filter((file) => RUNS_A_CHECK.test(file))

  // Act
  const naming = files.filter((file) =>
    VERCEL_HOST.test(readFileSync(file, 'utf8')),
  )

  // Assert
  expect(naming).toEqual(Object.keys(NAMES_THE_HOST_ONLY).toSorted())
})

test('every runner that opens pages serves them from this machine and takes no address from outside, so that no variable can point it at the deployed site', () => {
  // Arrange
  const settings = RUNNER_SETTINGS.map((file) => ({
    file,
    text: readFileSync(file, 'utf8'),
  }))

  // Act
  const notOfThisMachine = settings
    .filter(({ text }) => !text.includes('http://127.0.0.1:'))
    .map(({ file }) => file)
  const takingAnAddress = settings
    .filter(({ text }) => /process\.env\.\w*(?:URL|HOST|ORIGIN)\b/u.test(text))
    .map(({ file }) => file)

  // Assert
  expect(notOfThisMachine).toEqual([])
  expect(takingAnAddress).toEqual([])
})
