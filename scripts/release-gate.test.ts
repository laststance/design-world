import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { runGitHubCli } from './github-cli.ts'
import {
  fixesOf,
  gateReport,
  mergedPullRequestNumbers,
  openIssues,
  pendingPullRequests,
  releaseProblems,
  REQUIRED_WORKFLOWS,
  requiredWorkflowProblems,
  unmergedFixProblems,
  versionAsked,
  workflowRunsOf,
} from './release-gate.ts'

test('asks GitHub for the merged pull requests that carry the visual pending label, and lists them by number', () => {
  // Arrange
  const calls: string[][] = []
  const gh = (args: readonly string[]): string => {
    calls.push([...args])
    return JSON.stringify([
      { number: 75, title: 'Second', url: 'https://github.com/o/r/pull/75' },
      { number: 73, title: 'First', url: 'https://github.com/o/r/pull/73' },
    ])
  }

  // Act
  const pending = pendingPullRequests(gh)

  // Assert
  expect(pending.map((pull) => pull.number)).toEqual([73, 75])
  expect(calls).toEqual([
    [
      'pr',
      'list',
      '--state',
      'merged',
      '--label',
      'qa: visual pending',
      '--json',
      'number,title,url',
      '--limit',
      '1000',
    ],
  ])
})

test('names each merged pull request that still carries the label, each problem of the version file, each fix that is no merged pull request, each workflow that is not green and each open issue, as what stops the tag', () => {
  // Arrange
  const findings = {
    pending: [
      {
        number: 73,
        title: 'Add the card grid',
        url: 'https://github.com/o/r/pull/73',
      },
    ],
    recordProblems: [
      'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
    ],
    fixProblems: [
      'reviews/v1.json: v1-dr-2 is fixed by #7, which is no merged pull request of the repository.',
    ],
    workflows: [
      'The workflow E2E is red on main (failure): https://github.com/o/r/actions/runs/1',
    ],
    issues: [
      {
        number: 466,
        title: 'A slow test',
        url: 'https://github.com/o/r/issues/466',
      },
    ],
  }

  // Act
  const problems = releaseProblems(findings)

  // Assert
  expect(problems).toEqual([
    '#73 "Add the card grid" is merged and still carries "qa: visual pending": record its visual review (https://github.com/o/r/pull/73).',
    'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
    'reviews/v1.json: v1-dr-2 is fixed by #7, which is no merged pull request of the repository.',
    'The workflow E2E is red on main (failure): https://github.com/o/r/actions/runs/1',
    'Issue #466 "A slow test" is open: a version ships only when no issue is open (https://github.com/o/r/issues/466).',
  ])
})

test('lets a version be tagged when nothing is pending, the version file and its fixes are sound, every workflow is green and no issue is open', () => {
  // Arrange
  const findings = {
    pending: [],
    recordProblems: [],
    fixProblems: [],
    workflows: [],
    issues: [],
  }

  // Act
  const problems = releaseProblems(findings)

  // Assert
  expect(problems).toEqual([])
})

/**
 * Makes one run of a workflow on main, as GitHub lists it.
 *
 * @param conclusion - How the run ended; empty while it runs.
 * @param createdAt - When it was made.
 * @param displayTitle - The run's name; the workflow's own unless given.
 * @returns The run.
 */
function runOf(conclusion: string, createdAt: string, displayTitle = 'Run') {
  return {
    displayTitle,
    status: conclusion === '' ? 'in_progress' : 'completed',
    conclusion,
    createdAt,
    url: `https://github.com/o/r/actions/runs/${createdAt}`,
  }
}

/**
 * Makes a fake GitHub command line that answers `gh run list --workflow <file>` with the runs given for that file, or
 * for `<file> <event>` when the call names a trigger with `--event`, and notes each call.
 *
 * @param runsByFile - The runs of each workflow file, or of a file and a trigger, in any order.
 * @param calls - Where each call's arguments are noted.
 * @returns The fake.
 */
function ghWithRuns(
  runsByFile: Readonly<Record<string, readonly ReturnType<typeof runOf>[]>>,
  calls: string[][] = [],
) {
  return (args: readonly string[]): string => {
    calls.push([...args])
    const file = args[args.indexOf('--workflow') + 1] ?? ''
    const event = args.includes('--event')
      ? ` ${args[args.indexOf('--event') + 1] ?? ''}`
      : ''
    return JSON.stringify(runsByFile[`${file}${event}`] ?? [])
  }
}

test('finds a workflow green when its newest run that says something is a success, whatever older runs and called-off or skipped runs after it say', () => {
  // Arrange
  const gh = ghWithRuns({
    'e2e.yml': [
      runOf('cancelled', '2026-12-05T12:00:00Z'),
      runOf('success', '2026-12-05T11:00:00Z'),
      runOf('failure', '2026-12-05T10:00:00Z'),
    ],
    'live.yml': [
      runOf('skipped', '2026-12-05T11:30:00Z'),
      runOf('success', '2026-12-05T11:00:00Z'),
    ],
  })
  const required = [
    { file: 'e2e.yml', name: 'E2E' },
    { file: 'live.yml', name: 'Live' },
  ]

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-06T00:00:00Z'),
    required,
  )

  // Assert
  expect(problems).toEqual([])
})

test('names a required workflow with no run on main, one whose runs were all cancelled or skipped, one whose newest run is red, one still running, and a weekly one whose green run is over 7 days old', () => {
  // Arrange
  const gh = ghWithRuns({
    'walk.yml': [
      runOf('failure', '2026-12-05T11:00:00Z'),
      runOf('success', '2026-12-05T10:00:00Z'),
    ],
    'e2e.yml': [
      runOf('', '2026-12-05T11:00:00Z'),
      runOf('success', '2026-12-05T10:00:00Z'),
    ],
    'lint.yml': [
      runOf('cancelled', '2026-12-05T11:00:00Z'),
      runOf('skipped', '2026-12-05T10:00:00Z'),
    ],
    'source-links.yml': [runOf('success', '2026-11-28T23:00:00Z')],
  })
  const required = [
    { file: 'build.yml', name: 'Build' },
    { file: 'e2e.yml', name: 'E2E' },
    { file: 'lint.yml', name: 'Lint' },
    { file: 'source-links.yml', name: 'Source links', maxAgeDays: 7 },
    { file: 'walk.yml', name: 'Walk' },
  ]

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-06T00:00:00Z'),
    required,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow Build (build.yml) has no run on main.',
    'The workflow E2E is still running on main: https://github.com/o/r/actions/runs/2026-12-05T11:00:00Z',
    'The workflow Lint (lint.yml) has no run on main that says anything: its newest 2 were cancelled or skipped.',
    'The workflow Source links last ran on main on 2026-11-28, over 7 days ago: run it again (gh workflow run source-links.yml): https://github.com/o/r/actions/runs/2026-11-28T23:00:00Z',
    'The workflow Walk is red on main (failure): https://github.com/o/r/actions/runs/2026-12-05T11:00:00Z',
  ])
})

test('lets the weekly workflow pass while its green run is 7 days old at most', () => {
  // Arrange
  const gh = ghWithRuns({
    'source-links.yml': [runOf('success', '2026-11-29T01:00:00Z')],
  })
  const required = [
    { file: 'source-links.yml', name: 'Source links', maxAgeDays: 7 },
  ]

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-06T00:00:00Z'),
    required,
  )

  // Assert
  expect(problems).toEqual([])
})

test("asks GitHub for the runs of each workflow on main by its file, and lists them newest first: the runs of main itself, never a merge group's, which stands on its group's branch (#625)", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithRuns(
    {
      'lint.yml': [
        runOf('success', '2026-12-05T09:00:00Z'),
        runOf('failure', '2026-12-05T10:00:00Z'),
      ],
    },
    calls,
  )

  // Act
  const runs = workflowRunsOf(gh, { file: 'lint.yml', name: 'Lint' })

  // Assert
  expect(runs.map((run) => run.conclusion)).toEqual(['failure', 'success'])
  expect(calls).toEqual([
    [
      'run',
      'list',
      '--workflow',
      'lint.yml',
      '--branch',
      'main',
      '--limit',
      '100',
      '--json',
      'displayTitle,status,conclusion,createdAt,url',
    ],
  ])
})

test('reads a red daily run of all five projects that a newer green run of one project would hide, and reads only the runs a row names by their run name', () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithRuns(
    {
      'e2e.yml': [
        runOf('success', '2026-12-05T12:00:00Z'),
        runOf('failure', '2026-12-05T03:00:00Z'),
      ],
      'e2e.yml schedule': [runOf('failure', '2026-12-05T03:00:00Z')],
      'live.yml': [
        runOf('success', '2026-12-05T12:00:00Z', 'Live preview'),
        runOf('failure', '2026-12-05T11:00:00Z', 'Live production'),
      ],
    },
    calls,
  )
  const required = [
    { file: 'e2e.yml', name: 'E2E' },
    {
      file: 'e2e.yml',
      name: 'E2E, the daily run of all five projects',
      event: 'schedule',
    },
    {
      file: 'live.yml',
      name: 'Live, for production',
      title: 'Live production',
    },
  ]

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-06T00:00:00Z'),
    required,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the daily run of all five projects is red on main (failure): https://github.com/o/r/actions/runs/2026-12-05T03:00:00Z',
    'The workflow Live, for production is red on main (failure): https://github.com/o/r/actions/runs/2026-12-05T11:00:00Z',
  ])
  expect(calls.map((call) => call.slice(2, 7))).toEqual([
    ['--workflow', 'e2e.yml', '--branch', 'main', '--limit'],
    ['--workflow', 'e2e.yml', '--branch', 'main', '--event'],
    ['--workflow', 'live.yml', '--branch', 'main', '--limit'],
  ])
})

test('requires every workflow of .github/workflows, each under the name its file gives, the daily whole runs of E2E and Production QA on their own, Live for production alone, and the weekly link check 7 days old at most, so that no workflow falls out of the gate', () => {
  // Arrange
  const files = readdirSync('.github/workflows').filter((file) =>
    /\.ya?ml$/u.test(file),
  )

  // Act
  const nameOf = new Map(
    files.map((file) => {
      const workflow: { name: string } = parse(
        readFileSync(`.github/workflows/${file}`, 'utf8'),
      )
      return [file, workflow.name]
    }),
  )
  const rowsNamedOtherwise = REQUIRED_WORKFLOWS.filter(
    (row) => !row.name.startsWith(nameOf.get(row.file) ?? '\u0000'),
  )

  // Assert
  expect([...new Set(REQUIRED_WORKFLOWS.map((row) => row.file))]).toEqual(
    files.toSorted(),
  )
  expect(rowsNamedOtherwise).toEqual([])
  expect(
    REQUIRED_WORKFLOWS.filter(
      (row) =>
        row.event !== undefined ||
        row.title !== undefined ||
        row.maxAgeDays !== undefined,
    ),
  ).toEqual([
    {
      file: 'e2e.yml',
      name: 'E2E, the daily run of all five projects',
      event: 'schedule',
    },
    {
      file: 'live.yml',
      name: 'Live, for production',
      title: 'Live production',
    },
    {
      file: 'production-qa.yml',
      name: 'Production QA, the daily run of the whole sitemap',
      event: 'schedule',
    },
    { file: 'source-links.yml', name: 'Source links', maxAgeDays: 7 },
  ])
})

test('asks GitHub for the open issues and lists them by number', () => {
  // Arrange
  const calls: string[][] = []
  const gh = (args: readonly string[]): string => {
    calls.push([...args])
    return JSON.stringify([
      {
        number: 467,
        title: 'Second',
        url: 'https://github.com/o/r/issues/467',
      },
      { number: 466, title: 'First', url: 'https://github.com/o/r/issues/466' },
    ])
  }

  // Act
  const issues = openIssues(gh)

  // Assert
  expect(issues.map((issue) => issue.number)).toEqual([466, 467])
  expect(calls).toEqual([
    [
      'issue',
      'list',
      '--state',
      'open',
      '--json',
      'number,title,url',
      '--limit',
      '1000',
    ],
  ])
})

test('names a finding whose fixedBy is no merged pull request, and passes one fixed by a merged pull request and one declined', () => {
  // Arrange
  const calls: string[][] = []
  const gh = (args: readonly string[]): string => {
    calls.push([...args])
    return JSON.stringify([{ number: 458 }, { number: 459 }])
  }
  const finding = {
    review: 'design-review' as const,
    severity: 'medium' as const,
    page: '/atlas/components/drawer',
    width: 390 as const,
    sentence: 'The close control sits under the top bar.',
    evidence: 'The control starts at y=40 and the bar ends at y=64.',
  }
  const records = [
    {
      file: 'reviews/v1.json',
      record: {
        version: 1,
        date: '2026-12-08',
        commit: 'c6002477c6002477c6002477c6002477c6002477',
        counts: {
          'design-review': 3,
          'visual-lint': 0,
          'web-designer': 0,
          'make-interfaces-feel-better': 0,
        },
        findings: [
          { ...finding, id: 'v1-dr-1', status: 'fixed' as const, fixedBy: 458 },
          { ...finding, id: 'v1-dr-2', status: 'fixed' as const, fixedBy: 466 },
          {
            ...finding,
            id: 'v1-dr-3',
            status: 'declined' as const,
            reason: 'The bar is drawn by the page itself.',
          },
        ],
      },
    },
  ]

  // Act
  const problems = unmergedFixProblems(
    fixesOf(records),
    mergedPullRequestNumbers(gh),
  )

  // Assert
  expect(problems).toEqual([
    'reviews/v1.json: v1-dr-2 is fixed by #466, which is no merged pull request of the repository.',
  ])
  expect(calls).toEqual([
    ['pr', 'list', '--state', 'merged', '--json', 'number', '--limit', '10000'],
  ])
})

test('ends what the gate prints with the line that it cannot see pnpm verify, when the gate passes and when it fails', () => {
  // Arrange
  const problems = ['The workflow Walk (walk.yml) has no run on main.']

  // Act
  const passing = gateReport([])
  const failing = gateReport(problems)

  // Assert
  expect(passing).toBe(
    [
      'No merged pull request waits for its visual review, every fix is a merged pull request, every workflow of main is green and no issue is open.',
      'The gate cannot see pnpm verify (PRODUCT_GOAL.md, Proof): run it on the commit to be tagged and see it exit 0.',
    ].join('\n'),
  )
  expect(failing).toBe(
    [
      'The workflow Walk (walk.yml) has no run on main.',
      'The gate cannot see pnpm verify (PRODUCT_GOAL.md, Proof): run it on the commit to be tagged and see it exit 0.',
    ].join('\n'),
  )
})

test('reads the version the gate is asked about, with or without its v, and none when none is asked about', () => {
  // Arrange
  const asked = [['3'], ['v12'], []]

  // Act
  const versions = asked.map(versionAsked)

  // Assert
  expect(versions).toEqual([3, 12, undefined])
})

test('refuses a version that is no whole number from 1, and refuses two versions', () => {
  // Arrange
  const wrong = [['0'], ['one'], ['1.5'], ['1', '2']]

  // Act
  const refusals = wrong.map((args) => {
    try {
      return versionAsked(args)
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(refusals).toEqual([
    '"0" is no version: give one whole number, such as 3.',
    '"one" is no version: give one whole number, such as 3.',
    '"1.5" is no version: give one whole number, such as 3.',
    '"1 2" is no version: give one whole number, such as 3.',
  ])
})

test('gives what a tool printed, and names the tool and what it said on its standard error when it fails', () => {
  // Arrange
  const succeeds = ['-e', 'process.stdout.write("answer")']
  const fails = ['-e', 'process.stderr.write("refused"); process.exit(3)']

  // Act
  const printed = runGitHubCli(succeeds, process.execPath)
  const failing = (): string => runGitHubCli(fails, process.execPath)
  const missing = (): string => runGitHubCli([], 'a-tool-nobody-installed')

  // Assert
  expect(printed).toBe('answer')
  expect(failing).toThrow('-e failed: refused')
  expect(missing).toThrow('a-tool-nobody-installed could not start')
})
