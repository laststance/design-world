import { expect, test } from 'vitest'

import { e2eRunsOf, e2eVerdict, takeE2eRuns } from './e2e-runs.ts'

test('runs the whole suite as one run of Playwright for each project, each with a report and an output folder of its own, so that no process holds the five projects’ steps at once and ends out of memory after every test has passed (#1152)', () => {
  // Arrange
  const noArguments: string[] = []

  // Act
  const runs = e2eRunsOf(noArguments)

  // Assert
  expect(runs).toEqual([
    {
      name: 'chromium',
      args: ['test', '--project=chromium', '--output=test-results/chromium'],
      env: { PLAYWRIGHT_HTML_OUTPUT_DIR: 'playwright-report/chromium' },
    },
    {
      name: 'firefox',
      args: ['test', '--project=firefox', '--output=test-results/firefox'],
      env: { PLAYWRIGHT_HTML_OUTPUT_DIR: 'playwright-report/firefox' },
    },
    {
      name: 'webkit',
      args: ['test', '--project=webkit', '--output=test-results/webkit'],
      env: { PLAYWRIGHT_HTML_OUTPUT_DIR: 'playwright-report/webkit' },
    },
    {
      name: 'iphone',
      args: ['test', '--project=iphone', '--output=test-results/iphone'],
      env: { PLAYWRIGHT_HTML_OUTPUT_DIR: 'playwright-report/iphone' },
    },
    {
      name: 'ipad',
      args: ['test', '--project=ipad', '--output=test-results/ipad'],
      env: { PLAYWRIGHT_HTML_OUTPUT_DIR: 'playwright-report/ipad' },
    },
  ])
})

test('gives one project named alone the folders that a whole run gives it, so that its failed tests can be taken again and the reports of the others stay', () => {
  // Arrange
  const failedInFirefox = ['--project=firefox', '--last-failed']

  // Act
  const runs = e2eRunsOf(failedInFirefox)

  // Assert
  expect(runs).toEqual([
    {
      name: 'firefox',
      args: [
        'test',
        '--project=firefox',
        '--output=test-results/firefox',
        '--last-failed',
      ],
      env: { PLAYWRIGHT_HTML_OUTPUT_DIR: 'playwright-report/firefox' },
    },
  ])
})

test('runs any other part of the suite as it is asked, in one run: two projects, a file, or a test by its name', () => {
  // Arrange
  const asked = [
    ['--project=firefox', '--project=webkit'],
    ['tests/site/lens.spec.ts'],
    ['-g', 'Escape'],
  ]

  // Act
  const runs = asked.map((args) => e2eRunsOf(args))

  // Assert
  expect(runs).toEqual([
    [
      {
        name: 'playwright',
        args: ['test', '--project=firefox', '--project=webkit'],
        env: {},
      },
    ],
    [
      {
        name: 'playwright',
        args: ['test', 'tests/site/lens.spec.ts'],
        env: {},
      },
    ],
    [{ name: 'playwright', args: ['test', '-g', 'Escape'], env: {} }],
  ])
})

test('goes on to the projects after a red one, one at a time, and ends red with the command that opens the red report', async () => {
  // Arrange
  const runs = e2eRunsOf([])
  const going: string[] = []

  // Act
  const outcomes = await takeE2eRuns(runs, async ({ name }) => {
    going.push(`${name} starts`)
    await Promise.resolve()
    going.push(`${name} ends`)
    return name === 'firefox' ? 1 : 0
  })
  const verdict = e2eVerdict(runs, outcomes)

  // Assert
  expect(going).toEqual([
    'chromium starts',
    'chromium ends',
    'firefox starts',
    'firefox ends',
    'webkit starts',
    'webkit ends',
    'iphone starts',
    'iphone ends',
    'ipad starts',
    'ipad ends',
  ])
  expect(verdict).toEqual({
    status: 1,
    lines: [
      'chromium: passed',
      'firefox: failed (exit 1)\n  Its report: pnpm exec playwright show-report playwright-report/firefox\n  Its failed tests again: pnpm test:e2e:built --project=firefox --last-failed',
      'webkit: passed',
      'iphone: passed',
      'ipad: passed',
    ],
  })
})

test('ends green when every project passed', async () => {
  // Arrange
  const runs = e2eRunsOf([])

  // Act
  const verdict = e2eVerdict(runs, await takeE2eRuns(runs, async () => 0))

  // Assert
  expect(verdict.status).toBe(0)
  expect(verdict.lines).toEqual([
    'chromium: passed',
    'firefox: passed',
    'webkit: passed',
    'iphone: passed',
    'ipad: passed',
  ])
})

test('starts no project after the one that a person stopped, and never calls a stopped suite green', async () => {
  // Arrange
  const runs = e2eRunsOf([])

  // Act
  const outcomes = await takeE2eRuns(runs, async ({ name }) =>
    name === 'firefox' ? 130 : 0,
  )
  const verdict = e2eVerdict(runs, outcomes)

  // Assert
  expect(verdict).toEqual({
    status: 130,
    lines: [
      'chromium: passed',
      'firefox: failed (exit 130)\n  Its report: pnpm exec playwright show-report playwright-report/firefox\n  Its failed tests again: pnpm test:e2e:built --project=firefox --last-failed',
      'webkit: did not run',
      'iphone: did not run',
      'ipad: did not run',
    ],
  })
})

test('gives a part of the suite Playwright’s own verdict and adds no line to it', async () => {
  // Arrange
  const runs = e2eRunsOf(['--project=ipad'])

  // Act
  const green = e2eVerdict(runs, await takeE2eRuns(runs, async () => 0))
  const red = e2eVerdict(runs, await takeE2eRuns(runs, async () => 1))

  // Assert
  expect(green).toEqual({ status: 0, lines: [] })
  expect(red).toEqual({ status: 1, lines: [] })
})
