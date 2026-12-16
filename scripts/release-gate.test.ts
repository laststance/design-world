import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { askedOnce, runGitHubCli } from './github-cli.ts'
import {
  fixesOf,
  gateAsked,
  gateReport,
  mergedPullRequestNumbers,
  openIssues,
  recordsAsked,
  releaseProblems,
  REQUIRED_WORKFLOWS,
  requiredWorkflowProblems,
  roundPageProblems,
  unmergedFixProblems,
  versionAsked,
  versionRoundPages,
  versionRoundProblems,
  workflowRunsOf,
} from './release-gate.ts'

test('names each problem of the version file and of its round, each fix that is no merged pull request, each workflow that is not green and each open issue, as what stops the tag', () => {
  // Arrange
  const findings = {
    recordProblems: [
      'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
    ],
    roundProblems: [
      'The round of reviews/v1.json stands on aaaaaaa and main\'s head is bbbbbbb, which does not follow it (GitHub says "diverged").',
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
    'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
    'The round of reviews/v1.json stands on aaaaaaa and main\'s head is bbbbbbb, which does not follow it (GitHub says "diverged").',
    'reviews/v1.json: v1-dr-2 is fixed by #7, which is no merged pull request of the repository.',
    'The workflow E2E is red on main (failure): https://github.com/o/r/actions/runs/1',
    'Issue #466 "A slow test" is open: a version ships only when no issue is open (https://github.com/o/r/issues/466).',
  ])
})

test('lets a version be tagged when the version file, its round and its fixes are sound, every workflow is green and no issue is open', () => {
  // Arrange
  const findings = {
    recordProblems: [],
    roundProblems: [],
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
 * Makes one run of a workflow on main, as GitHub lists it, started by the schedule. Its id is read only for a run by
 * hand of E2E's whole run, which {@link e2eRunOf} makes.
 *
 * @param conclusion - How the run ended; empty while it runs.
 * @param createdAt - When it was made.
 * @returns The run.
 */
function runOf(conclusion: string, createdAt: string) {
  return {
    status: conclusion === '' ? 'in_progress' : 'completed',
    conclusion,
    createdAt,
    url: `https://github.com/o/r/actions/runs/${createdAt}`,
    headSha: 'c'.repeat(40),
    event: 'schedule',
    databaseId: 1,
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

test('asks GitHub for the runs of a workflow on the branch main by its file, and lists them newest first', () => {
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
  const runs = workflowRunsOf(
    gh,
    { file: 'lint.yml', name: 'Lint' },
    { branch: 'main' },
  )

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
      'status,conclusion,createdAt,url,headSha,event,databaseId',
    ],
  ])
})

test('reads a red daily run of all five projects that a newer green run of one project would hide, asking for the runs of its trigger alone', () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithRuns(
    {
      'e2e.yml': [
        runOf('success', '2026-12-05T12:00:00Z'),
        runOf('failure', '2026-12-05T03:00:00Z'),
      ],
      'e2e.yml schedule': [runOf('failure', '2026-12-05T03:00:00Z')],
    },
    calls,
  )
  const required = [
    { file: 'e2e.yml', name: 'E2E' },
    {
      file: 'e2e.yml',
      name: 'E2E, the daily run of all five projects',
      events: ['schedule'],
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
  ])
  expect(calls.map((call) => call.slice(2, 8))).toEqual([
    ['--workflow', 'e2e.yml', '--branch', 'main', '--limit', '100'],
    ['--workflow', 'e2e.yml', '--branch', 'main', '--event', 'schedule'],
  ])
})

/**
 * Makes one run of E2E on main, as GitHub lists it: its id, what started it and how it ended.
 *
 * @param databaseId - The run's id, which ends its address.
 * @param event - What started it: the schedule, or `workflow_dispatch` for a run by hand.
 * @param conclusion - How the run ended; empty while it runs.
 * @param createdAt - When it was made.
 * @returns The run.
 */
function e2eRunOf(
  databaseId: number,
  event: 'schedule' | 'workflow_dispatch',
  conclusion: string,
  createdAt: string,
) {
  return {
    status: conclusion === '' ? 'in_progress' : 'completed',
    conclusion,
    createdAt,
    url: `https://github.com/o/r/actions/runs/${databaseId}`,
    headSha: 'c'.repeat(40),
    event,
    databaseId,
  }
}

/**
 * Makes a fake GitHub command line for E2E on main. It answers `gh run list` with the runs of the schedule or the runs
 * by hand, by the trigger that the call names with `--event`, and `gh run view <id>` with the names of that run's jobs
 * (none for a run not given), and notes each call.
 *
 * @param runs - The runs of the schedule and the runs by hand, each list newest first.
 * @param jobsOfRun - The names of each run's jobs, by the run's id.
 * @param calls - Where each call's arguments are noted.
 * @returns The fake.
 */
function ghWithE2eRuns(
  runs: {
    readonly schedule: readonly ReturnType<typeof e2eRunOf>[]
    readonly byHand: readonly ReturnType<typeof e2eRunOf>[]
  },
  jobsOfRun: Readonly<Record<number, readonly string[]>>,
  calls: string[][] = [],
) {
  return (args: readonly string[]): string => {
    calls.push([...args])
    // A run's jobs are asked by its id, which follows `run view`
    if (args[1] === 'view') {
      return JSON.stringify(jobsOfRun[Number(args[2])] ?? [])
    }
    // The runs of the trigger that the call names
    return JSON.stringify(
      args[args.indexOf('--event') + 1] === 'workflow_dispatch'
        ? runs.byHand
        : runs.schedule,
    )
  }
}

test("passes E2E's whole run when a run by hand that is newer than a red daily run is green, once its jobs say that each of the five projects ran", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49662016738, 'schedule', 'failure', '2026-12-15T22:20:00Z'),
      ],
      byHand: [
        e2eRunOf(
          49723437078,
          'workflow_dispatch',
          'success',
          '2026-12-16T05:05:08Z',
        ),
      ],
    },
    {
      49723437078: [
        'E2E build',
        'Watch the merge group',
        'ipad 13/28',
        'iphone 9/32',
        'chromium 1/40',
        'firefox 2/36',
        'webkit 2/40',
        'Report',
      ],
    },
    calls,
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T06:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([])
  expect(calls.filter((call) => call[1] === 'view')).toEqual([
    ['run', 'view', '49723437078', '--json', 'jobs', '--jq', '[.jobs[].name]'],
  ])
})

test("fails E2E's whole run on a red run by hand of all five projects that is newer than a green daily run, naming the run by hand and reading none of its jobs", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49662016738, 'schedule', 'success', '2026-12-15T22:20:00Z'),
      ],
      byHand: [
        e2eRunOf(
          49723437078,
          'workflow_dispatch',
          'failure',
          '2026-12-16T05:05:08Z',
        ),
      ],
    },
    {
      49723437078: [
        'E2E build',
        'Watch the merge group',
        'ipad 13/28',
        'iphone 9/32',
        'chromium 1/40',
        'firefox 2/36',
        'webkit 2/40',
        'Report',
      ],
    },
    calls,
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T06:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the whole run of all five projects is red on main (failure): https://github.com/o/r/actions/runs/49723437078',
  ])
  expect(calls.filter((call) => call[1] === 'view')).toEqual([])
})

test("fails E2E's whole run on a red run by hand of two projects that is newer than a green daily run, since a project red in part of a run is red in the whole, naming it and reading none of its jobs", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49662016738, 'schedule', 'success', '2026-12-15T22:20:00Z'),
      ],
      byHand: [
        e2eRunOf(
          49731000002,
          'workflow_dispatch',
          'failure',
          '2026-12-16T07:00:00Z',
        ),
      ],
    },
    {
      49731000002: [
        'E2E build',
        'Watch the merge group',
        'iphone 9/32',
        'ipad 13/28',
        '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
        '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
        '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
        'Report',
      ],
    },
    calls,
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T08:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the whole run of all five projects is red on main (failure): https://github.com/o/r/actions/runs/49731000002',
  ])
  expect(calls.filter((call) => call[1] === 'view')).toEqual([])
})

test("passes over a green run by hand of two projects, which says nothing of the whole, so that the red daily run before it still fails E2E's whole run", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49662016738, 'schedule', 'failure', '2026-12-15T22:20:00Z'),
      ],
      byHand: [
        e2eRunOf(
          49731000001,
          'workflow_dispatch',
          'success',
          '2026-12-16T07:00:00Z',
        ),
      ],
    },
    {
      49731000001: [
        'E2E build',
        'Watch the merge group',
        'iphone 9/32',
        'ipad 13/28',
        '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
        '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
        '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
        'Report',
      ],
    },
    calls,
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T08:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the whole run of all five projects is red on main (failure): https://github.com/o/r/actions/runs/49662016738',
  ])
  expect(calls.filter((call) => call[1] === 'view')).toEqual([
    ['run', 'view', '49731000001', '--json', 'jobs', '--jq', '[.jobs[].name]'],
  ])
})

test("reads E2E's whole run from the daily runs alone as before when there is no run by hand, passing over a cancelled one and counting a green one without asking GitHub for its jobs", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49701000000, 'schedule', 'cancelled', '2026-12-16T22:20:00Z'),
        e2eRunOf(49662016738, 'schedule', 'success', '2026-12-15T22:20:00Z'),
      ],
      byHand: [],
    },
    {},
    calls,
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-17T00:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([])
  expect(calls.map((call) => call.slice(1, 8).join(' '))).toEqual([
    'list --workflow e2e.yml --branch main --event schedule',
    'list --workflow e2e.yml --branch main --event workflow_dispatch',
  ])
})

test("reads E2E's whole run from a red daily run alone as before when there is no run by hand, naming it", () => {
  // Arrange
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49662016738, 'schedule', 'failure', '2026-12-15T22:20:00Z'),
      ],
      byHand: [],
    },
    {},
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T00:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the whole run of all five projects is red on main (failure): https://github.com/o/r/actions/runs/49662016738',
  ])
})

test("holds E2E's whole run as still running while a run by hand is going, whatever projects it runs, and asks nothing of its jobs before it ends", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49662016738, 'schedule', 'success', '2026-12-15T22:20:00Z'),
      ],
      byHand: [
        e2eRunOf(49750000000, 'workflow_dispatch', '', '2026-12-16T06:30:00Z'),
      ],
    },
    {},
    calls,
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T06:40:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the whole run of all five projects is still running on main: https://github.com/o/r/actions/runs/49750000000',
  ])
  expect(calls.filter((call) => call[1] === 'view')).toEqual([])
})

test('asks GitHub for the jobs of the green runs by hand newest first, and stops at the first one whose jobs say that all five projects ran', () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49662016738, 'schedule', 'failure', '2026-12-15T22:20:00Z'),
      ],
      byHand: [
        e2eRunOf(
          49740000003,
          'workflow_dispatch',
          'success',
          '2026-12-16T07:00:00Z',
        ),
        e2eRunOf(
          49740000002,
          'workflow_dispatch',
          'success',
          '2026-12-16T06:00:00Z',
        ),
        e2eRunOf(
          49740000001,
          'workflow_dispatch',
          'success',
          '2026-12-16T05:00:00Z',
        ),
      ],
    },
    {
      49740000003: ['E2E build', 'iphone 9/32', 'Report'],
      49740000002: [
        'E2E build',
        'Watch the merge group',
        'ipad 13/28',
        'iphone 9/32',
        'chromium 1/40',
        'firefox 2/36',
        'webkit 2/40',
        'Report',
      ],
      49740000001: [
        'E2E build',
        'Watch the merge group',
        'ipad 13/28',
        'iphone 9/32',
        'chromium 1/40',
        'firefox 2/36',
        'webkit 2/40',
        'Report',
      ],
    },
    calls,
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T08:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([])
  expect(
    calls.filter((call) => call[1] === 'view').map((call) => call[2]),
  ).toEqual(['49740000003', '49740000002'])
})

test('reads the later of a daily run and a run by hand made in the same second, by their ids, so that a red run by hand of all five projects is not hidden behind a green daily run of that second', () => {
  // Arrange
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49800000001, 'schedule', 'success', '2026-12-16T15:00:00Z'),
      ],
      byHand: [
        e2eRunOf(
          49800000002,
          'workflow_dispatch',
          'failure',
          '2026-12-16T15:00:00Z',
        ),
      ],
    },
    {},
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T16:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the whole run of all five projects is red on main (failure): https://github.com/o/r/actions/runs/49800000002',
  ])
})

test('asks GitHub for the jobs of no run by hand that is older than a daily run that says something, however whole and green it is', () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49730000000, 'schedule', 'failure', '2026-12-16T06:00:00Z'),
      ],
      byHand: [
        e2eRunOf(
          49740000003,
          'workflow_dispatch',
          'success',
          '2026-12-16T07:00:00Z',
        ),
        e2eRunOf(
          49723437078,
          'workflow_dispatch',
          'success',
          '2026-12-16T05:05:08Z',
        ),
      ],
    },
    {
      49740000003: ['E2E build', 'iphone 9/32', 'Report'],
      49723437078: [
        'E2E build',
        'Watch the merge group',
        'ipad 13/28',
        'iphone 9/32',
        'chromium 1/40',
        'firefox 2/36',
        'webkit 2/40',
        'Report',
      ],
    },
    calls,
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T08:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the whole run of all five projects is red on main (failure): https://github.com/o/r/actions/runs/49730000000',
  ])
  expect(
    calls.filter((call) => call[1] === 'view').map((call) => call[2]),
  ).toEqual(['49740000003'])
})

test("names E2E's whole run as having no run that says anything when its daily run was called off and its green runs by hand each ran some of the projects", () => {
  // Arrange
  const gh = ghWithE2eRuns(
    {
      schedule: [
        e2eRunOf(49662016738, 'schedule', 'cancelled', '2026-12-15T22:20:00Z'),
      ],
      byHand: [
        e2eRunOf(
          49760000002,
          'workflow_dispatch',
          'success',
          '2026-12-16T08:00:00Z',
        ),
        e2eRunOf(
          49667405385,
          'workflow_dispatch',
          'success',
          '2026-12-15T22:50:11Z',
        ),
      ],
    },
    {
      49760000002: ['E2E build', 'iphone 9/32', 'Report'],
      49667405385: [
        'E2E build',
        'Watch the merge group',
        'chromium 1/40',
        'webkit 1/40',
        'firefox 1/36',
        '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
        '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
        'Report',
      ],
    },
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-16T09:00:00Z'),
    row,
  )

  // Assert
  expect(problems).toEqual([
    'The workflow E2E, the whole run of all five projects (e2e.yml) has no run on main that says anything: its newest 3 were cancelled or skipped, or green runs by hand of some of its projects.',
  ])
})

test("waits in E2E's whole run for each project of e2e.yml's matrices, and reads a project from a job's name, which e2e.yml writes with the project first", () => {
  // Arrange
  const e2eWorkflow: {
    readonly jobs: Readonly<
      Record<
        string,
        {
          readonly name?: string
          readonly strategy?: {
            readonly matrix?: {
              readonly include?: readonly { readonly project: string }[]
            }
          }
        }
      >
    >
  } = parse(readFileSync('.github/workflows/e2e.yml', 'utf8'))

  // Act
  const matrixJobs = Object.values(e2eWorkflow.jobs).filter(
    (job) => job.strategy?.matrix?.include !== undefined,
  )
  const projectsOfTheMatrices = [
    ...new Set(
      matrixJobs.flatMap(
        (job) =>
          job.strategy?.matrix?.include?.map(({ project }) => project) ?? [],
      ),
    ),
  ]
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Assert
  expect(projectsOfTheMatrices).toEqual([
    'chromium',
    'firefox',
    'webkit',
    'iphone',
    'ipad',
  ])
  expect(row.map((workflow) => workflow.projects)).toEqual([
    ['chromium', 'firefox', 'webkit', 'iphone', 'ipad'],
  ])
  expect(matrixJobs.map((job) => job.name)).toEqual([
    '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
    '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
    '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
    '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
    '${{ matrix.project }} ${{ matrix.shard }}/${{ matrix.total }}',
  ])
})

test("holds Page QA's newest run, on its weekly schedule or started by hand, to green and to 7 days, asking GitHub once for its runs on main and never for a green run by hand's jobs", () => {
  // Arrange
  const calls: string[][] = []
  const renewedCalls: string[][] = []
  const row = REQUIRED_WORKFLOWS.filter((workflow) =>
    workflow.file.startsWith('page-qa'),
  )
  const stale = ghWithRuns(
    { 'page-qa.yml': [runOf('success', '2026-11-28T22:47:00Z')] },
    calls,
  )
  const renewed = ghWithRuns(
    {
      'page-qa.yml': [
        {
          ...runOf('success', '2026-12-05T08:00:00Z'),
          event: 'workflow_dispatch',
        },
        runOf('success', '2026-11-28T22:47:00Z'),
      ],
    },
    renewedCalls,
  )
  const red = ghWithRuns({
    'page-qa.yml': [
      runOf('failure', '2026-12-05T08:00:00Z'),
      runOf('success', '2026-11-29T22:47:00Z'),
    ],
  })
  const now = new Date('2026-12-06T00:00:00Z')

  // Act
  const ofStale = requiredWorkflowProblems(stale, now, row)
  const ofRenewed = requiredWorkflowProblems(renewed, now, row)
  const ofRed = requiredWorkflowProblems(red, now, row)

  // Assert
  expect(row).toEqual([{ file: 'page-qa.yml', name: 'Page QA', maxAgeDays: 7 }])
  expect(ofStale).toEqual([
    'The workflow Page QA last ran on main on 2026-11-28, over 7 days ago: run it again (gh workflow run page-qa.yml): https://github.com/o/r/actions/runs/2026-11-28T22:47:00Z',
  ])
  expect(ofRenewed).toEqual([])
  expect(ofRed).toEqual([
    'The workflow Page QA is red on main (failure): https://github.com/o/r/actions/runs/2026-12-05T08:00:00Z',
  ])
  expect(calls.map((call) => call.slice(3, 8).join(' '))).toEqual([
    'page-qa.yml --branch main --limit 100',
  ])
  expect(renewedCalls.map((call) => call.slice(0, 2).join(' '))).toEqual([
    'run list',
  ])
})

/**
 * Makes a fake GitHub command line whose `main` stands at the commit given. It answers `gh api` with that commit's SHA,
 * and `gh run list --workflow <file>` with the runs given for `<file> <sha>` when the call names a commit with
 * `--commit`, or for `<file> main` when it names the branch with `--branch`, whatever trigger it names, and notes each
 * call.
 *
 * @param head - The whole SHA of the commit at `main`'s head.
 * @param runsByFileAndPlace - The runs of each workflow file at a commit or on the branch `main`, in any order.
 * @param calls - Where each call's arguments are noted.
 * @returns The fake.
 */
function ghWithHead(
  head: string,
  runsByFileAndPlace: Readonly<
    Record<string, readonly ReturnType<typeof runOf>[]>
  >,
  calls: string[][] = [],
) {
  return (args: readonly string[]): string => {
    calls.push([...args])
    // The gate asks for main's head through the API, which prints the SHA on a line
    if (args[0] === 'api') {
      return `${head}\n`
    }
    const file = args[args.indexOf('--workflow') + 1] ?? ''
    const place = args.includes('--commit')
      ? args[args.indexOf('--commit') + 1]
      : args[args.indexOf('--branch') + 1]
    return JSON.stringify(runsByFileAndPlace[`${file} ${place ?? ''}`] ?? [])
  }
}

test("fails a workflow that the merge queue tests when main's head has no run of it, naming the workflow and the head, whatever green runs of older commits the branch main holds", () => {
  // Arrange
  const gh = ghWithHead('84ebc6d57eb24962b7461ecd55357621625b68ea', {
    'walk.yml main': [runOf('success', '2026-12-05T10:00:00Z')],
  })
  const required = [
    { file: 'walk.yml', name: 'Walk', testedByTheQueue: true },
  ] as const

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-06T00:00:00Z'),
    required,
  )

  // Assert
  expect(problems).toEqual([
    "The workflow Walk (walk.yml) has no run for main's head 84ebc6d: the merge queue tests every commit before main holds it, so a head with no run came in another way.",
  ])
})

test("fails a workflow that the merge queue tests when its merge group's run of main's head failed, though a later run of the head was cancelled", () => {
  // Arrange
  const gh = ghWithHead('84ebc6d57eb24962b7461ecd55357621625b68ea', {
    'walk.yml 84ebc6d57eb24962b7461ecd55357621625b68ea': [
      runOf('cancelled', '2026-12-05T12:00:00Z'),
      runOf('failure', '2026-12-05T11:00:00Z'),
    ],
  })
  const required = [
    { file: 'walk.yml', name: 'Walk', testedByTheQueue: true },
  ] as const

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-06T00:00:00Z'),
    required,
  )

  // Assert
  expect(problems).toEqual([
    "The workflow Walk is red for main's head 84ebc6d (failure): https://github.com/o/r/actions/runs/2026-12-05T11:00:00Z",
  ])
})

test("fails a workflow that the merge queue tests while its run of main's head is still going", () => {
  // Arrange
  const gh = ghWithHead('84ebc6d57eb24962b7461ecd55357621625b68ea', {
    'e2e.yml 84ebc6d57eb24962b7461ecd55357621625b68ea': [
      runOf('', '2026-12-05T11:00:00Z'),
    ],
  })
  const required = [
    { file: 'e2e.yml', name: 'E2E', testedByTheQueue: true },
  ] as const

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-06T00:00:00Z'),
    required,
  )

  // Assert
  expect(problems).toEqual([
    "The workflow E2E is still running for main's head 84ebc6d: https://github.com/o/r/actions/runs/2026-12-05T11:00:00Z",
  ])
})

test("passes the workflows that the merge queue tests when main's head has a green run of each, whatever the branch main holds, asking GitHub for the head once and for that commit's runs on any branch", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithHead(
    '84ebc6d57eb24962b7461ecd55357621625b68ea',
    {
      'lint.yml 84ebc6d57eb24962b7461ecd55357621625b68ea': [
        runOf('success', '2026-12-05T11:00:00Z'),
      ],
      'walk.yml 84ebc6d57eb24962b7461ecd55357621625b68ea': [
        runOf('success', '2026-12-05T11:00:00Z'),
      ],
      'walk.yml main': [runOf('failure', '2026-12-05T12:00:00Z')],
    },
    calls,
  )
  const required = [
    { file: 'lint.yml', name: 'Lint', testedByTheQueue: true },
    { file: 'walk.yml', name: 'Walk', testedByTheQueue: true },
  ] as const

  // Act
  const problems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-06T00:00:00Z'),
    required,
  )

  // Assert
  expect(problems).toEqual([])
  expect(calls).toEqual([
    ['api', 'repos/{owner}/{repo}/commits/main', '--jq', '.sha'],
    [
      'run',
      'list',
      '--workflow',
      'lint.yml',
      '--commit',
      '84ebc6d57eb24962b7461ecd55357621625b68ea',
      '--limit',
      '100',
      '--json',
      'status,conclusion,createdAt,url,headSha,event,databaseId',
    ],
    [
      'run',
      'list',
      '--workflow',
      'walk.yml',
      '--commit',
      '84ebc6d57eb24962b7461ecd55357621625b68ea',
      '--limit',
      '100',
      '--json',
      'status,conclusion,createdAt,url,headSha,event,databaseId',
    ],
  ])
})

test("reads the runs of main's head for the eight workflows the merge queue tests, and the runs of the branch main for E2E's whole run (those of the schedule and those by hand), Live, Page QA and Source links", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghWithHead('84ebc6d57eb24962b7461ecd55357621625b68ea', {}, calls)

  // Act
  requiredWorkflowProblems(gh, new Date('2026-12-06T00:00:00Z'))

  // Assert
  expect(calls[0]).toEqual([
    'api',
    'repos/{owner}/{repo}/commits/main',
    '--jq',
    '.sha',
  ])
  expect(
    calls
      .slice(1)
      .map((call) => call.slice(3, call.indexOf('--limit')).join(' ')),
  ).toEqual([
    'build.yml --commit 84ebc6d57eb24962b7461ecd55357621625b68ea',
    'e2e.yml --commit 84ebc6d57eb24962b7461ecd55357621625b68ea',
    'e2e.yml --branch main --event schedule',
    'e2e.yml --branch main --event workflow_dispatch',
    'fallow.yml --commit 84ebc6d57eb24962b7461ecd55357621625b68ea',
    'format.yml --commit 84ebc6d57eb24962b7461ecd55357621625b68ea',
    'lint.yml --commit 84ebc6d57eb24962b7461ecd55357621625b68ea',
    'live.yml --branch main',
    'page-qa.yml --branch main',
    'source-links.yml --branch main',
    'test.yml --commit 84ebc6d57eb24962b7461ecd55357621625b68ea',
    'typecheck.yml --commit 84ebc6d57eb24962b7461ecd55357621625b68ea',
    'walk.yml --commit 84ebc6d57eb24962b7461ecd55357621625b68ea',
  ])
})

test('marks as tested by the merge queue exactly the workflows of .github/workflows that run on merge_group, so that the gate never reads one of them on the branch main, where no push runs it', () => {
  // Arrange
  const files = readdirSync('.github/workflows').filter((file) =>
    /\.ya?ml$/u.test(file),
  )

  // Act
  const onMergeGroup = files
    .filter((file) => {
      const workflow: { readonly on: Readonly<Record<string, unknown>> } =
        parse(readFileSync(`.github/workflows/${file}`, 'utf8'))
      return 'merge_group' in workflow.on
    })
    .toSorted()
  const testedByTheQueue = REQUIRED_WORKFLOWS.filter(
    (row) => row.testedByTheQueue === true,
  ).map((row) => row.file)

  // Assert
  expect(testedByTheQueue).toEqual(onMergeGroup)
  expect(onMergeGroup).toEqual([
    'build.yml',
    'e2e.yml',
    'fallow.yml',
    'format.yml',
    'lint.yml',
    'test.yml',
    'typecheck.yml',
    'walk.yml',
  ])
})

test("requires every workflow of .github/workflows, each under the name its file gives, E2E's whole run of the five projects on its own, Live for production, and the weekly runs of Page QA and Source links 7 days old at most, so that no workflow falls out of the gate", () => {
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
      (row) => row.events !== undefined || row.maxAgeDays !== undefined,
    ),
  ).toEqual([
    {
      file: 'e2e.yml',
      name: 'E2E, the whole run of all five projects',
      events: ['schedule', 'workflow_dispatch'],
      projects: ['chromium', 'firefox', 'webkit', 'iphone', 'ipad'],
    },
    { file: 'page-qa.yml', name: 'Page QA', maxAgeDays: 7 },
    { file: 'source-links.yml', name: 'Source links', maxAgeDays: 7 },
  ])
  expect(REQUIRED_WORKFLOWS).toContainEqual({ file: 'live.yml', name: 'Live' })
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
      'Every fix is a merged pull request, every workflow of main is green and no issue is open.',
      "The gate cannot see pnpm verify (PRODUCT_GOAL.md, Proof): run it whole on main's head, the commit to be tagged, once the version's record has merged, see it exit 0 and keep its log.",
    ].join('\n'),
  )
  expect(failing).toBe(
    [
      'The workflow Walk (walk.yml) has no run on main.',
      "The gate cannot see pnpm verify (PRODUCT_GOAL.md, Proof): run it whole on main's head, the commit to be tagged, once the version's record has merged, see it exit 0 and keep its log.",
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

test('asks GitHub each question once in one run of the gate, giving a question asked again its first answer, and asks again a question whose first asking failed', () => {
  // Arrange
  const asked: string[] = []
  const gh = askedOnce((args: readonly string[]): string => {
    asked.push(args.join(' '))
    // The first question about issues, the third question, fails, as a network can
    if (asked.length === 3) {
      throw new Error('gh issue failed: timeout')
    }
    return `answer ${asked.length}`
  })

  // Act
  const first = gh(['run', 'list', '--workflow', 'e2e.yml'])
  const again = gh(['run', 'list', '--workflow', 'e2e.yml'])
  const other = gh(['run', 'list', '--workflow', 'walk.yml'])
  let failure = ''
  // The failed question throws as GitHub's error did
  try {
    gh(['issue', 'list'])
  } catch (error) {
    failure = error instanceof Error ? error.message : ''
  }
  const retried = gh(['issue', 'list'])

  // Assert
  expect([first, again, other, failure, retried]).toEqual([
    'answer 1',
    'answer 1',
    'answer 2',
    'gh issue failed: timeout',
    'answer 4',
  ])
  expect(asked).toEqual([
    'run list --workflow e2e.yml',
    'run list --workflow walk.yml',
    'issue list',
    'issue list',
  ])
})

test("judges E2E's whole run on one state of GitHub in one run of the gate, so that a whole run of an older commit that turns green between the round's check and the row is not passed unseen (#1080)", () => {
  // Arrange
  const round = 'a'.repeat(40)
  const head = 'b'.repeat(40)
  const older = 'f'.repeat(40)
  let byHandAsked = 0
  const goingThenGreen = (args: readonly string[]): string => {
    const path = args[1] ?? ''
    // main's head
    if (path === 'repos/{owner}/{repo}/commits/main') {
      return head
    }
    const compared = /compare\/(?<base>[0-9a-f]+)\.\.\./u.exec(path)?.groups
      ?.base
    // A comparison answers for its earlier commit
    if (compared !== undefined) {
      return JSON.stringify(
        compared === round
          ? { status: 'ahead', files: ['CHANGELOG.md', 'reviews/v1.json'] }
          : { status: 'ahead', files: ['specimens/toast/States.tsx'] },
      )
    }
    // A run's jobs name all five projects
    if (path === 'view') {
      return JSON.stringify([
        'E2E build',
        'ipad 13/28',
        'iphone 9/32',
        'chromium 1/40',
        'firefox 2/36',
        'webkit 2/40',
        'Report',
      ])
    }
    // Page QA and the schedule have no run; the run by hand of the older commit goes at first and is green after
    if (!args.includes('workflow_dispatch')) {
      return JSON.stringify([])
    }
    byHandAsked += 1
    return JSON.stringify([
      {
        ...e2eRunOf(
          49900000002,
          'workflow_dispatch',
          byHandAsked === 1 ? '' : 'success',
          '2026-12-17T09:00:00Z',
        ),
        headSha: older,
      },
    ])
  }
  const gh = askedOnce(goingThenGreen)
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const roundProblems = versionRoundProblems(gh, versionFileOf(round, ['/']), [
    '/',
  ])
  const rowProblems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-17T09:30:00Z'),
    row,
  )

  // Assert
  expect([...roundProblems, ...rowProblems]).toEqual([
    'The workflow E2E, the whole run of all five projects is still running on main: https://github.com/o/r/actions/runs/49900000002',
  ])
  expect(byHandAsked).toBe(1)
})

test("reads --round beside the version, and refuses --round with no version, since a round is a version's", () => {
  // Arrange
  const asked = [['1', '--round'], ['--round', 'v2'], ['3'], []]

  // Act
  const read = asked.map(gateAsked)

  // Assert
  expect(read).toEqual([
    { version: 1, listsRound: true },
    { version: 2, listsRound: true },
    { version: 3, listsRound: false },
    { version: undefined, listsRound: false },
  ])
  expect(() => gateAsked(['--round'])).toThrow(
    '--round lists the round of a version: give one, such as "pnpm qa:release 2 --round".',
  )
})

/**
 * Makes the catalog of a site with two areas: color with 21 entries (`c01` to `c21`) and motion with three (`m1` to
 * `m3`), each entry with one variant, and `c05` with a second.
 *
 * @returns What the plan knows of the site.
 */
function twoAreaCatalog() {
  const colour = Array.from(
    { length: 21 },
    (_, index) => `c${String(index + 1).padStart(2, '0')}`,
  )
  const entries = [
    ...colour.map((id) => ({ area: 'color', address: `/atlas/color/${id}` })),
    ...['m1', 'm2', 'm3'].map((id) => ({
      area: 'motion',
      address: `/atlas/motion/${id}`,
    })),
  ]
  const variants = entries.map((entry) => {
    const id = entry.address.split('/').at(-1) ?? ''
    return {
      address: `/specimens/${id}--plain`,
      entryId: id,
      entryAddress: entry.address,
      folder: id,
    }
  })
  return {
    entries,
    variants: [
      ...variants,
      {
        address: '/specimens/c05--stacked',
        entryId: 'c05',
        entryAddress: '/atlas/color/c05',
        folder: 'c05',
      },
    ],
    decisions: ['/decisions/one'],
  }
}

test("lists a version's round as every page that is no entry, each area's first and last entry, and one in ten of each area's other entries, at least two, drawn by the SHA-256 of the version and the entry's address, each entry with every specimen page", () => {
  // Arrange
  const catalog = twoAreaCatalog()
  const sitemap = [
    '/',
    '/atlas',
    '/atlas/color',
    '/atlas/motion',
    '/decisions',
    '/decisions/one',
    ...catalog.entries.map((entry) => entry.address),
  ]

  // Act
  const first = versionRoundPages(1, sitemap, catalog)
  const second = versionRoundPages(2, sitemap, catalog)

  // Assert
  expect(first).toEqual([
    '/',
    '/atlas',
    '/atlas/color',
    '/atlas/color/c01',
    '/atlas/color/c02',
    '/atlas/color/c05',
    '/atlas/color/c14',
    '/atlas/color/c21',
    '/atlas/motion',
    '/atlas/motion/m1',
    '/atlas/motion/m2',
    '/atlas/motion/m3',
    '/decisions',
    '/decisions/one',
    '/specimens/c01--plain',
    '/specimens/c02--plain',
    '/specimens/c05--plain',
    '/specimens/c05--stacked',
    '/specimens/c14--plain',
    '/specimens/c21--plain',
    '/specimens/m1--plain',
    '/specimens/m2--plain',
    '/specimens/m3--plain',
  ])
  expect(second.filter((page) => page.startsWith('/atlas/color/'))).toEqual([
    '/atlas/color/c01',
    '/atlas/color/c03',
    '/atlas/color/c15',
    '/atlas/color/c17',
    '/atlas/color/c21',
  ])
})

/**
 * Makes a version file of version 1 whose round looked at a commit.
 *
 * @param commit - The round's commit.
 * @param pages - The pages its round opened; none listed when not given.
 * @returns The file, as `lib/review-record.ts` reads it.
 */
function versionFileOf(commit: string, pages?: string[]) {
  return {
    file: 'reviews/v1.json',
    record: {
      version: 1,
      date: '2026-12-13',
      commit,
      ...(pages === undefined ? {} : { pages }),
      counts: {
        'design-review': 0,
        'visual-lint': 0,
        'web-designer': 0,
        'make-interfaces-feel-better': 0,
      },
      findings: [],
    },
  }
}

test("names a version file that lists no pages, and one whose round lacks pages of the round's list, the first five by address and the rest counted, and passes one that holds them all", () => {
  // Arrange
  const round = ['/', '/a', '/b', '/c', '/d', '/e', '/f', '/g']
  const commit = 'a'.repeat(40)

  // Act
  const none = roundPageProblems(versionFileOf(commit), round)
  const short = roundPageProblems(versionFileOf(commit, ['/', '/extra']), round)
  const whole = roundPageProblems(
    versionFileOf(commit, [...round, '/x']),
    round,
  )

  // Assert
  expect(none).toEqual([
    'reviews/v1.json lists no pages: write the 8 pages its round opened as "pages" (pnpm qa:release 1 --round lists them).',
  ])
  expect(short).toEqual([
    'reviews/v1.json: its round opened 2 pages and lacks 7 of the 8 of the round (pnpm qa:release 1 --round lists them): /a, /b, /c, /d, /e and 2 more.',
  ])
  expect(whole).toEqual([])
})

/**
 * Makes a fake GitHub command line for the round's checks: `main`'s head, the runs of Page QA, and the comparison of
 * each commit with the head, and notes each call. E2E has no run in it.
 *
 * @param head - `main`'s head.
 * @param pageQaCommit - The commit of the newest run of Page QA.
 * @param comparisons - What GitHub's comparison gives for each commit, by the commit.
 * @param calls - Where each call's arguments are noted.
 * @returns The fake.
 */
function ghForRound(
  head: string,
  pageQaCommit: string,
  comparisons: Readonly<
    Record<string, { status: string; files: readonly string[] }>
  >,
  calls: string[][] = [],
) {
  return (args: readonly string[]): string => {
    calls.push([...args])
    const path = args[1] ?? ''
    // main's head, then a comparison, then the runs of Page QA
    if (path === 'repos/{owner}/{repo}/commits/main') {
      return head
    }
    const compared = /compare\/(?<base>[0-9a-f]+)\.\.\./u.exec(path)?.groups
      ?.base
    // A comparison answers for its earlier commit
    if (compared !== undefined) {
      return JSON.stringify(comparisons[compared])
    }
    // Page QA has its one run; E2E has none
    return JSON.stringify(
      args.includes('page-qa.yml')
        ? [
            {
              ...runOf('success', '2026-12-13T01:00:00Z'),
              headSha: pageQaCommit,
            },
          ]
        : [],
    )
  }
}

/**
 * Makes a fake GitHub command line for a version's round in which Page QA has no run: `main`'s head, the comparison of
 * each commit with the head, E2E's runs on `main` of the schedule or by hand, by the trigger that a call names, and the
 * names of a run's jobs by its id, and notes each call.
 *
 * @param head - `main`'s head.
 * @param comparisons - What GitHub's comparison gives for each commit, by the commit.
 * @param e2eRuns - E2E's runs of the schedule and by hand, each list newest first.
 * @param jobsOfRun - The names of each run's jobs, by the run's id.
 * @param calls - Where each call's arguments are noted.
 * @returns The fake.
 */
function ghForWholeRun(
  head: string,
  comparisons: Readonly<
    Record<string, { status: string; files: readonly string[] }>
  >,
  e2eRuns: {
    readonly schedule: readonly ReturnType<typeof e2eRunOf>[]
    readonly byHand: readonly ReturnType<typeof e2eRunOf>[]
  },
  jobsOfRun: Readonly<Record<number, readonly string[]>>,
  calls: string[][] = [],
) {
  return (args: readonly string[]): string => {
    calls.push([...args])
    const path = args[1] ?? ''
    // main's head
    if (path === 'repos/{owner}/{repo}/commits/main') {
      return head
    }
    const compared = /compare\/(?<base>[0-9a-f]+)\.\.\./u.exec(path)?.groups
      ?.base
    // A comparison answers for its earlier commit
    if (compared !== undefined) {
      return JSON.stringify(comparisons[compared])
    }
    // A run's jobs are asked by its id, which follows `run view`
    if (path === 'view') {
      return JSON.stringify(jobsOfRun[Number(args[2])] ?? [])
    }
    // Page QA has no run
    if (!args.includes('e2e.yml')) {
      return JSON.stringify([])
    }
    // E2E's runs of the trigger that the call names
    return JSON.stringify(
      args[args.indexOf('--event') + 1] === 'workflow_dispatch'
        ? e2eRuns.byHand
        : e2eRuns.schedule,
    )
  }
}

test("passes a version's round when E2E's whole run that counts, a run by hand of all five projects, stands on the round's commit and main's head follows it with the version's record alone between them", () => {
  // Arrange
  const round = 'a'.repeat(40)
  const head = 'b'.repeat(40)
  const calls: string[][] = []
  const gh = ghForWholeRun(
    head,
    {
      [round]: { status: 'ahead', files: ['CHANGELOG.md', 'reviews/v1.json'] },
    },
    {
      schedule: [
        {
          ...e2eRunOf(
            49662016738,
            'schedule',
            'failure',
            '2026-12-15T22:20:00Z',
          ),
          headSha: 'e'.repeat(40),
        },
      ],
      byHand: [
        {
          ...e2eRunOf(
            49900000001,
            'workflow_dispatch',
            'success',
            '2026-12-17T09:00:00Z',
          ),
          headSha: round,
        },
      ],
    },
    {
      49900000001: [
        'E2E build',
        'Watch the merge group',
        'ipad 13/28',
        'iphone 9/32',
        'chromium 1/40',
        'firefox 2/36',
        'webkit 2/40',
        'Report',
      ],
    },
    calls,
  )

  // Act
  const problems = versionRoundProblems(gh, versionFileOf(round, ['/']), ['/'])

  // Assert
  expect(problems).toEqual([])
  expect(
    calls.filter((call) => call[1] === 'view').map((call) => call[2]),
  ).toEqual(['49900000001'])
})

test("fails a version's round when E2E's whole run that counts is a green run of an older commit, naming the run and both commits, so that no version is tagged on a commit whose five projects never ran (#1080)", () => {
  // Arrange
  const round = 'a'.repeat(40)
  const head = 'b'.repeat(40)
  const older = 'f'.repeat(40)
  const gh = ghForWholeRun(
    head,
    {
      [round]: { status: 'ahead', files: ['CHANGELOG.md', 'reviews/v1.json'] },
      [older]: {
        status: 'ahead',
        files: [
          'CHANGELOG.md',
          'reviews/v1.json',
          'specimens/toast/States.tsx',
        ],
      },
    },
    {
      schedule: [
        {
          ...e2eRunOf(
            49662016738,
            'schedule',
            'success',
            '2026-12-15T22:20:00Z',
          ),
          headSha: older,
        },
      ],
      byHand: [],
    },
    {},
  )

  // Act
  const problems = versionRoundProblems(gh, versionFileOf(round, ['/']), ['/'])

  // Assert
  expect(problems).toEqual([
    "E2E's whole run https://github.com/o/r/actions/runs/49662016738 stands on fffffff and main's head is bbbbbbb, with files beyond the version's record between them (specimens/toast/States.tsx): start E2E's whole run on main's head (gh workflow run e2e.yml --ref main).",
  ])
})

test("names a red whole run of E2E of an older commit as red, as before, and holds none of its commits to main's head", () => {
  // Arrange
  const round = 'a'.repeat(40)
  const head = 'b'.repeat(40)
  const older = 'f'.repeat(40)
  const gh = ghForWholeRun(
    head,
    {
      [round]: { status: 'ahead', files: ['CHANGELOG.md', 'reviews/v1.json'] },
      [older]: { status: 'ahead', files: ['specimens/toast/States.tsx'] },
    },
    {
      schedule: [
        {
          ...e2eRunOf(
            49662016738,
            'schedule',
            'failure',
            '2026-12-15T22:20:00Z',
          ),
          headSha: older,
        },
      ],
      byHand: [],
    },
    {},
  )
  const row = REQUIRED_WORKFLOWS.filter(
    (workflow) => workflow.name === 'E2E, the whole run of all five projects',
  )

  // Act
  const roundProblems = versionRoundProblems(gh, versionFileOf(round, ['/']), [
    '/',
  ])
  const rowProblems = requiredWorkflowProblems(
    gh,
    new Date('2026-12-17T00:00:00Z'),
    row,
  )

  // Assert
  expect(roundProblems).toEqual([])
  expect(rowProblems).toEqual([
    'The workflow E2E, the whole run of all five projects is red on main (failure): https://github.com/o/r/actions/runs/49662016738',
  ])
})

test("passes a version's round when main's head follows its commit and Page QA's newest run with the version's record alone between them, asking GitHub to compare each commit with the head", () => {
  // Arrange
  const round = 'a'.repeat(40)
  const head = 'b'.repeat(40)
  const calls: string[][] = []
  const gh = ghForRound(
    head,
    round,
    {
      [round]: { status: 'ahead', files: ['CHANGELOG.md', 'reviews/v1.json'] },
    },
    calls,
  )

  // Act
  const problems = versionRoundProblems(gh, versionFileOf(round, ['/']), ['/'])

  // Assert
  expect(problems).toEqual([])
  expect(calls).toContainEqual([
    'api',
    `repos/{owner}/{repo}/compare/${round}...${head}`,
    '--jq',
    '{status: .status, files: [.files[]?.filename]}',
  ])
})

test("fails a version's round when another file than the version's record stands between its commit and main's head, and when Page QA's newest run stands on a commit that main's head does not follow, so that no merge after the round reaches the tag unseen (#510)", () => {
  // Arrange
  const round = 'a'.repeat(40)
  const head = 'b'.repeat(40)
  const pageQaRun = 'd'.repeat(40)
  const gh = ghForRound(head, pageQaRun, {
    [round]: {
      status: 'ahead',
      files: ['CHANGELOG.md', 'specimens/toast/States.tsx', 'reviews/v1.json'],
    },
    [pageQaRun]: { status: 'diverged', files: ['theme.css'] },
  })

  // Act
  const problems = versionRoundProblems(gh, versionFileOf(round, ['/']), ['/'])

  // Assert
  expect(problems).toEqual([
    "The round of reviews/v1.json stands on aaaaaaa and main's head is bbbbbbb, with files beyond the version's record between them (specimens/toast/States.tsx): look again at the pages they changed, on main's head (PR_CYCLE.md, step 8).",
    'Page QA\'s newest run stands on ddddddd and main\'s head is bbbbbbb, which does not follow it (GitHub says "diverged").',
  ])
})

test("asks nothing of a version's round, Page QA's run or E2E's whole run while its file is not written or no version is asked about, so that the row of E2E's whole run reads as it did", () => {
  // Arrange
  const calls: string[][] = []
  const gh = ghForRound('b'.repeat(40), 'a'.repeat(40), {}, calls)

  // Act
  const problems = versionRoundProblems(gh, undefined, ['/'])

  // Assert
  expect(problems).toEqual([])
  expect(calls).toEqual([])
})

test("reads every version file's fixes and holds no round when no version is asked about, and only the asked version's file, whose round it holds, when one is", () => {
  // Arrange
  const first = versionFileOf('a'.repeat(40))
  const second = {
    ...versionFileOf('b'.repeat(40)),
    file: 'reviews/v2.json',
    record: { ...versionFileOf('b'.repeat(40)).record, version: 2 },
  }

  // Act
  const none = recordsAsked([first, second], undefined)
  const asked = recordsAsked([first, second], 2)
  const unwritten = recordsAsked([first, second], 3)

  // Assert
  expect(none.records.map(({ file }) => file)).toEqual([
    'reviews/v1.json',
    'reviews/v2.json',
  ])
  expect(none.versionFile).toBeUndefined()
  expect(asked.records.map(({ file }) => file)).toEqual(['reviews/v2.json'])
  expect(asked.versionFile?.file).toBe('reviews/v2.json')
  expect(unwritten.records).toEqual([])
  expect(unwritten.versionFile).toBeUndefined()
})
