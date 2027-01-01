import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { projectFiles } from '../code/git-files.ts'

/**
 * Why this file exists. The checks of this project sent 16.86 million requests to its deployed site in December 2026,
 * and the bill from Vercel was five times the usual one. The owner had every check that asked the site removed
 * (2026-12-31): a review, a script, a workflow and a test read a local build. This file fails when one of them names
 * a host of Vercel again, or when a runner's settings take an address from outside. A script that opens pages takes a
 * port ({@link thisMachineAddress} of lib/this-machine.ts), or refuses any other host ({@link originProblem} of Page QA).
 */

/** A host that Vercel serves a deployment at: the production site's, or a preview's. */
const VERCEL_HOST = /[\w-]+\.vercel\.app/u

/** The files that run a check: the workflows, the scripts, the tests a browser runs, the skills and the runners' settings. The
 * guard tests read the project's files and open no page. */
const RUNS_A_CHECK =
  /^(?:\.github\/|\.claude\/skills\/|scripts\/|tests\/(?!guards\/)|package\.json$|playwright[^/]*\.config\.ts$)/u

/** The files that may name the host, each with its reason. None of them asks it for anything. */
const NAMES_THE_HOST_ONLY: Readonly<Record<string, string>> = {
  'scripts/sources/build-inventory.py':
    'the address of the entries, written into lib/inventory.json as the name of a source',
  'scripts/qa/page-qa.ts': 'the host whose requests Page QA aborts',
  'scripts/qa/page-qa.test.ts': 'the proof that Page QA refuses the host',
  'tests/site/agents.spec.ts': 'the commands that the page For agents shows',
  'tests/site/code-lines.spec.ts':
    'the commands that the page For agents shows',
}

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

test('every settings file of Playwright serves its pages from this machine and reads no address from outside, so that no variable can point a runner at the deployed site', () => {
  // Arrange
  const settings = projectFiles()
    .filter((file) => file.endsWith('.config.ts'))
    .map((file) => ({ file, text: readFileSync(file, 'utf8') }))
    .filter(({ text }) => text.includes("from '@playwright/test'"))

  // Act
  const notOfThisMachine = settings
    .filter(
      ({ text }) => !/thisMachineAddress\(|http:\/\/127\.0\.0\.1:/u.test(text),
    )
    .map(({ file }) => file)
  const takingAnAddress = settings
    .filter(({ text }) => /process\.env\.\w*(?:URL|HOST|ORIGIN)\b/u.test(text))
    .map(({ file }) => file)

  // Assert
  expect(settings.map(({ file }) => file)).toEqual([
    'playwright.config.ts',
    'playwright.walk.config.ts',
    'tests/verify/verify.config.ts',
  ])
  expect(notOfThisMachine).toEqual([])
  expect(takingAnAddress).toEqual([])
})
