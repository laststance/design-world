import { expect, test } from 'vitest'

import { runGitHubCli } from './github-cli.ts'
import {
  pendingPullRequests,
  releaseProblems,
  versionAsked,
  workflowProblems,
  workflowRunsOfMain,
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

test('names each merged pull request that still carries the label, and the problems of the version file, as what stops the tag', () => {
  // Arrange
  const pending = [
    {
      number: 73,
      title: 'Add the card grid',
      url: 'https://github.com/o/r/pull/73',
    },
  ]

  // Act
  const problems = releaseProblems(
    pending,
    [
      'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
    ],
    [
      'The workflow E2E is red on main (failure): https://github.com/o/r/actions/runs/1',
    ],
  )

  // Assert
  expect(problems).toEqual([
    '#73 "Add the card grid" is merged and still carries "qa: visual pending": record its visual review (https://github.com/o/r/pull/73).',
    'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
    'The workflow E2E is red on main (failure): https://github.com/o/r/actions/runs/1',
  ])
})

test('lets a version be tagged when no merged pull request carries the label and the version file has no problem', () => {
  // Arrange
  const pending: never[] = []

  // Act
  const problems = releaseProblems(pending, [], [])

  // Assert
  expect(problems).toEqual([])
})

/**
 * Makes one run of a workflow on main, as GitHub lists it.
 *
 * @param workflowName - The workflow's name.
 * @param conclusion - How the run ended; empty while it runs.
 * @param createdAt - When it was made.
 * @returns The run.
 */
function runOf(workflowName: string, conclusion: string, createdAt: string) {
  return {
    workflowName,
    status: conclusion === '' ? 'in_progress' : 'completed',
    conclusion,
    createdAt,
    url: `https://github.com/o/r/actions/runs/${workflowName}-${createdAt}`,
  }
}

test('finds no problem on main when the newest run of every workflow that said something is a success, whatever older runs and called-off runs say', () => {
  // Arrange
  const runs = [
    runOf('E2E', 'cancelled', '2026-12-05T12:00:00Z'),
    runOf('E2E', 'success', '2026-12-05T11:00:00Z'),
    runOf('E2E', 'failure', '2026-12-05T10:00:00Z'),
    runOf('Live', 'skipped', '2026-12-05T11:30:00Z'),
    runOf('Walk', 'success', '2026-12-05T09:00:00Z'),
  ]

  // Act
  const problems = workflowProblems(runs)

  // Assert
  expect(problems).toEqual([])
})

test('names each workflow of main whose newest meaningful run is red, and each that is still running', () => {
  // Arrange
  const runs = [
    runOf('Walk', 'failure', '2026-12-05T11:00:00Z'),
    runOf('Walk', 'success', '2026-12-05T10:00:00Z'),
    runOf('E2E', '', '2026-12-05T11:00:00Z'),
    runOf('Lint', 'success', '2026-12-05T11:00:00Z'),
  ]

  // Act
  const problems = workflowProblems(runs)

  // Assert
  expect(problems).toEqual([
    'The workflow E2E is still running on main: https://github.com/o/r/actions/runs/E2E-2026-12-05T11:00:00Z',
    'The workflow Walk is red on main (failure): https://github.com/o/r/actions/runs/Walk-2026-12-05T11:00:00Z',
  ])
})

test('asks GitHub for the runs of main and lists them newest first', () => {
  // Arrange
  const calls: string[][] = []
  const gh = (args: readonly string[]): string => {
    calls.push([...args])
    return JSON.stringify([
      runOf('Lint', 'success', '2026-12-05T09:00:00Z'),
      runOf('Lint', 'failure', '2026-12-05T10:00:00Z'),
    ])
  }

  // Act
  const runs = workflowRunsOfMain(gh)

  // Assert
  expect(runs.map((run) => run.conclusion)).toEqual(['failure', 'success'])
  expect(calls).toEqual([
    [
      'run',
      'list',
      '--branch',
      'main',
      '--limit',
      '300',
      '--json',
      'workflowName,status,conclusion,createdAt,url',
    ],
  ])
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
