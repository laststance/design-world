import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, matchesGlob } from 'node:path'

import ts from 'typescript'
import { expect, test, vi } from 'vitest'
import { parse } from 'yaml'

import { e2eRunsOf } from '../../../lib/e2e-runs.ts'
import { assertStaticBuild } from '../../../lib/host-headers.ts'
import playwrightConfig, {
  CHROMIUM_ONLY_SPECS,
} from '../../../playwright.config.ts'
import walkConfig from '../../../playwright.walk.config.ts'
import vitestConfig from '../../../vitest.config.ts'

import { runFallow } from './fallow-run.ts'

/** One step of a job, as the workflow file holds it. */
interface Step {
  readonly name?: string
  /** The name a later step reads the step's outputs by. */
  readonly id?: string
  readonly uses?: string
  readonly run?: string
  readonly env?: Readonly<Record<string, string>>
  readonly with?: Readonly<Record<string, unknown>>
  readonly 'continue-on-error'?: boolean
  readonly if?: string
  /** The step's own limit, after which GitHub stops it and fails it. */
  readonly 'timeout-minutes'?: number
  /** A group of steps that run at the same time; the job goes on when all have ended. */
  readonly parallel?: readonly Step[]
}

/** One job of a workflow file. */
interface Job {
  readonly name?: string
  readonly 'continue-on-error'?: boolean
  readonly if?: string
  readonly needs?: string | readonly string[]
  readonly 'timeout-minutes'?: number
  readonly 'runs-on'?: string
  readonly permissions?: Readonly<Record<string, string>>
  readonly strategy?: {
    readonly 'fail-fast'?: boolean
    readonly matrix?: Readonly<Record<string, unknown>> & {
      readonly shard?: readonly number[]
    }
  }
  readonly env?: Readonly<Record<string, string>>
  readonly steps: readonly Step[]
}

/** A workflow file: when it runs, and its jobs. */
interface Workflow {
  readonly permissions?: Readonly<Record<string, string>>
  readonly concurrency?: {
    readonly group?: string
    readonly 'cancel-in-progress'?: boolean
  }
  readonly on: {
    readonly push?: { readonly branches?: readonly string[] }
    readonly pull_request?: { readonly branches?: readonly string[] }
    readonly merge_group?: {
      readonly types?: readonly string[]
      readonly branches?: readonly string[]
    }
    readonly workflow_dispatch?: unknown
    readonly schedule?: readonly { readonly cron: string }[]
  }
  readonly jobs: Readonly<Record<string, Job>>
}

/**
 * Reads a workflow file of the project.
 *
 * @param file - The file's name in `.github/workflows/`.
 * @returns The workflow, as its YAML holds it.
 */
function readWorkflow(file: string): Workflow {
  const workflow: Workflow = parse(
    readFileSync(`.github/workflows/${file}`, 'utf8'),
  )
  return workflow
}

/**
 * Lists the steps a job runs, in order, with the steps of each `parallel` group in the place of the group.
 *
 * @param steps - The steps of a job, or of one `parallel` group.
 * @returns The steps that run something or use an action, one by one.
 */
function flattenSteps(steps: readonly Step[]): Step[] {
  return steps.flatMap((step) =>
    step.parallel === undefined ? [step] : flattenSteps(step.parallel),
  )
}

/**
 * Lists the commands a job runs, in order: the `run` of each step, which is a shell script of one line or more. The
 * steps of a `parallel` group count in the place of the group.
 *
 * @param job - A job of a workflow; none when the workflow has no such job.
 * @returns The scripts, one for each step that runs one.
 */
function runCommandsOf(job: Job | undefined): string[] {
  return flattenSteps(job?.steps ?? []).flatMap((step) =>
    step.run === undefined ? [] : [step.run],
  )
}

/**
 * Says whether a workflow runs on every pull request to `main` and on every merge group of its queue, and on no push: a
 * commit reaches `main` only as the head of a merge group, whose run tested that very commit (#728).
 *
 * @param workflow - A workflow file's content.
 * @returns Whether both triggers are there, for the `main` branch, and no push.
 */
function runsOnPullRequestsAndMergeGroupsAlone(workflow: Workflow): boolean {
  return (
    workflow.on.pull_request?.branches?.includes('main') === true &&
    workflow.on.merge_group?.branches?.includes('main') === true &&
    workflow.on.push === undefined
  )
}

/**
 * Says whether a workflow runs on every pull request to `main`, and so puts its jobs' checks on a pull request.
 *
 * @param workflow - A workflow file's content.
 * @returns Whether its `pull_request` trigger names the `main` branch.
 */
function runsOnPullRequestsToMain(workflow: Workflow): boolean {
  return workflow.on.pull_request?.branches?.includes('main') === true
}

/**
 * Lists every combination of a job's matrix: every value of each key of the matrix with every value of the others.
 *
 * @param matrix - The `strategy.matrix` of a job.
 * @returns One record of the matrix's values for each job the matrix makes.
 */
function matrixCombinationsOf(
  matrix: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>>[] {
  return Object.entries(matrix).reduce<Readonly<Record<string, unknown>>[]>(
    (combinations, [key, values]) =>
      // A key with a list of values multiplies the combinations so far; any other key adds none
      Array.isArray(values)
        ? combinations.flatMap((combination) =>
            values.map((value: unknown) => ({ ...combination, [key]: value })),
          )
        : combinations,
    [{}],
  )
}

/**
 * Lists the names of the checks a job puts on a commit, which a required check of the branch rule matches: the job's
 * `name` with each combination of its matrix in place (`Walk (${{ matrix.shard }}/2)` gives `Walk (1/2)` and
 * `Walk (2/2)`), or its id when it has no name, as GitHub names it.
 *
 * @param jobId - The job's key under `jobs`.
 * @param job - The job.
 * @returns One name for each job the matrix makes, or the one name of a job without a matrix.
 */
function checkNamesOf(jobId: string, job: Job): string[] {
  const name = job.name ?? jobId
  const matrix = job.strategy?.matrix
  // A job without a matrix puts one check, of its own name
  if (matrix === undefined) {
    return [name]
  }
  const combinations = matrixCombinationsOf(matrix)
  return combinations.map((combination) =>
    name
      .replaceAll(/\$\{\{ matrix\.([\w-]+) \}\}/gu, (_whole, key: string) =>
        String(combination[key]),
      )
      .replaceAll('${{ strategy.job-total }}', String(combinations.length)),
  )
}

/**
 * Lists the checks that a document's table of the branch rule names: the first cell of each row, in backticks.
 *
 * @param document - The document's text.
 * @param heading - The heading line that opens the part of the document with the table, such as `## The branch rule of main`.
 * @returns The names of the checks, in the table's order.
 */
function requiredChecksIn(document: string, heading: string): string[] {
  const part = document.split(`\n${heading}\n`)[1]?.split(/\n## /u)[0] ?? ''
  return [...part.matchAll(/^ *\| `([^`]+)` +\|/gmu)].map(
    (match) => match[1] ?? '',
  )
}

/** The paths of a run's `github` context that a concurrency group of the workflows reads. */
const RUN_CONTEXT_PATHS = [
  'github.event_name',
  'github.ref',
  'github.run_id',
  'github.event.sha',
] as const

/**
 * Makes what a run's `github` context holds of the paths a concurrency group reads.
 *
 * @param event - The event that started the run (`push`, `pull_request`, `merge_group`, `schedule`, `workflow_dispatch`,
 * `status`).
 * @param ref - The ref of the run: `refs/pull/<n>/merge` for a pull request, `refs/heads/gh-readonly-queue/main/pr-<n>-<base>`
 * for a merge group, the branch for the others.
 * @param runId - The run's own number.
 * @param sha - The commit a status is of; no other event has one.
 * @returns The values, by path.
 */
function runOf(
  event: string,
  ref: string,
  runId: number,
  sha?: string,
): ReadonlyMap<string, string> {
  const values = new Map([
    ['github.event_name', event],
    ['github.ref', ref],
    ['github.run_id', String(runId)],
  ])
  // Only a status carries the commit it is of
  if (sha !== undefined) {
    values.set('github.event.sha', sha)
  }
  return values
}

/**
 * Works out the concurrency group of a run, as GitHub does from the workflow's `concurrency.group`: each `${{ }}` is
 * replaced by the value it reads, and `a || b` takes the first side that holds one.
 *
 * @param workflow - The workflow.
 * @param run - The run's context, from {@link runOf}.
 * @returns The group's name.
 * @throws When the group reads a path that {@link RUN_CONTEXT_PATHS} does not model, or that the run holds no value at.
 */
function concurrencyGroupOf(
  workflow: Workflow,
  run: ReadonlyMap<string, string>,
): string {
  const group = workflow.concurrency?.group ?? ''
  return group.replaceAll(
    /\$\{\{ (.+?) \}\}/gu,
    (_whole, expression: string) => {
      const sides = expression.split('||').map((side) => side.trim())
      // Each side must be a path the model knows
      for (const side of sides) {
        // A path that the model does not know would make every run look alike
        if (!RUN_CONTEXT_PATHS.some((path) => path === side)) {
          throw new Error(
            `${group} reads ${side}, which the test does not model`,
          )
        }
      }
      const value = sides
        .map((side) => run.get(side))
        .find((held) => held !== undefined)
      // A group that reads nothing for the run would put every run of that kind in one group by accident
      if (value === undefined) {
        throw new Error(`${group} holds no value for this run`)
      }
      return value
    },
  )
}

/**
 * Says where a job of a pull request stands in the branch rule of `main`: a required check, a job that a required check
 * needs (and so stands for), a report-only job, or outside the rule.
 *
 * @param jobId - The job's key under `jobs`.
 * @param job - The job.
 * @param requiredIds - The keys of the workflow's jobs whose every check the rule requires.
 * @param neededByARequiredJob - The keys of the jobs that one of those needs.
 * @returns The job's place, in words.
 */
function placeInTheBranchRule(
  jobId: string,
  job: Job,
  requiredIds: ReadonlySet<string>,
  neededByARequiredJob: ReadonlySet<string>,
): string {
  // Every check of the job is required
  if (requiredIds.has(jobId)) {
    return 'required'
  }
  // A required job needs it, and fails when it did not pass
  if (neededByARequiredJob.has(jobId)) {
    return 'needed by a required job'
  }
  return job['continue-on-error'] === true ? 'report only' : 'outside the rule'
}

/**
 * Says whether a step fails its job when a job it needs did not pass: its condition asks whether a needed job's result
 * is other than success, and it exits 1. A step that only runs after a needed job passed and exits 1 on a fault of its
 * own is no such guard.
 *
 * @param step - A step of a job.
 * @returns Whether the step is such a guard.
 */
function failsWhenANeedDidNotPass(step: Step): boolean {
  return (
    /\bneeds\.[\w-]+\.result != 'success'/u.test(step.if ?? '') &&
    (step.run ?? '').includes('exit 1')
  )
}

/**
 * Reads the commands of package.json's scripts, by name.
 *
 * @returns Each script's command.
 */
function packageScripts(): Readonly<Record<string, string>> {
  const manifest: { readonly scripts: Readonly<Record<string, string>> } =
    JSON.parse(readFileSync('package.json', 'utf8'))
  return manifest.scripts
}

test('runs the four fallow checks on every pull request and every merge group, each through its package.json script, which carries --fail-on-issues and no threshold', () => {
  // Arrange
  const scripts = packageScripts()
  const workflow = readWorkflow('fallow.yml')
  const testWorkflow = readWorkflow('test.yml')
  const checkJobs = ['dead-code', 'dupes', 'architecture'].map(
    (name) => workflow.jobs[name],
  )
  // The fourth runs in the Test workflow, after the merge of the unit tests' coverage that it scores from
  const healthJob = testWorkflow.jobs.merge
  const healthStep = healthJob?.steps.find((step) => step.run === 'pnpm health')

  // Act
  const commandsOfEachJob = checkJobs.map(runCommandsOf)
  const jobsThatMayPass = checkJobs.filter(
    (job) =>
      job?.['continue-on-error'] !== undefined ||
      job?.if !== undefined ||
      job?.steps.some(
        (step) =>
          step['continue-on-error'] !== undefined || step.if !== undefined,
      ),
  )

  // Assert
  expect(runsOnPullRequestsAndMergeGroupsAlone(workflow)).toBe(true)
  expect(runsOnPullRequestsAndMergeGroupsAlone(testWorkflow)).toBe(true)
  expect(commandsOfEachJob).toEqual([
    ['pnpm dead-code'],
    ['pnpm dupes'],
    ['pnpm architecture'],
  ])
  expect(jobsThatMayPass).toEqual([])
  expect(workflow.jobs).not.toHaveProperty('health')
  // The health step of the merge job may not pass on its own account: it is not conditional, and it does not go on
  expect(healthStep?.if).toBeUndefined()
  expect(healthStep?.['continue-on-error']).toBeUndefined()
  expect(healthJob?.['continue-on-error']).toBeUndefined()
  expect([
    scripts['dead-code'],
    scripts.dupes,
    scripts.architecture,
    scripts.health,
  ]).toEqual([
    'fallow dead-code --fail-on-issues',
    'fallow dupes --fail-on-issues',
    'fallow architecture --fail-on-issues',
    'fallow health --coverage coverage/coverage-final.json --fail-on-issues',
  ])
})

test("runs fallow audit on the changed code of every pull request, from the pull request's base commit, as a report-only job that cannot fail the run", () => {
  // Arrange
  const workflow = readWorkflow('fallow.yml')
  const job = workflow.jobs.analyses

  // Act
  const checkout = job?.steps.find((step) =>
    step.uses?.startsWith('actions/checkout@'),
  )
  const auditCommands = runCommandsOf(job).filter((command) =>
    command.includes('fallow audit'),
  )

  // Assert
  expect(workflow.on.pull_request?.branches).toContain('main')
  expect(job?.env?.FALLOW_AUDIT_BASE).toContain(
    'github.event.pull_request.base.sha',
  )
  expect(checkout?.with?.['fetch-depth']).toBe(0)
  expect(auditCommands).toHaveLength(1)
  expect(job?.['continue-on-error']).toBe(true)
})

test("reports fallow audit, flags, security candidates, similar code and suppressions into the summary of a job that cannot fail the run: each step swallows its exit status, and the similar-code companion is installed at fallow's own release", () => {
  // Arrange
  const job = readWorkflow('fallow.yml').jobs.analyses
  const manifest: {
    readonly devDependencies: Readonly<Record<string, string>>
  } = JSON.parse(readFileSync('package.json', 'utf8'))

  // Act
  const reports = runCommandsOf(job)
  const analysesReported = [
    'audit',
    'flags',
    'security',
    'similar-code',
    'suppressions',
  ].filter((analysis) =>
    reports.some((script) => script.includes(`pnpm exec fallow ${analysis}`)),
  )
  const scriptsThatCanFail = reports.filter((script) => !script.includes('||'))
  const scriptsOutsideTheSummary = reports.filter(
    (script) => !script.includes('>> "$GITHUB_STEP_SUMMARY"'),
  )
  const modelSetups = reports.filter((script) =>
    script.includes('pnpm exec fallow similar-code setup --local --yes'),
  )

  // Assert
  expect(analysesReported).toEqual([
    'audit',
    'flags',
    'security',
    'similar-code',
    'suppressions',
  ])
  expect(scriptsThatCanFail).toEqual([])
  expect(scriptsOutsideTheSummary).toEqual([])
  expect(modelSetups).toHaveLength(1)
  expect(job?.['continue-on-error']).toBe(true)
  expect(manifest.devDependencies['fallow-similar-code']).toBe('3.59.1')
  expect(manifest.devDependencies.fallow).toBe('3.59.1')
})

test('scores fallow health from the measured coverage of the unit tests: the job that merges the shards’ coverage runs health after it, and the health script reads coverage/coverage-final.json, which fallow will not do without', () => {
  // Arrange
  const scripts = packageScripts()
  const workflow = readWorkflow('test.yml')
  const fixture = mkdtempSync(join(tmpdir(), 'design-world-coverage-'))
  mkdirSync(join(fixture, 'lib'))
  writeFileSync(
    join(fixture, 'package.json'),
    '{ "private": true, "type": "module" }\n',
  )
  writeFileSync(join(fixture, 'lib', 'a.ts'), 'export const a = 1\n')
  writeFileSync(
    join(fixture, '.fallowrc.json'),
    JSON.stringify({ entry: ['lib/a.ts'] }),
  )

  // Act
  const coverageCommands = runCommandsOf(workflow.jobs.merge).filter(
    (command) =>
      command.startsWith('pnpm test:unit') || command === 'pnpm health',
  )
  const verifyCommands = (scripts.verify ?? '')
    .split('&&')
    .map((command) => command.trim())
  // A project with no coverage file at the path the health script names: no unit test has run there
  let runWithoutCoverageFile: { status: number; stdout: string }
  try {
    runWithoutCoverageFile = runFallow(
      [
        'health',
        '--coverage',
        'coverage/coverage-final.json',
        '--fail-on-issues',
        '--format',
        'json',
      ],
      fixture,
    )
  } finally {
    rmSync(fixture, { recursive: true })
  }

  // Assert
  // The merge writes coverage/coverage-final.json, and health reads it in the next step
  expect(coverageCommands).toEqual([
    expect.stringContaining('pnpm test:unit --merge-reports'),
    'pnpm health',
  ])
  expect(scripts.health).toContain('--coverage coverage/coverage-final.json')
  expect(runWithoutCoverageFile.status).toBe(2)
  expect(runWithoutCoverageFile.stdout).toContain(
    'coverage: failed to read coverage file',
  )
  expect(scripts['test:unit']).toBe('vitest run --coverage')
  expect(verifyCommands.indexOf('pnpm test:unit')).toBeLessThan(
    verifyCommands.indexOf('pnpm health'),
  )
  expect(verifyCommands).toContain('pnpm health')
})

test('fails the run on a function whose branches the unit tests do not reach: fallow health scores CRAP from measured coverage of every folder with logic, at its default thresholds, in pnpm verify and in the job that merges the shards’ coverage', () => {
  // Arrange
  const scripts = packageScripts()
  const workflow = readWorkflow('test.yml')
  const fallowConfiguration: Record<string, unknown> = JSON.parse(
    readFileSync('.fallowrc.json', 'utf8'),
  )
  const coveredPatterns = vitestConfig.test?.coverage?.include ?? []

  // Act
  const foldersWithLogic = [
    'lib',
    'components',
    'features',
    'specimens',
    'scripts',
  ]
  const foldersNotMeasured = foldersWithLogic.filter(
    (folder) =>
      !coveredPatterns.some((pattern) => pattern.startsWith(`${folder}/`)),
  )
  const verifyCommands = (scripts.verify ?? '')
    .split('&&')
    .map((command) => command.trim())

  // Assert
  expect(scripts.health).toBe(
    'fallow health --coverage coverage/coverage-final.json --fail-on-issues',
  )
  expect(fallowConfiguration).not.toHaveProperty('health')
  expect(foldersNotMeasured).toEqual([])
  expect(verifyCommands.at(-1)).toBe('pnpm health')
  expect(runCommandsOf(workflow.jobs.merge).at(-1)).toBe('pnpm health')
  expect(workflow.jobs.merge?.['continue-on-error']).toBeUndefined()
})

/**
 * Reads one job of a workflow file, which the test names because it must be there.
 *
 * @param file - The file's name in `.github/workflows/`.
 * @param name - The job's name in the file.
 * @returns The job.
 * @throws When the file has no such job.
 */
function jobOf(file: string, name: string): Job {
  const job = readWorkflow(file).jobs[name]
  // A test that asks for a job the file lacks says so, and does not go on with nothing
  if (job === undefined) {
    throw new Error(`${file} has no job ${name}`)
  }
  return job
}

test('runs the unit tests in shards, each measuring V8 coverage and keeping it in a blob, the shards numbered 1 to the last with no gap and each taking its total from the matrix, so that a changed matrix leaves no share unrun', () => {
  // Arrange
  const scripts = packageScripts()
  const manifest: { devDependencies: Record<string, string> } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  )
  const coverage = vitestConfig.test?.coverage
  const unitJob = jobOf('test.yml', 'unit')

  // Act
  const shards = unitJob.strategy?.matrix?.shard ?? []
  const shardCommands = runCommandsOf(unitJob)

  // Assert
  expect(coverage?.provider).toBe('v8')
  expect(coverage?.reporter).toEqual(expect.arrayContaining(['json']))
  expect(coverage?.reportsDirectory).toBe('coverage')
  // A local run takes the suite whole, with coverage
  expect(scripts['test:unit']).toBe('vitest run --coverage')
  expect(manifest.devDependencies['@vitest/coverage-v8']).toBe(
    manifest.devDependencies.vitest,
  )
  // Every shard measures coverage (`pnpm test:unit` carries --coverage) and keeps it in a blob with its results
  expect(shardCommands).toEqual([
    'pnpm test:unit --shard="$SHARD" --reporter=default --reporter=blob',
  ])
  expect(shards).toEqual(
    Array.from({ length: shards.length }, (_unused, index) => index + 1),
  )
  expect(shards.length).toBeGreaterThan(1)
  expect(unitJob.env?.SHARD).toBe(
    '${{ matrix.shard }}/${{ strategy.job-total }}',
  )
  expect(unitJob.strategy).toMatchObject({ 'fail-fast': false })
  expect(unitJob['timeout-minutes']).toBeLessThanOrEqual(10)
})

test('runs two test workers in each shard of the unit tests, one for each core of the runner, so that no two workers share a core and stretch the tests that read the whole project', () => {
  // Arrange
  const unitJob = jobOf('test.yml', 'unit')

  // Act
  const workers = unitJob.env?.VITEST_MAX_WORKERS

  // Assert
  // The runner's 4 CPUs are 2 cores of 2 threads each, and Vitest would start 3 workers on them
  expect(workers).toBe('2')
  expect(unitJob['runs-on']).toBe('ubuntu-24.04')
})

test("restores fallow's parse cache before the unit tests of each shard, the cache that the Fallow workflow keeps where it runs dead-code, under one key, so that fallow suppressions in fallow-config.test.ts parses only the files a change touched", () => {
  // Arrange
  const unitSteps = jobOf('test.yml', 'unit').steps
  const deadCodeSteps = jobOf('fallow.yml', 'dead-code').steps

  // Act
  const restoreAt = unitSteps.findIndex((step) =>
    step.uses?.startsWith('actions/cache/restore@'),
  )
  const testsAt = unitSteps.findIndex((step) =>
    step.run?.startsWith('pnpm test:unit'),
  )
  const keepAt = deadCodeSteps.findIndex((step) =>
    step.uses?.startsWith('actions/cache@'),
  )
  const deadCodeAt = deadCodeSteps.findIndex(
    (step) => step.run === 'pnpm dead-code',
  )

  // Assert
  expect(unitSteps[restoreAt]?.with).toEqual({
    path: '.fallow',
    key: "fallow-parse-${{ runner.os }}-${{ hashFiles('pnpm-lock.yaml') }}-${{ github.sha }}",
    'restore-keys':
      "fallow-parse-${{ runner.os }}-${{ hashFiles('pnpm-lock.yaml') }}-\n",
  })
  expect(deadCodeSteps[keepAt]?.with).toEqual(unitSteps[restoreAt]?.with)
  expect(restoreAt).toBeGreaterThan(-1)
  expect(restoreAt).toBeLessThan(testsAt)
  expect(keepAt).toBeGreaterThan(-1)
  expect(keepAt).toBeLessThan(deadCodeAt)
})

test('keeps the blob of every shard and merges them: one upload for each shard, one download of all of them, and a merge job that needs the shards and writes the one coverage file', () => {
  // Arrange
  const workflow = readWorkflow('test.yml')
  const unitJob = jobOf('test.yml', 'unit')
  const mergeJob = jobOf('test.yml', 'merge')

  // Act
  const uploads = unitJob.steps.filter((step) =>
    step.uses?.startsWith('actions/upload-artifact@'),
  )
  const downloads = mergeJob.steps.filter((step) =>
    step.uses?.startsWith('actions/download-artifact@'),
  )

  // Assert
  expect(uploads.map((step) => step.with?.name)).toEqual([
    'vitest-shard-${{ matrix.shard }}',
  ])
  expect(uploads.map((step) => step.with?.['include-hidden-files'])).toEqual([
    true,
  ])
  expect(mergeJob.needs).toBe('unit')
  expect(downloads.map((step) => step.with)).toEqual([
    {
      pattern: 'vitest-shard-*',
      path: '.vitest',
      'merge-multiple': true,
    },
  ])
  expect(runCommandsOf(mergeJob)).toContainEqual(
    expect.stringContaining('pnpm test:unit --merge-reports'),
  )
  expect(runsOnPullRequestsAndMergeGroupsAlone(workflow)).toBe(true)
})

test('fails the check of the unit tests when a shard did not pass, when a shard’s report is missing, or when a test file did not run exactly once, so that the merged coverage is never made of fewer tests than the suite has', () => {
  // Arrange
  const mergeJob = readWorkflow('test.yml').jobs.merge
  const steps = mergeJob?.steps ?? []

  // Act
  const guardOfTheShards = steps.find(
    (step) => step.if === "${{ needs.unit.result != 'success' }}",
  )
  const scripts = runCommandsOf(mergeJob)
  const checkOfTheReports = scripts.find((script) =>
    script.includes('reports=(.vitest/blob/blob-*.json)'),
  )
  const checkOfTheFiles = scripts.find((script) =>
    script.includes('vitest list --filesOnly'),
  )

  // Assert
  expect(mergeJob?.if).toBe('${{ !cancelled() }}')
  expect(guardOfTheShards?.run).toContain('exit 1')
  expect(checkOfTheReports).toContain('-ne "$total"')
  expect(checkOfTheFiles).toContain('new Set(files).size')
  expect(checkOfTheFiles).toContain('-ne "$ran"')
})

test('runs lint, type check and unit tests with V8 coverage as the jobs of CI, and keeps the Playwright tests, the lens snapshot test among them, as a suite that pnpm test:e2e builds the site for and runs', () => {
  // Arrange
  const scripts = packageScripts()
  const lens = readFileSync('tests/site/lens.spec.ts', 'utf8')

  // Act
  const commandsByWorkflow = {
    lint: runCommandsOf(readWorkflow('lint.yml').jobs.lint),
    typecheck: runCommandsOf(readWorkflow('typecheck.yml').jobs.typecheck),
    unit: runCommandsOf(readWorkflow('test.yml').jobs.unit),
    merge: runCommandsOf(readWorkflow('test.yml').jobs.merge),
  }

  // Assert
  expect(commandsByWorkflow.lint).toEqual(['pnpm lint'])
  expect(commandsByWorkflow.typecheck).toEqual(['pnpm typecheck'])
  expect(commandsByWorkflow.unit).toEqual([
    'pnpm test:unit --shard="$SHARD" --reporter=default --reporter=blob',
  ])
  expect(commandsByWorkflow.merge).toContainEqual(
    expect.stringContaining('pnpm test:unit --merge-reports'),
  )
  expect(scripts['build:e2e']).toBe(
    'pnpm build:hosted && SITE_URL= VERCEL= pnpm build',
  )
  expect(scripts['test:e2e']).toBe('pnpm build:e2e && pnpm test:e2e:built')
  expect(scripts['test:e2e:built']).toBe('jiti scripts/qa/run-e2e.ts')
  expect(scripts['test:unit']).toBe('vitest run --coverage')
  // The lens test, which compares each specimen's accessibility tree with its committed one, is in the suite's folder
  expect(playwrightConfig.testDir).toBe('./tests/site')
  expect(lens).toContain('compareAccessibilityTree')
})

test('takes every project of the config in a whole run of the suite, each once and with a report folder of its own, so that the local run never goes back to one report of the five projects, which is too large to write (#1152)', () => {
  // Arrange
  const projects = (playwrightConfig.projects ?? []).map(({ name }) => name)

  // Act
  const wholeRun = e2eRunsOf([])
  const reportFolders = wholeRun.map(
    ({ env }) => env.PLAYWRIGHT_HTML_OUTPUT_DIR,
  )

  // Assert
  expect(wholeRun.map(({ name }) => name)).toEqual(projects)
  expect(new Set(reportFolders).size).toBe(5)
})

test('the lens, the keyboard, the flows and the widths are tested on the one build, which the suite serves on a port of its own', () => {
  // Arrange
  const specsOnTheBuild = [
    'decision-page.spec.ts',
    'entry-page.spec.ts',
    'layout.spec.ts',
    'lens.spec.ts',
    'stage-keyboard.spec.ts',
  ]

  // Act
  const suiteFolder = playwrightConfig.testDir ?? ''
  const projects = playwrightConfig.projects ?? []
  const places = {
    suiteFolder,
    projects: projects.map((project) => project.name),
    server: String(playwrightConfig.use?.baseURL),
    specsInTheSuiteFolder: specsOnTheBuild.filter((spec) =>
      existsSync(join(suiteFolder, spec)),
    ),
  }

  // Assert
  expect(places).toEqual({
    suiteFolder: './tests/site',
    projects: ['chromium', 'firefox', 'webkit', 'iphone', 'ipad'],
    server: 'http://127.0.0.1:8821',
    specsInTheSuiteFolder: [
      'decision-page.spec.ts',
      'entry-page.spec.ts',
      'layout.spec.ts',
      'lens.spec.ts',
      'stage-keyboard.spec.ts',
    ],
  })
})

test('launches the Chromium project headless and with no channel, in the config and in every file of the suite, so that no run of the suite opens a window on the machine that runs it', () => {
  // Arrange
  const chromiumProject = (playwrightConfig.projects ?? []).find(
    (project) => project.name === 'chromium',
  )
  const suiteFiles = readdirSync('tests/site', { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.ts'))
  const opensAFullChromium = /\bheadless\s*:\s*false\b|\bchannel\s*:\s*['"`]/u

  // Act
  const launchSettings = {
    channelOfTheSuite: playwrightConfig.use?.channel,
    headlessOfTheSuite: playwrightConfig.use?.headless,
    channelOfTheProject: chromiumProject?.use?.channel,
    headlessOfTheProject: chromiumProject?.use?.headless,
    headlessAtLaunch: chromiumProject?.use?.launchOptions?.headless,
  }
  const filesThatOpenAFullChromium = suiteFiles.filter((file) =>
    opensAFullChromium.test(readFileSync(join('tests/site', file), 'utf8')),
  )

  // Assert: nothing is set, so every launch takes Playwright's default, headless with no channel
  expect(launchSettings).toStrictEqual({
    channelOfTheSuite: undefined,
    headlessOfTheSuite: undefined,
    channelOfTheProject: undefined,
    headlessOfTheProject: undefined,
    headlessAtLaunch: undefined,
  })
  expect(suiteFiles.length).toBeGreaterThan(200)
  expect(filesThatOpenAFullChromium).toEqual([])
  // The pattern finds a headed launch and a channel the way a spec would write them, and no colour's channel
  expect(
    [
      'await chromium.launch({ headless: false })',
      "test.use({ channel: 'chrome' })",
      'const linear = (channel: number): number => value',
    ].map((line) => opensAFullChromium.test(line)),
  ).toEqual([true, true, false])
})

test("stops a browser's install that runs past its own limit in every job that installs one (10 minutes, 30 for Walk's three browsers, each past the slowest install that passed), and keeps it out of the time the tests have: the tests' step has a limit of its own, and the job's is the two and a little for the rest, so that a slow download of the browser's system packages fails its own step and no longer calls off a job with its tests half run (#717)", () => {
  // Arrange
  const jobsThatInstallABrowser = [
    { file: 'walk.yml', job: 'walk', tests: 'Walk' },
    {
      file: 'page-qa.yml',
      job: 'pages',
      tests: 'Open the pages of the build',
    },
  ]

  // Act
  const limits = jobsThatInstallABrowser.map(({ file, job, tests }) => {
    const theJob = readWorkflow(file).jobs[job]
    const steps = flattenSteps(theJob?.steps ?? [])
    return {
      job: `${file}: ${job}`,
      install: steps.find((step) =>
        (step.run ?? '').includes('playwright install --with-deps'),
      )?.['timeout-minutes'],
      tests: steps.find((step) => step.name === tests)?.['timeout-minutes'],
      whole: theJob?.['timeout-minutes'],
    }
  })

  // Assert: Walk gives its walk 20 minutes after the install's limit and 2 more for setting up, the checkout, Prepare and
  // the reports; Page QA's pages share the job's 45 minutes with the install, which leaves them 33 at least
  expect(limits).toEqual([
    { job: 'walk.yml: walk', install: 30, tests: 20, whole: 52 },
    {
      job: 'page-qa.yml: pages',
      install: 10,
      tests: undefined,
      whole: 45,
    },
  ])
})

test("counts a pull request's jobs, 26, well under the 60 that the account runs at once on GitHub Team for every project of the organisation, so that a job added to a workflow shows here before it holds the runners of another project", () => {
  // Arrange
  const workflowsOfAPullRequest = readdirSync('.github/workflows').filter(
    (file) => runsOnPullRequestsToMain(readWorkflow(file)),
  )

  // Act
  const jobsOfAPullRequest = workflowsOfAPullRequest
    .flatMap((file) => Object.values(readWorkflow(file).jobs))
    .reduce(
      (count, job) =>
        count +
        (job.strategy?.matrix === undefined
          ? 1
          : matrixCombinationsOf(job.strategy.matrix).length),
      0,
    )
  // Assert
  expect(jobsOfAPullRequest).toBe(26)
})

/**
 * Loads `playwright.config.ts` anew under an environment, as Playwright loads it on a runner or on a developer's
 * machine, and reads the number of workers it gives.
 *
 * @param environment - `CI` and `E2E_WORKERS` as the run sets them; a value left undefined is unset.
 * @returns The config's `workers`.
 */
async function workersOfTheConfigUnder(environment: {
  readonly CI: string | undefined
  readonly E2E_WORKERS: string | undefined
}): Promise<unknown> {
  vi.stubEnv('CI', environment.CI)
  vi.stubEnv('E2E_WORKERS', environment.E2E_WORKERS)
  vi.resetModules()
  try {
    const { default: config } = await import('../../../playwright.config.ts')
    return config.workers
  } finally {
    vi.unstubAllEnvs()
  }
}

test("gives the end-to-end suite three quarters of a developer's machine's cores, past which the release Mac's heavy tests ran past their own limits (#1110), half the cores where CI is set, and the number that E2E_WORKERS names where it is set", async () => {
  // Arrange
  const developersMachine = { CI: undefined, E2E_WORKERS: undefined }
  const runner = { CI: 'true', E2E_WORKERS: undefined }
  const namedByHand = { CI: undefined, E2E_WORKERS: '2' }

  // Act: one after the other, since the environment is the process's own
  const onADevelopersMachine = await workersOfTheConfigUnder(developersMachine)
  const onARunner = await workersOfTheConfigUnder(runner)
  const whereTheRunNamesThem = await workersOfTheConfigUnder(namedByHand)

  // Assert
  expect(onADevelopersMachine).toBe('75%')
  expect(onARunner).toBe('50%')
  // A number, not the string '2': Playwright takes a string only as a share of the cores
  expect(whereTheRunNamesThem).toBe(2)
})

test('pins every action of every workflow to a full commit with its version in a comment, gives the walk workflow read-only permissions and a concurrency group, and never lets its checkout keep the token', () => {
  // Arrange
  const files = [
    ...readdirSync('.github/workflows').map(
      (file) => `.github/workflows/${file}`,
    ),
    '.github/actions/prepare/action.yml',
  ]
  const usesLines = files.flatMap((file) =>
    readFileSync(file, 'utf8')
      .split('\n')
      .filter((line) => /\buses:/u.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  )

  // Act
  const unpinned = usesLines.filter(
    (line) =>
      !/uses: (\.\/\S+|[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+(\.\d+)*)$/u.test(
        line,
      ),
  )
  const walk = readWorkflow('walk.yml')
  const checkouts = Object.values(walk.jobs).flatMap((job) =>
    job.steps.filter((step) => step.uses?.startsWith('actions/checkout@')),
  )

  // Assert
  expect(usesLines.length).toBeGreaterThan(20)
  expect(unpinned).toEqual([])
  expect(walk.permissions).toEqual({ contents: 'read' })
  expect(walk.concurrency?.group).toBe(
    'walk-${{ github.event_name }}-${{ github.ref }}',
  )
  expect(checkouts.map((step) => step.with?.['persist-credentials'])).toEqual([
    false,
  ])
})

test('leaves out of firefox, webkit, iphone and ipad only the specs that Chromium alone can run, so that no spec is bound away without a change to this list', () => {
  // Arrange
  const projects = playwrightConfig.projects ?? []

  // Act
  const ignoredBy = Object.fromEntries(
    projects.map((project) => [project.name, project.testIgnore ?? []]),
  )

  // Assert
  expect(CHROMIUM_ONLY_SPECS.map(({ spec }) => spec)).toEqual([
    'stills.spec.ts',
    'touch-laptop.spec.ts',
    'lens.spec.ts',
    'touch-tablet.spec.ts',
  ])
  expect(CHROMIUM_ONLY_SPECS.every(({ reason }) => reason.length > 20)).toBe(
    true,
  )
  expect(ignoredBy).toEqual({
    chromium: [],
    firefox: [
      '**/stills.spec.ts',
      '**/touch-laptop.spec.ts',
      '**/lens.spec.ts',
      '**/touch-tablet.spec.ts',
    ],
    webkit: [
      '**/stills.spec.ts',
      '**/touch-laptop.spec.ts',
      '**/lens.spec.ts',
      '**/touch-tablet.spec.ts',
    ],
    iphone: [
      '**/stills.spec.ts',
      '**/touch-laptop.spec.ts',
      '**/lens.spec.ts',
      '**/touch-tablet.spec.ts',
    ],
    ipad: [
      '**/stills.spec.ts',
      '**/touch-laptop.spec.ts',
      '**/lens.spec.ts',
      '**/touch-tablet.spec.ts',
    ],
  })
})

test('has every pull request run the quick gates: lint, types, unit tests with coverage, the four fallow checks and fallow audit', () => {
  // Arrange
  const gates = [
    { file: 'lint.yml', command: 'pnpm lint' },
    { file: 'typecheck.yml', command: 'pnpm typecheck' },
    { file: 'test.yml', command: 'pnpm test:unit --shard' },
    { file: 'test.yml', command: 'pnpm test:unit --merge-reports' },
    { file: 'fallow.yml', command: 'pnpm dead-code' },
    { file: 'fallow.yml', command: 'pnpm dupes' },
    { file: 'fallow.yml', command: 'pnpm architecture' },
    { file: 'test.yml', command: 'pnpm health' },
    { file: 'fallow.yml', command: 'pnpm exec fallow audit' },
  ]

  // Act
  const gatesWithoutAPullRequestRun = gates
    .filter(({ file, command }) => {
      const workflow = readWorkflow(file)
      const commands = Object.values(workflow.jobs).flatMap(runCommandsOf)
      return !(
        workflow.on.pull_request?.branches?.includes('main') === true &&
        commands.some((run) => run.includes(command))
      )
    })
    .map(({ file, command }) => `${file}: ${command}`)

  // Assert
  expect(gatesWithoutAPullRequestRun).toEqual([])
})

test('runs the walker on every pull request to main, on every merge group and on demand, and on no push, so that what it finds holds the pull request and never shows first on main', () => {
  // Arrange
  const walk = readWorkflow('walk.yml')

  // Act
  const whenItRuns = {
    runsTheWalker: Object.values(walk.jobs)
      .flatMap(runCommandsOf)
      .some((run) =>
        run.includes('playwright test --config playwright.walk.config.ts'),
      ),
    onEveryPullRequestToMain: runsOnPullRequestsToMain(walk),
    onEveryMergeGroup: walk.on.merge_group?.branches?.includes('main') === true,
    onAPush: walk.on.push !== undefined,
    onDemand: 'workflow_dispatch' in walk.on,
  }

  // Assert
  expect(whenItRuns).toEqual({
    runsTheWalker: true,
    onEveryPullRequestToMain: true,
    onEveryMergeGroup: true,
    onAPush: false,
    onDemand: true,
  })
})

test("gives each kind of run of every workflow with a required check, and of Page QA, a concurrency group of its own: a newer run of one pull request, of one merge group, of the schedule or by hand calls off the older run of that kind, and no run of one kind calls off a run of another (issue #619: a merge called off a daily run; #625: a merge group must not call off a pull request's run or another group's)", () => {
  // Arrange
  const mergeGroupOf7 =
    'refs/heads/gh-readonly-queue/main/pr-7-' + 'a'.repeat(40)
  const mergeGroupOf8 =
    'refs/heads/gh-readonly-queue/main/pr-8-' + 'b'.repeat(40)
  const quickKinds = {
    'pull request 7': [
      runOf('pull_request', 'refs/pull/7/merge', 3),
      runOf('pull_request', 'refs/pull/7/merge', 4),
    ],
    'pull request 8': [
      runOf('pull_request', 'refs/pull/8/merge', 5),
      runOf('pull_request', 'refs/pull/8/merge', 6),
    ],
    'the merge group of 7': [
      runOf('merge_group', mergeGroupOf7, 11),
      runOf('merge_group', mergeGroupOf7, 12),
    ],
    'the merge group of 8': [
      runOf('merge_group', mergeGroupOf8, 13),
      runOf('merge_group', mergeGroupOf8, 14),
    ],
  }
  const kindsOfEachWorkflow = {
    'build.yml': quickKinds,
    // Fallow runs on a schedule as well, which keeps main's caches warm (#728)
    'fallow.yml': {
      ...quickKinds,
      'the schedule': [
        runOf('schedule', 'refs/heads/main', 7),
        runOf('schedule', 'refs/heads/main', 8),
      ],
    },
    'format.yml': quickKinds,
    'lint.yml': quickKinds,
    'test.yml': quickKinds,
    'typecheck.yml': quickKinds,
    'walk.yml': {
      'pull request 7': [
        runOf('pull_request', 'refs/pull/7/merge', 3),
        runOf('pull_request', 'refs/pull/7/merge', 4),
      ],
      'pull request 8': [
        runOf('pull_request', 'refs/pull/8/merge', 5),
        runOf('pull_request', 'refs/pull/8/merge', 6),
      ],
      'the merge group of 7': [
        runOf('merge_group', mergeGroupOf7, 11),
        runOf('merge_group', mergeGroupOf7, 12),
      ],
      'the merge group of 8': [
        runOf('merge_group', mergeGroupOf8, 13),
        runOf('merge_group', mergeGroupOf8, 14),
      ],
      'a run by hand': [
        runOf('workflow_dispatch', 'refs/heads/main', 9),
        runOf('workflow_dispatch', 'refs/heads/main', 10),
      ],
    },
    'page-qa.yml': {
      'the schedule': [
        runOf('schedule', 'refs/heads/main', 7),
        runOf('schedule', 'refs/heads/main', 8),
      ],
      'a run by hand': [
        runOf('workflow_dispatch', 'refs/heads/main', 9),
        runOf('workflow_dispatch', 'refs/heads/main', 10),
      ],
    },
  }

  // Act
  const groupsOfEachWorkflow = Object.entries(kindsOfEachWorkflow).map(
    ([file, kinds]) => {
      const workflow = readWorkflow(file)
      const groupsOfEachKind = Object.entries(kinds).map(([kind, runs]) => ({
        kind,
        groups: runs.map((run) => concurrencyGroupOf(workflow, run)),
      }))
      return {
        file,
        cancelsAnOlderRunInProgress:
          workflow.concurrency?.['cancel-in-progress'],
        // Whether the newer run of a kind lands in the older run's group, and so calls it off
        newerRunCallsOffTheOlder: Object.fromEntries(
          groupsOfEachKind.map(({ kind, groups }) => [
            kind,
            new Set(groups).size === 1,
          ]),
        ),
        // Every group that runs of two kinds would share
        groupsSharedByTwoKinds: groupsOfEachKind.flatMap(({ kind, groups }) =>
          groupsOfEachKind
            .filter((other) => other.kind !== kind)
            .flatMap((other) =>
              groups.filter((group) => other.groups.includes(group)),
            ),
        ),
      }
    },
  )

  // Assert
  expect(groupsOfEachWorkflow).toEqual([
    {
      file: 'build.yml',
      cancelsAnOlderRunInProgress: true,
      newerRunCallsOffTheOlder: {
        'pull request 7': true,
        'pull request 8': true,
        'the merge group of 7': true,
        'the merge group of 8': true,
      },
      groupsSharedByTwoKinds: [],
    },
    {
      file: 'fallow.yml',
      cancelsAnOlderRunInProgress: true,
      newerRunCallsOffTheOlder: {
        'pull request 7': true,
        'pull request 8': true,
        'the merge group of 7': true,
        'the merge group of 8': true,
        'the schedule': true,
      },
      groupsSharedByTwoKinds: [],
    },
    {
      file: 'format.yml',
      cancelsAnOlderRunInProgress: true,
      newerRunCallsOffTheOlder: {
        'pull request 7': true,
        'pull request 8': true,
        'the merge group of 7': true,
        'the merge group of 8': true,
      },
      groupsSharedByTwoKinds: [],
    },
    {
      file: 'lint.yml',
      cancelsAnOlderRunInProgress: true,
      newerRunCallsOffTheOlder: {
        'pull request 7': true,
        'pull request 8': true,
        'the merge group of 7': true,
        'the merge group of 8': true,
      },
      groupsSharedByTwoKinds: [],
    },
    {
      file: 'test.yml',
      cancelsAnOlderRunInProgress: true,
      newerRunCallsOffTheOlder: {
        'pull request 7': true,
        'pull request 8': true,
        'the merge group of 7': true,
        'the merge group of 8': true,
      },
      groupsSharedByTwoKinds: [],
    },
    {
      file: 'typecheck.yml',
      cancelsAnOlderRunInProgress: true,
      newerRunCallsOffTheOlder: {
        'pull request 7': true,
        'pull request 8': true,
        'the merge group of 7': true,
        'the merge group of 8': true,
      },
      groupsSharedByTwoKinds: [],
    },
    {
      file: 'walk.yml',
      cancelsAnOlderRunInProgress: true,
      newerRunCallsOffTheOlder: {
        'pull request 7': true,
        'pull request 8': true,
        'the merge group of 7': true,
        'the merge group of 8': true,
        'a run by hand': true,
      },
      groupsSharedByTwoKinds: [],
    },
    // A newer run by hand (before a version, on a newer commit of the round) calls off an older one, and the schedule
    // calls off no run by hand
    {
      file: 'page-qa.yml',
      cancelsAnOlderRunInProgress: true,
      newerRunCallsOffTheOlder: {
        'the schedule': true,
        'a run by hand': true,
      },
      groupsSharedByTwoKinds: [],
    },
  ])
})

test("runs no workflow on a push to main: a commit reaches main only as the head of a merge group, whose runs tested that very commit, so a push would test it twice and draw every flaky test a second time; Fallow runs on a daily schedule instead, which keeps main's parse cache and similar-code vectors fresh, since only a push, a schedule or a run by hand may write a cache in main's scope (#728)", () => {
  // Arrange
  const workflows = readdirSync('.github/workflows').map((file) => ({
    file,
    workflow: readWorkflow(file),
  }))
  const fallow = readWorkflow('fallow.yml')

  // Act
  const onAPush = workflows
    .filter(({ workflow }) => workflow.on.push !== undefined)
    .map(({ file }) => file)
  const onMergeGroups = workflows
    .filter(({ workflow }) => workflow.on.merge_group !== undefined)
    .map(({ file }) => file)
  const cacheSteps = Object.entries(fallow.jobs).flatMap(([jobId, job]) =>
    job.steps
      .filter((step) => step.uses?.startsWith('actions/cache@'))
      .map((step) => ({ jobId, condition: job.if, path: step.with?.path })),
  )

  // Assert
  expect(onAPush).toEqual([])
  expect(onMergeGroups).toEqual([
    'build.yml',
    'fallow.yml',
    'format.yml',
    'lint.yml',
    'test.yml',
    'typecheck.yml',
    'walk.yml',
  ])
  expect(fallow.on.schedule?.map(({ cron }) => cron)).toEqual(['0 2 * * *'])
  // The two jobs that keep a cache run on the schedule: dead-code on every event, analyses on every one but a merge group
  expect(cacheSteps).toEqual([
    { jobId: 'dead-code', condition: undefined, path: '.fallow' },
    {
      jobId: 'analyses',
      condition: "github.event_name != 'merge_group'",
      path: '${{ runner.temp }}/fallow-similar-code/vectors',
    },
  ])
})

test('lists the checks of the branch rule of main in README.md, each the name of exactly one job of the workflows a pull request runs, so that no required check waits for ever for a job that was renamed and none means two jobs', () => {
  // Arrange
  const readme = readFileSync('README.md', 'utf8')
  const workflowsOfAPullRequest = readdirSync('.github/workflows')
    .map(readWorkflow)
    .filter(runsOnPullRequestsToMain)

  // Act
  const inTheReadme = requiredChecksIn(readme, '## The branch rule of main')
  const checksOfAPullRequest = workflowsOfAPullRequest.flatMap((workflow) =>
    Object.entries(workflow.jobs).flatMap(([jobId, job]) =>
      checkNamesOf(jobId, job),
    ),
  )
  const jobsEachNameNames = inTheReadme.map((name) => [
    name,
    checksOfAPullRequest.filter((check) => check === name).length,
  ])

  // Assert
  expect(inTheReadme).toEqual([
    'Build',
    'Search proof',
    'TypeCheck',
    'Lint',
    'Format',
    'Unit tests',
    'Fallow dupes',
    'Fallow dead-code',
    'Fallow architecture',
    'Walk (1/2)',
    'Walk (2/2)',
  ])
  expect(jobsEachNameNames).toEqual([
    ['Build', 1],
    ['Search proof', 1],
    ['TypeCheck', 1],
    ['Lint', 1],
    ['Format', 1],
    ['Unit tests', 1],
    ['Fallow dupes', 1],
    ['Fallow dead-code', 1],
    ['Fallow architecture', 1],
    ['Walk (1/2)', 1],
    ['Walk (2/2)', 1],
  ])
})

test('leaves no job of a pull request outside the branch rule of main: each is a required check, a job that a required check needs and fails without, or a report-only job, and no required check is a job that its own condition could skip, which GitHub would count as green', () => {
  // Arrange
  const required = new Set(
    requiredChecksIn(
      readFileSync('README.md', 'utf8'),
      '## The branch rule of main',
    ),
  )
  const workflowsOfAPullRequest = readdirSync('.github/workflows')
    .map((file) => ({ file, workflow: readWorkflow(file) }))
    .filter(({ workflow }) => runsOnPullRequestsToMain(workflow))

  // Act
  const jobsOfAPullRequest = workflowsOfAPullRequest.flatMap(
    ({ file, workflow }) => {
      const jobs = Object.entries(workflow.jobs)
      const requiredIds = new Set(
        jobs
          .filter(([jobId, job]) =>
            checkNamesOf(jobId, job).every((name) => required.has(name)),
          )
          .map(([jobId]) => jobId),
      )
      const neededByARequiredJob = new Set(
        jobs
          .filter(([jobId]) => requiredIds.has(jobId))
          .flatMap(([, job]) => [job.needs ?? []].flat()),
      )
      return jobs.map(([jobId, job]) => ({
        name: `${file}: ${jobId}`,
        job,
        place: placeInTheBranchRule(
          jobId,
          job,
          requiredIds,
          neededByARequiredJob,
        ),
        // The jobs a job stands for: what it needs that the rule does not require on its own
        standsFor: [job.needs ?? []]
          .flat()
          .filter((need) => !requiredIds.has(need)),
      }))
    },
  )
  const requiredJobs = jobsOfAPullRequest.filter(
    ({ place }) => place === 'required',
  )
  // A required job that its condition skips reports success; only a cancelled run's cancellation is let through, and a
  // cancelled run ends such a job as cancelled, which is no green
  const requiredJobsTheirConditionCouldSkip = requiredJobs
    .filter(
      ({ job }) => job.if !== undefined && job.if !== '${{ !cancelled() }}',
    )
    .map(({ name }) => name)
  const requiredJobsThatPassWhenAJobTheyStandForFailed = requiredJobs
    .filter(
      ({ job, standsFor }) =>
        standsFor.length > 0 && !job.steps.some(failsWhenANeedDidNotPass),
    )
    .map(({ name }) => name)

  // Assert
  expect(
    jobsOfAPullRequest.map(({ name, place }) => `${name}: ${place}`),
  ).toEqual([
    'build.yml: build: required',
    'build.yml: search-proof: required',
    'fallow.yml: dupes: required',
    'fallow.yml: dead-code: required',
    'fallow.yml: architecture: required',
    'fallow.yml: analyses: report only',
    'format.yml: format: required',
    'lint.yml: lint: required',
    'test.yml: unit: needed by a required job',
    'test.yml: merge: required',
    'typecheck.yml: typecheck: required',
    'walk.yml: walk: required',
  ])
  expect(requiredJobsTheirConditionCouldSkip).toEqual([])
  expect(requiredJobsThatPassWhenAJobTheyStandForFailed).toEqual([])
})

test('runs every workflow that holds a required check of main on the merge groups of the merge queue as well as on pull requests, and lets no job a required check stands on tell a merge group from a pull request, so that the group of a queued pull request reports every required check and none waits for ever (#625)', () => {
  // Arrange
  const required = new Set(
    requiredChecksIn(
      readFileSync('README.md', 'utf8'),
      '## The branch rule of main',
    ),
  )
  const workflowsOfAPullRequest = readdirSync('.github/workflows')
    .map((file) => ({ file, workflow: readWorkflow(file) }))
    .filter(({ workflow }) => runsOnPullRequestsToMain(workflow))

  // Act
  const workflowsWithARequiredCheck = workflowsOfAPullRequest.filter(
    ({ workflow }) =>
      Object.entries(workflow.jobs).some(([jobId, job]) =>
        checkNamesOf(jobId, job).some((name) => required.has(name)),
      ),
  )
  const mergeGroupTriggers = workflowsWithARequiredCheck.map(
    ({ file, workflow }) => ({ file, mergeGroup: workflow.on.merge_group }),
  )
  // A job that judges something runs alike for a pull request and a merge group when its condition names neither event
  const jobsThatTellTheTwoApart = workflowsWithARequiredCheck.flatMap(
    ({ file, workflow }) =>
      Object.entries(workflow.jobs)
        .filter(
          ([, job]) =>
            job['continue-on-error'] !== true &&
            /pull_request|merge_group/u.test(job.if ?? ''),
        )
        .map(([jobId]) => `${file}: ${jobId}`),
  )

  // Assert
  expect(mergeGroupTriggers).toEqual(
    [
      'build.yml',
      'fallow.yml',
      'format.yml',
      'lint.yml',
      'test.yml',
      'typecheck.yml',
      'walk.yml',
    ].map((file) => ({
      file,
      mergeGroup: { types: ['checks_requested'], branches: ['main'] },
    })),
  )
  expect(jobsThatTellTheTwoApart).toEqual([])
})

/**
 * Says whether Vercel deploys a push to a branch under the `git.deploymentEnabled` of `vercel.json`, by the rule its
 * documentation gives ("Git Configuration"): each key is a minimatch pattern, a branch that matches no key is deployed,
 * and a branch that matches several keys is deployed when at least one of them is `true`. Node's `path.matchesGlob`
 * matches with the glob code Node took from minimatch.
 *
 * @param rules - The keys and values of `git.deploymentEnabled`.
 * @param branch - The branch's name.
 * @returns Whether Vercel deploys a push to the branch.
 */
function vercelDeploys(
  rules: Readonly<Record<string, boolean>>,
  branch: string,
): boolean {
  const matched = Object.entries(rules).filter(([pattern]) =>
    matchesGlob(branch, pattern),
  )
  // No rule names the branch: Vercel's default deploys it; else one rule of `true` is enough
  return matched.length === 0 || matched.some(([, isEnabled]) => isEnabled)
}

test("lets Vercel deploy main alone: production keeps its build, and no push to another branch, the merge queue's among them, builds a preview that nobody opens (#793, #699)", () => {
  // Arrange
  const hostFile: {
    readonly git?: {
      readonly deploymentEnabled?: Readonly<Record<string, boolean>>
    }
  } = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const rules = hostFile.git?.deploymentEnabled ?? {}
  const branches = [
    'main',
    'fix/fewer-vercel-builds-and-requests',
    'gh-readonly-queue/main/pr-794-2bb27f134cebab8ed7051ac4c660995978fa0b89',
    'diag/e2e-shards',
    'release',
    'main-backup',
  ]

  // Act
  const deployed = branches.filter((branch) => vercelDeploys(rules, branch))

  // Assert
  expect(rules).toEqual({ main: true, '**': false })
  expect(deployed).toEqual(['main'])
})

test('reads a branch as deployed by Vercel when no rule names it or one rule of true does, and as not deployed when only rules of false name it, as Vercel documents a branch that matches several rules', () => {
  // Arrange
  const rules = { 'experiment-*': false, '*-dev': true }

  // Act
  const deployed = [
    'experiment-my-branch-dev',
    'experiment-one',
    'feature',
  ].map((branch) => vercelDeploys(rules, branch))

  // Assert
  expect(deployed).toEqual([true, false, true])
})

test("checks out the whole history of main in every shard of the unit tests, which the test of the variants' added days reads and which fails in a shallow clone (DW1309, #553)", () => {
  // Arrange
  const unitJob = jobOf('test.yml', 'unit')

  // Act
  const checkouts = unitJob.steps.filter((step) =>
    step.uses?.startsWith('actions/checkout@'),
  )

  // Assert
  expect(checkouts.map((step) => step.with)).toEqual([
    { 'persist-credentials': false, 'fetch-depth': 0 },
  ])
  expect(existsSync('scripts/content/check-variant-days.test.ts')).toBe(true)
})

test('keeps what names the cause of a failed Walk test: the walker keeps the trace of a test that failed beside its error context, and each half of the Walk job uploads them as an artifact of its own for 7 days when its walk failed (#721)', () => {
  // Arrange
  const steps = flattenSteps(readWorkflow('walk.yml').jobs.walk?.steps ?? [])

  // Act
  const walkIndex = steps.findIndex((step) => step.name === 'Walk')
  const upload = steps.find((step) =>
    step.uses?.startsWith('actions/upload-artifact@'),
  )

  // Assert: the trace lands in the walker's output folder, which also holds each failed test's error-context.md
  expect(walkConfig.use?.trace).toBe('retain-on-failure')
  expect(walkConfig.outputDir).toBe('./test-results/walk')
  expect(upload).toEqual({
    name: 'Keep the results of a failed walk',
    if: '${{ failure() }}',
    uses: 'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9',
    with: {
      name: 'walk-results-${{ matrix.shard }}',
      path: 'test-results/walk/',
      'if-no-files-found': 'ignore',
      'retention-days': 7,
    },
  })
  // The upload comes after the walk, so that it holds what the walk wrote
  expect(steps.indexOf(upload ?? {})).toBeGreaterThan(walkIndex)
  expect(walkIndex).toBeGreaterThan(-1)
})

test('installs the browsers beside the build in the Walk job: one parallel group of the install and the build, then the step that runs the walker, so that the download does not wait for the build or the build for the download', () => {
  // Arrange
  const scripts = packageScripts()
  const steps = readWorkflow('walk.yml').jobs.walk?.steps ?? []

  // Act
  const index = steps.findIndex((step) => step.parallel !== undefined)
  const group = steps[index]?.parallel ?? []
  const walkJob = {
    installsBrowsers: group.some((step) =>
      (step.run ?? '').includes('playwright install --with-deps'),
    ),
    builds: group.some((step) => step.run === 'pnpm build:walk'),
    walksAfterTheGroup: steps
      .slice(index + 1)
      .some((step) => (step.run ?? '').includes('playwright test')),
  }

  // Assert
  expect(walkJob).toEqual({
    installsBrowsers: true,
    builds: true,
    walksAfterTheGroup: true,
  })
  // A local run makes the same builds, then runs the same tests
  expect(scripts['build:e2e']).toBe(
    'pnpm build:hosted && SITE_URL= VERCEL= pnpm build',
  )
  expect(scripts['build:walk']).toBe('SITE_URL= VERCEL= pnpm build')
  expect(scripts.walk).toBe(
    'pnpm build:walk && WALK_PORT= playwright test --config playwright.walk.config.ts',
  )
})

test("leaves out every apt list but Ubuntu's own and sets apt's limits for a download that sends nothing right before each install of a browser with its system libraries, tries a failed install again whole, update included, up to three times, stops each try but the last at 150 s, and stops with pkill, as root, the apt-get that a stopped try leaves, so that a host the install takes nothing from cannot fail it, a missed list of Ubuntu's archive is fetched again and a try whose download crawls makes way for the next (#750: packages.microsoft.com answered 403, and an update fetched no list of Ubuntu's; #1005: a try fetched its packages at 60 kB/s for the step's whole 10 minutes)", () => {
  // Arrange
  const files = readdirSync('.github/workflows').filter((file) =>
    file.endsWith('.yml'),
  )

  // Act
  const installs = files.flatMap((file) =>
    Object.entries(readWorkflow(file).jobs).flatMap(([name, job]) => {
      const steps = flattenSteps(job.steps)
      return steps.flatMap((step, index) =>
        // Each step that installs a browser's system libraries, with the last command the job runs before it
        (step.run ?? '').includes('playwright install --with-deps')
          ? [
              {
                job: `${file}: ${name}`,
                before: steps
                  .slice(0, index)
                  .findLast((earlier) => earlier.run !== undefined)?.run,
                install: step.run,
              },
            ]
          : [],
      )
    }),
  )

  // Assert: each install leaves the other hosts' lists out and sets apt's limits first, stops a try at its own limit, and is
  // tried again whole, update included, once dpkg has finished what a stopped try left
  expect(installs).toEqual([
    {
      job: 'page-qa.yml: pages',
      before:
        "sudo mkdir -p /etc/apt/sources-left-out\nsudo find /etc/apt/sources.list.d -maxdepth 1 -type f ! -name ubuntu.sources -exec mv -t /etc/apt/sources-left-out {} +\nprintf '%s\\n' 'Acquire::http::Timeout \"15\";' 'Acquire::https::Timeout \"15\";' 'Acquire::Retries \"1\";' | sudo tee -a /etc/apt/apt.conf\n",
      install:
        'mkdir -p ~/browser-packages\nfind ~/browser-packages -maxdepth 1 -name \'*.deb\' -exec sudo cp -t /var/cache/apt/archives {} +\nfor try in 1 2 3; do\n  limit=150s\n  [ "$try" != 3 ] || limit=0\n  timeout --verbose --kill-after=10s "$limit" pnpm exec playwright install --with-deps ${{ matrix.engine }} && exit 0\n  status=$?\n  echo "::warning::The install failed on try $try of 3 with exit status $status (124 or 137: stopped at its limit); apt\'s lists: $(ls -l --time-style=full-iso /etc/apt/sources.list.d | tail -n +2 | tr \'\\n\' \';\')"\n  [ "$try" = 3 ] || { sudo pkill -x apt-get || true; sleep 20; sudo dpkg --configure -a || true; }\ndone\nexit 1\n',
    },
    {
      job: 'walk.yml: walk',
      before:
        "sudo mkdir -p /etc/apt/sources-left-out\nsudo find /etc/apt/sources.list.d -maxdepth 1 -type f ! -name ubuntu.sources -exec mv -t /etc/apt/sources-left-out {} +\nprintf '%s\\n' 'Acquire::http::Timeout \"15\";' 'Acquire::https::Timeout \"15\";' 'Acquire::Retries \"1\";' | sudo tee -a /etc/apt/apt.conf\n",
      install:
        'mkdir -p ~/browser-packages\nfind ~/browser-packages -maxdepth 1 -name \'*.deb\' -exec sudo cp -t /var/cache/apt/archives {} +\nfor try in 1 2 3; do\n  limit=150s\n  [ "$try" != 3 ] || limit=0\n  timeout --verbose --kill-after=10s "$limit" pnpm exec playwright install --with-deps chromium firefox webkit && exit 0\n  status=$?\n  echo "::warning::The install failed on try $try of 3 with exit status $status (124 or 137: stopped at its limit); apt\'s lists: $(ls -l --time-style=full-iso /etc/apt/sources.list.d | tail -n +2 | tr \'\\n\' \';\')"\n  [ "$try" = 3 ] || { sudo pkill -x apt-get || true; sleep 20; sudo dpkg --configure -a || true; }\ndone\nexit 1\n',
    },
  ])
})

test("leaves the last try of each install of a browser more than the 150 s that each try before it had: the first two tries, each stopped at 150 s with timeout's 10 s before it kills, and their two pauses of 20 s take 360 s of the step, so that three tries fit the step's limit and a try whose download crawls never takes the whole step; what dpkg's recovery takes after a stop is work the last try would otherwise do (#1005)", () => {
  // Arrange
  const files = readdirSync('.github/workflows').filter((file) =>
    file.endsWith('.yml'),
  )

  // Act
  const budgets = files.flatMap((file) =>
    Object.entries(readWorkflow(file).jobs).flatMap(([name, job]) =>
      flattenSteps(job.steps).flatMap((step) => {
        const script = step.run ?? ''
        // Each step that installs a browser's system libraries, with the seconds its first two tries can take
        if (!script.includes('playwright install --with-deps')) return []
        const tryLimit = Number(/limit=(\d+)s/u.exec(script)?.[1])
        const killAfter = Number(/--kill-after=(\d+)s/u.exec(script)?.[1])
        const pause = Number(/sleep (\d+)/u.exec(script)?.[1])
        const firstTwoTries = 2 * (tryLimit + killAfter) + 2 * pause
        return [
          {
            job: `${file}: ${name}`,
            firstTwoTries,
            leftToTheLastTry:
              (step['timeout-minutes'] ?? 0) * 60 - firstTwoTries,
          },
        ]
      }),
    ),
  )

  // Assert: 240 s are left to the last try of a 10-minute install and 1,440 s to Walk's 30, both more than a try's 150
  expect(budgets).toEqual([
    { job: 'page-qa.yml: pages', firstTwoTries: 360, leftToTheLastTry: 240 },
    { job: 'walk.yml: walk', firstTwoTries: 360, leftToTheLastTry: 1440 },
  ])
})

test("restores the packages of each browser's system libraries from GitHub's cache before every install of a browser with them, and keeps none anew since the E2E workflow, whose daily run kept them, was removed: apt fetches from Ubuntu's archive what the cache lacks (#1050)", () => {
  // Arrange
  const files = readdirSync('.github/workflows').filter((file) =>
    file.endsWith('.yml'),
  )
  const isCacheStep = (step: Step, action: string): boolean =>
    step.uses?.startsWith(`actions/cache/${action}@`) === true

  // Act
  const installs = files.flatMap((file) =>
    Object.entries(readWorkflow(file).jobs).flatMap(([name, job]) => {
      const steps = flattenSteps(job.steps)
      const index = steps.findIndex((step) =>
        (step.run ?? '').includes('playwright install --with-deps'),
      )
      // A job that installs no browser with its system libraries has no packages to restore
      if (index === -1) {
        return []
      }
      const after = steps.slice(index + 1)
      return [
        {
          job: `${file}: ${name}`,
          restored: steps
            .slice(0, index)
            .filter((step) => isCacheStep(step, 'restore'))
            .map((step) => ({ env: step.env, with: step.with })),
          putIntoAptsCacheFirst: (steps[index]?.run ?? '').startsWith(
            "mkdir -p ~/browser-packages\nfind ~/browser-packages -maxdepth 1 -name '*.deb' -exec sudo cp -t /var/cache/apt/archives {} +\nfor try in 1 2 3; do\n",
          ),
          kept: after.filter((step) => isCacheStep(step, 'save')).length,
        },
      ]
    }),
  )

  // Assert
  // Every job restores the newest kept entry of each browser it installs into the one folder, and puts its packages
  // into apt's own cache before the first try
  const restoreOf = (browser: string): Readonly<Record<string, unknown>> => ({
    // A segment of the download not done within a minute ends the restore as a miss, where the default waits ten
    env: { SEGMENT_DOWNLOAD_TIMEOUT_MINS: '1' },
    with: {
      path: '~/browser-packages',
      key: `browser-packages-ubuntu-24.04-${browser}-`,
      'restore-keys': `browser-packages-ubuntu-24.04-${browser}-`,
    },
  })
  expect(installs).toEqual([
    {
      job: 'page-qa.yml: pages',
      restored: [restoreOf('${{ matrix.engine }}')],
      putIntoAptsCacheFirst: true,
      kept: 0,
    },
    {
      job: 'walk.yml: walk',
      restored: [
        restoreOf('chromium'),
        restoreOf('firefox'),
        restoreOf('webkit'),
      ],
      putIntoAptsCacheFirst: true,
      kept: 0,
    },
  ])
})

test('starts the one step of a parallel group that uses an action last, since the runner writes the event file anew as each step starts and an action reads it as it starts (#751: the install that started beside the download emptied it)', () => {
  // Arrange
  const files = readdirSync('.github/workflows').filter((file) =>
    file.endsWith('.yml'),
  )

  // Act
  const groups = files.flatMap((file) =>
    Object.entries(readWorkflow(file).jobs).flatMap(([name, job]) =>
      job.steps.flatMap((step) =>
        // Each parallel group of the job, with its steps in the order they start
        step.parallel === undefined
          ? []
          : [
              {
                job: `${file}: ${name}`,
                steps: step.parallel.map(
                  (member) =>
                    `${member.uses === undefined ? 'run' : 'uses'}: ${String(member.name)}`,
                ),
              },
            ],
      ),
    ),
  )
  const anActionBeforeTheLast = groups.filter(({ steps }) =>
    steps.slice(0, -1).some((member) => member.startsWith('uses: ')),
  )

  // Assert
  expect(anActionBeforeTheLast).toEqual([])
  expect(groups).toEqual([
    {
      job: 'walk.yml: walk',
      steps: [
        'run: Install the browsers for Playwright',
        'run: Build the site',
      ],
    },
  ])
})

test('keeps the similar-code vectors of fallow between runs of the report-only job, in the folder that fallow is told to keep them in, so that a run embeds only the functions that changed', () => {
  // Arrange
  const steps = readWorkflow('fallow.yml').jobs.analyses?.steps ?? []

  // Act
  const cache = steps.find((step) => step.uses?.startsWith('actions/cache@'))
  const similarCode = steps.find((step) =>
    step.run?.includes('fallow similar-code setup'),
  )
  const cacheIndex = cache === undefined ? -1 : steps.indexOf(cache)
  const similarCodeIndex =
    similarCode === undefined ? -1 : steps.indexOf(similarCode)

  // Assert
  expect(similarCode?.env?.FALLOW_SIMILAR_CODE_CACHE_DIR).toBe(
    '${{ runner.temp }}/fallow-similar-code',
  )
  expect(cache?.with?.path).toBe(
    '${{ runner.temp }}/fallow-similar-code/vectors',
  )
  expect(String(cache?.with?.key)).toContain('${{ github.sha }}')
  expect(String(cache?.with?.['restore-keys'])).toContain(
    'fallow-similar-code-${{ runner.os }}-',
  )
  expect(cacheIndex).toBeGreaterThan(-1)
  expect(cacheIndex).toBeLessThan(similarCodeIndex)
})

test('runs format, lint and type checks as jobs of their own, each the only job of a workflow that runs on every pull request and every merge group', () => {
  // Arrange
  const scripts = packageScripts()
  const checks = [
    { file: 'format.yml', command: 'pnpm format:check' },
    { file: 'lint.yml', command: 'pnpm lint' },
    { file: 'typecheck.yml', command: 'pnpm typecheck' },
  ]

  // Act
  const workflows = checks.map(({ file }) => readWorkflow(file))
  const commandsOfTheOnlyJob = workflows.map((workflow) =>
    Object.values(workflow.jobs).map(runCommandsOf),
  )

  // Assert
  expect(commandsOfTheOnlyJob).toEqual([
    [['pnpm format:check']],
    [['pnpm lint']],
    [['pnpm typecheck']],
  ])
  expect(workflows.map(runsOnPullRequestsAndMergeGroupsAlone)).toEqual([
    true,
    true,
    true,
  ])
  expect(scripts['format:check']).toMatch(/^prettier --check /u)
  expect(scripts.lint).toMatch(/^eslint /u)
  expect(scripts.typecheck).toBe('tsc --noEmit')
})

test("builds the site in CI and runs blume check and blume validate: the build job runs pnpm build, then the checks that call Blume's own check and validate", () => {
  // Arrange
  const scripts = packageScripts()
  const workflow = readWorkflow('build.yml')
  const checkSource = readFileSync('scripts/content/check-content.ts', 'utf8')

  // Act
  const buildCommands = runCommandsOf(workflow.jobs.build)

  // Assert
  expect(buildCommands).toEqual(['pnpm build', 'pnpm check', 'pnpm validate'])
  expect(runsOnPullRequestsAndMergeGroupsAlone(workflow)).toBe(true)
  expect(scripts.build).toBe('blume build')
  expect(scripts.check).toBe('jiti scripts/content/check-content.ts')
  expect(checkSource).toMatch(
    /'node_modules\/blume\/bin\/blume\.mjs',\s*'check',\s*'--strict'/u,
  )
  expect(scripts.validate).toBe('blume validate --strict')
})

test('has every pull request run the search proof and the Japanese names rank-1 check as a quick check after Build: the build job keeps the search files, and the Search proof job fetches them and runs pnpm search:proof:check and pnpm search:names:check', () => {
  // Arrange
  const scripts = packageScripts()
  const workflow = readWorkflow('build.yml')
  const proofJob = workflow.jobs['search-proof']
  const buildUses = workflow.jobs.build?.steps.flatMap(
    (step) => step.uses ?? [],
  )
  const proofUses = proofJob?.steps.flatMap((step) => step.uses ?? [])
  const keepStep = workflow.jobs.build?.steps.find((step) =>
    step.uses?.startsWith('actions/upload-artifact@'),
  )
  const fetchStep = proofJob?.steps.find((step) =>
    step.uses?.startsWith('actions/download-artifact@'),
  )
  const scriptSource = readFileSync('scripts/search/search-proof.ts', 'utf8')
  const namesScriptSource = readFileSync(
    'scripts/search/search-dev-set.ts',
    'utf8',
  )

  // Act
  const proofCommands = proofJob ? runCommandsOf(proofJob) : []

  // Assert
  expect(proofJob?.name).toBe('Search proof')
  expect(proofJob?.needs).toBe('build')
  expect(runsOnPullRequestsAndMergeGroupsAlone(workflow)).toBe(true)
  expect(proofCommands).toEqual([
    'pnpm search:proof:check',
    'pnpm search:names:check',
    'pnpm search:pages:check',
  ])
  expect(buildUses).toContain('./.github/actions/prepare')
  expect(proofUses).toContain('./.github/actions/prepare')
  expect(keepStep?.with).toEqual({
    name: 'search-files',
    path: 'dist/blume-search.json\ndist/search-meaning.bin.gz\ndist/search-meaning-ja.bin.gz\n',
    'if-no-files-found': 'error',
    'retention-days': 1,
  })
  expect(fetchStep?.with).toEqual({ name: 'search-files', path: 'dist' })
  expect(scripts['search:proof:check']).toBe(
    'jiti scripts/search/search-proof.ts --check',
  )
  expect(scripts['search:names:check']).toBe(
    'jiti scripts/search/search-dev-set.ts --names-only',
  )
  expect(scripts['search:pages:check']).toBe(
    'jiti scripts/search/search-dev-set.ts --pages-only',
  )
  expect(scriptSource).toContain("process.argv.includes('--check')")
  expect(namesScriptSource).toContain("process.argv.includes('--names-only')")
  expect(namesScriptSource).toContain("process.argv.includes('--pages-only')")
  // The job that ranks again keeps the check alone: nothing else of the build workflow depends on it
  expect(workflow.jobs.build?.needs).toBeUndefined()
})

test('installs Node.js 24 from .node-version and the pnpm release package.json names, with the frozen pnpm lockfile, in every job of CI, each of which checks out the project, and has pnpm as the package manager', () => {
  // Arrange
  const manifest: { packageManager: string } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  )
  const prepare: { runs: { steps: Step[] } } = parse(
    readFileSync('.github/actions/prepare/action.yml', 'utf8'),
  )
  const jobsOfEveryWorkflow = readdirSync('.github/workflows')
    .filter((file) => file.endsWith('.yml'))
    .flatMap((file) => Object.entries(readWorkflow(file).jobs))

  // Act
  const setupNode = prepare.runs.steps.find((step) =>
    step.uses?.startsWith('actions/setup-node@'),
  )
  const setupPnpm = prepare.runs.steps.find((step) =>
    step.uses?.startsWith('pnpm/action-setup@'),
  )
  // A job that checks out nothing runs none of the project's code, so it needs neither Node.js nor pnpm
  const checksOutTheProject = ([, job]: [string, Job]): boolean =>
    job.steps.some((step) => step.uses?.startsWith('actions/checkout@'))
  const jobsWithoutPrepare = jobsOfEveryWorkflow
    .filter(checksOutTheProject)
    .filter(
      ([, job]) =>
        !job.steps.some((step) => step.uses === './.github/actions/prepare'),
    )
    .map(([name]) => name)
  const jobsWithoutACheckout = jobsOfEveryWorkflow
    .filter((entry) => !checksOutTheProject(entry))
    .map(([name]) => name)
  const otherLockfiles = [
    'package-lock.json',
    'npm-shrinkwrap.json',
    'yarn.lock',
    'bun.lock',
    'bun.lockb',
  ].filter((file) => existsSync(file))

  // Assert
  expect(readFileSync('.node-version', 'utf8').trim()).toBe('24')
  expect(setupNode?.with?.['node-version-file']).toBe('.node-version')
  expect(setupPnpm?.with?.package_json_file).toBe('package.json')
  expect(runCommandsOf({ steps: prepare.runs.steps })).toEqual([
    'pnpm install --frozen-lockfile',
  ])
  expect(jobsOfEveryWorkflow.length).toBeGreaterThan(0)
  expect(jobsWithoutPrepare).toEqual([])
  expect(jobsWithoutACheckout).toEqual([])
  expect(manifest.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/u)
  expect(existsSync('pnpm-lock.yaml')).toBe(true)
  expect(otherLockfiles).toEqual([])
})

/**
 * Finds what a property of an object literal holds, by the property's name written as a string: a hook of the site's
 * integration in `blume.config.ts`, such as `'astro:build:done'`.
 *
 * @param sourceFile - The parsed file.
 * @param name - The property's name.
 * @returns The property's value, or `undefined` when no property has that name.
 */
function propertyNamed(
  sourceFile: ts.SourceFile,
  name: string,
): ts.Expression | undefined {
  let value: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    // A property written with a quoted name, whose value is a hook
    if (
      ts.isPropertyAssignment(node) &&
      ts.isStringLiteral(node.name) &&
      node.name.text === name
    ) {
      value = node.initializer
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return value
}

/**
 * Lists the arguments, as the code writes them, of each call to a function by its name inside a node of the code.
 *
 * @param node - The node to look in.
 * @param functionName - The name of the function called.
 * @returns For each call, the text of its arguments.
 */
function argumentsOfCallsTo(node: ts.Node, functionName: string): string[][] {
  const calls: string[][] = []
  const visit = (child: ts.Node): void => {
    // A call of the function by its name
    if (
      ts.isCallExpression(child) &&
      ts.isIdentifier(child.expression) &&
      child.expression.text === functionName
    ) {
      calls.push(child.arguments.map((argument) => argument.getText()))
    }
    ts.forEachChild(child, visit)
  }
  visit(node)
  return calls
}

test('builds the static site in CI with pnpm build and refuses a build that Astro does not report as static: the configuration hands what Astro says to assertStaticBuild once the build is done', () => {
  // Arrange
  const scripts = packageScripts()
  const buildCommands = runCommandsOf(readWorkflow('build.yml').jobs.build)
  const source = readFileSync('blume.config.ts', 'utf8')
  const sourceFile = ts.createSourceFile(
    'blume.config.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
  )

  // Act
  const buildDone = propertyNamed(sourceFile, 'astro:build:done')
  const configDone = propertyNamed(sourceFile, 'astro:config:done')
  const callsWhenDone = buildDone
    ? argumentsOfCallsTo(buildDone, 'assertStaticBuild')
    : []
  const refusesAServerBuild = (): void => {
    assertStaticBuild('server')
  }
  const letsAStaticBuildPass = (): void => {
    assertStaticBuild('static')
  }

  // Assert
  expect(buildCommands[0]).toBe('pnpm build')
  expect(scripts.build).toBe('blume build')
  // The build output is Astro's word, recorded when its configuration is done; until then it counts as a server build
  expect(configDone?.getText()).toMatch(
    /^\(\{\s*buildOutput:\s*(?<name>\w+)\s*\}\)\s*=>\s*\{\s*buildOutput = \k<name>\s*\}$/u,
  )
  expect(source).toContain("let buildOutput: 'static' | 'server' = 'server'")
  expect(callsWhenDone).toEqual([['buildOutput']])
  expect(refusesAServerBuild).toThrow('This is a server build')
  expect(letsAStaticBuildPass).not.toThrow()
})

test('once a week and on demand, the Source links workflow checks every distinct source URL of the catalog through pnpm sources:links, then every Japanese name on its page through pnpm names:check, then the hashes of the two copy checks against the pages they hold, each even after a failed check before it, with read-only permissions and no stored token', () => {
  // Arrange
  const scripts = packageScripts()
  const workflow = readWorkflow('source-links.yml')
  const job = workflow.jobs['source-links']

  // Act
  const checkout = job?.steps.find((step) =>
    step.uses?.startsWith('actions/checkout@'),
  )
  const commands = runCommandsOf(job)
  const namesStep = job?.steps.find((step) => step.run === 'pnpm names:check')
  const hashesStep = job?.steps.find((step) =>
    step.run?.includes('pnpm vocab:runs --check'),
  )

  // Assert
  expect(Object.keys(workflow.on)).toEqual(['schedule', 'workflow_dispatch'])
  expect(workflow.on.schedule).toEqual([{ cron: '23 4 * * 1' }])
  expect(workflow.permissions).toEqual({ contents: 'read' })
  expect(checkout?.with?.['persist-credentials']).toBe(false)
  expect(commands).toEqual([
    'pnpm sources:links',
    'pnpm names:check',
    'status=0\npnpm vocab:runs --check || status=1\npnpm namethatui:runs --check || status=1\nexit "$status"\n',
  ])
  expect(namesStep?.if).toBe('${{ !cancelled() }}')
  expect(hashesStep?.if).toBe('${{ !cancelled() }}')
  expect(scripts['sources:links']).toBe(
    'jiti scripts/sources/check-source-links.ts',
  )
  expect(scripts['names:check']).toBe(
    'jiti scripts/sources/check-japanese-names.ts',
  )
  expect(scripts['vocab:runs']).toBe(
    'jiti scripts/sources/make-vocab-design-runs.ts',
  )
  expect(scripts['namethatui:runs']).toBe(
    'jiti scripts/sources/make-namethatui-runs.ts',
  )
})

test('leaves a tagged test out of the projects that cannot run it, and no test is tagged without a change to this list: only chromium runs a test that needs its DevTools protocol, only firefox one that needs its preferences, and neither iphone nor ipad one of the layout for a mouse and a keyboard', () => {
  // Arrange
  const projects = playwrightConfig.projects ?? []
  const specFolder = new URL('../../site/', import.meta.url)

  // Act
  const leftOutBy = Object.fromEntries(
    projects.map((project) => [project.name, String(project.grepInvert ?? '')]),
  )
  const taggedIn = Object.fromEntries(
    readdirSync(specFolder)
      .filter((file) => file.endsWith('.spec.ts'))
      .map((file): [string, string[]] => [
        file,
        [
          ...readFileSync(new URL(file, specFolder), 'utf8').matchAll(
            /tag: '(?<tag>@[a-z]+)'/gu,
          ),
        ].map((found) => found.groups?.tag ?? ''),
      ])
      .filter(([, tags]) => tags.length > 0),
  )

  // Assert
  expect(leftOutBy).toEqual({
    chromium: '/@firefox/u',
    firefox: '/@chromium/u',
    webkit: '/@chromium|@firefox/u',
    iphone: '/@chromium|@firefox|@desktop/u',
    ipad: '/@chromium|@firefox|@desktop/u',
  })
  expect(taggedIn).toEqual({
    'accordion-meter-menu-bar.spec.ts': [
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
    ],
    'advanced-search.spec.ts': ['@desktop', '@desktop'],
    'access-key.spec.ts': Array.from({ length: 9 }, () => '@desktop'),
    'activity-feed.spec.ts': Array.from({ length: 6 }, () => '@desktop'),
    'aesthetic-usability.spec.ts': ['@desktop', '@desktop'],
    'agents.spec.ts': ['@desktop', '@desktop'],
    'anticipation.spec.ts': ['@desktop'],
    'app-icons.spec.ts': Array.from({ length: 4 }, () => '@desktop'),
    'applied-filters.spec.ts': ['@desktop', '@desktop'],
    'aspect-ratio-box.spec.ts': ['@chromium'],
    'bulk-action-bar.spec.ts': [
      '@chromium',
      '@desktop',
      '@desktop',
      '@chromium',
      '@chromium',
      '@chromium',
      '@desktop',
      '@chromium',
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
      '@chromium',
      '@desktop',
      '@chromium',
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
      '@chromium',
    ],
    'buttons-specimens.spec.ts': Array.from({ length: 2 }, () => '@chromium'),
    'chart-reading.spec.ts': Array.from({ length: 2 }, () => '@chromium'),
    'context-menu.spec.ts': ['@chromium'],
    'cookie-choices-hold-the-page.spec.ts': ['@desktop'],
    'data-grid.spec.ts': ['@desktop'],
    'data-table.spec.ts': ['@desktop'],
    // The page decision's scrollspy: a wheel and the keyboard are a desktop's, a finger's swipe is Chromium's DevTools
    'decision-page.spec.ts': ['@desktop', '@desktop', '@chromium'],
    'dialogs-specimens.spec.ts': Array.from({ length: 6 }, () => '@chromium'),
    'drawer-specimens.spec.ts': ['@desktop'],
    'entry-decisions.spec.ts': ['@desktop'],
    'entry-layout.spec.ts': ['@desktop'],
    'feedback.spec.ts': ['@desktop', '@chromium', '@desktop', '@desktop'],
    'file-upload.spec.ts': ['@desktop'],
    'first-screen.spec.ts': ['@desktop', '@desktop'],
    'feed.spec.ts': ['@desktop', '@desktop'],
    'floating-navbar.spec.ts': Array.from({ length: 6 }, () => '@desktop'),
    'form-sections.spec.ts': ['@desktop'],
    'glass-scroll-chart-specimens.spec.ts': [
      '@chromium',
      '@chromium',
      '@desktop',
      '@chromium',
      '@chromium',
      '@firefox',
      '@desktop',
      '@desktop',
      '@chromium',
      '@desktop',
      '@chromium',
      '@desktop',
      '@chromium',
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
    ],
    'forms-specimens.spec.ts': Array.from({ length: 3 }, () => '@chromium'),
    'editing-specimens.spec.ts': ['@desktop'],
    'found-confirmation.spec.ts': Array.from({ length: 3 }, () => '@chromium'),
    'found-cookie.spec.ts': ['@desktop', '@chromium', '@chromium'],
    'found-devtools.spec.ts': Array.from({ length: 3 }, () => '@chromium'),
    'found-landing.spec.ts': Array.from({ length: 3 }, () => '@chromium'),
    'found-progress.spec.ts': ['@desktop'],
    'hamburger-menu.spec.ts': ['@desktop', '@desktop'],
    'header-clearance.spec.ts': ['@desktop', '@desktop', '@chromium'],
    'header.spec.ts': ['@desktop', '@chromium', '@desktop', '@desktop'],
    'held-room.spec.ts': ['@desktop', '@desktop', '@desktop'],
    'hide-on-scroll-header.spec.ts': ['@chromium'],
    'home-parts.spec.ts': ['@desktop', '@desktop', '@desktop', '@chromium'],
    'hud-panel.spec.ts': ['@desktop'],
    'image-cropper.spec.ts': ['@desktop', '@chromium'],
    'image-well.spec.ts': ['@chromium', '@chromium', '@desktop'],
    'infinite-canvas.spec.ts': ['@desktop', '@chromium', '@chromium'],
    'keyframe-timeline.spec.ts': Array.from({ length: 11 }, () => '@desktop'),
    'kanban-board.spec.ts': ['@desktop', '@chromium'],
    'lists-specimens.spec.ts': Array.from({ length: 5 }, () => '@chromium'),
    'menus-specimens.spec.ts': Array.from({ length: 5 }, () => '@chromium'),
    'motion.spec.ts': ['@chromium'],
    'mui-layouts-columns.spec.ts': ['@chromium', '@chromium'],
    'mui-layouts-b.spec.ts': [
      '@chromium',
      '@chromium',
      '@desktop',
      '@chromium',
      '@chromium',
    ],
    'mui-tokens-pages.spec.ts': ['@chromium', '@chromium', '@chromium'],
    'native-controls.spec.ts': ['@desktop', '@desktop', '@desktop'],
    'node-graph.spec.ts': ['@desktop', '@chromium', '@chromium'],
    'ornament-window.spec.ts': ['@desktop', '@desktop'],
    'page-tree-move.spec.ts': ['@desktop'],
    'page-change-work.spec.ts': ['@chromium', '@chromium'],
    'page-tree.spec.ts': [
      ...Array.from({ length: 16 }, () => '@desktop'),
      ...Array.from({ length: 4 }, () => '@chromium'),
    ],
    'palette-banding-specimens.spec.ts': ['@desktop'],
    'pointer-states.spec.ts': ['@desktop', '@desktop'],
    'pointer-targets.spec.ts': ['@desktop', '@desktop'],
    'reading-progress.spec.ts': [
      '@chromium',
      '@desktop',
      '@desktop',
      '@chromium',
      '@desktop',
      '@desktop',
      '@desktop',
      '@chromium',
      '@desktop',
    ],
    'narrow-still-phone.spec.ts': ['@chromium', '@chromium'],
    'scroll-reveal.spec.ts': ['@chromium'],
    'shell.spec.ts': ['@desktop'],
    'specimen-arrival.spec.ts': [
      '@desktop',
      '@desktop',
      '@chromium',
      '@chromium',
    ],
    'specimen-chips.spec.ts': ['@desktop', '@chromium'],
    'specimen-controls.spec.ts': ['@chromium', '@chromium'],
    'specimen-document.spec.ts': [
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
    ],
    'specimen-feedback.spec.ts': [
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
    ],
    'specimen-fit.spec.ts': [
      '@desktop',
      '@desktop',
      // The placeholder measure (#934)
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      // The reads that open each folded section leave an accordion's open section at rest (#854)
      '@chromium',
      // The word measure of a name alone in its box and of a pseudo-element
      '@chromium',
      // The code token measure, from the file of the three specimens that once held the read alone (#592)
      '@desktop',
      // The CSS function measure, a name a heading writes in words (#955)
      '@desktop',
      // The measure of names of code, an ARIA or a CSS name a sentence writes in words (#1072)
      '@desktop',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      // The lone-state measure: a key of held states of different widths (v1-vl-12)
      '@chromium',
      '@chromium',
      // The window's titles shown whole (#933)
      '@desktop',
      '@desktop',
      '@desktop',
    ],
    'specimen-mouse-targets.spec.ts': ['@desktop'],
    'specimen-numerals.spec.ts': ['@desktop', '@chromium'],
    'specimen-opening.spec.ts': ['@desktop', '@chromium', '@chromium'],
    'specimen-presses.spec.ts': [
      // The two sweeps, each part read on arrival and in the stage, and in turn, in tests of their own (#1061)
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
      '@chromium',
      // A link that a press never gives the focus, as Safari on a Mac gives none (#874)
      '@chromium',
      '@chromium',
      // The first read on the page's own clock, for a test process held up (#874)
      '@chromium',
      // A dialog that its press faded out is read once the page has taken it out (#902)
      '@chromium',
      // A drawer that its press slides away, and a focus that the document hands on late (#984)
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
      // An overlay that a press opened, put away with Escape (#868)
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
    ],
    'specimen-scroll-cues.spec.ts': [
      '@desktop',
      // The bottom sheets at each height they rest at (#852)
      '@desktop',
      '@desktop',
      '@chromium',
    ],
    'specimen-shared-parts.spec.ts': [
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
    ],
    'specimen-shapes.spec.ts': [
      '@desktop',
      '@desktop',
      '@chromium',
      '@chromium',
      '@chromium',
      '@chromium',
    ],
    'specimen-text.spec.ts': ['@chromium', '@chromium'],
    'specimen-utilities.spec.ts': ['@chromium', '@chromium'],
    'resize-handle.spec.ts': ['@desktop', '@desktop'],
    'rotating-words.spec.ts': ['@desktop'],
    'rule-editor.spec.ts': ['@desktop'],
    'scan-and-corner-specimens.spec.ts': ['@desktop'],
    'scrim-dialog.spec.ts': ['@desktop'],
    'search-dialog.spec.ts': ['@desktop', '@desktop', '@desktop', '@desktop'],
    'search-meaning.spec.ts': ['@desktop'],
    'set-g-specimens.spec.ts': Array.from({ length: 8 }, () => '@chromium'),
    'spreadsheet-touch.spec.ts': ['@chromium'],
    'spreadsheet.spec.ts': ['@desktop'],
    'site-rules.spec.ts': ['@desktop'],
    'states-match-their-words.spec.ts': ['@desktop'],
    'still-pictures.spec.ts': ['@desktop', '@desktop', '@desktop', '@desktop'],
    'stage-keyboard.spec.ts': ['@desktop'],
    'stage-more-below.spec.ts': ['@desktop'],
    'stage.spec.ts': [
      ...Array.from({ length: 6 }, () => '@desktop'),
      '@firefox',
    ],
    'stuck-bars.spec.ts': ['@desktop', '@desktop'],
    'stuck-boxes.spec.ts': Array.from({ length: 9 }, () => '@desktop'),
    'systems.spec.ts': ['@desktop'],
    'ten-foot-ui.spec.ts': [
      '@desktop',
      '@chromium',
      ...Array.from({ length: 6 }, () => '@desktop'),
    ],
    'text-scramble.spec.ts': ['@desktop'],
    'the-three-dots.spec.ts': ['@chromium'],
    'time-field.spec.ts': ['@desktop'],
    'touch-gesture.spec.ts': ['@chromium'],
    'typewriter.spec.ts': ['@desktop'],
    'visual-effect-material.spec.ts': ['@chromium'],
    'waffle-menu.spec.ts': ['@desktop', '@desktop'],
    'wheel-picker-states.spec.ts': [
      '@desktop',
      '@desktop',
      '@desktop',
      '@desktop',
    ],
    'window-states.spec.ts': ['@desktop', '@desktop'],
  })
})

/** A job of the Page QA workflow, with what the tests below read of it. */
interface QaJob {
  readonly name: string
  readonly if?: string
  readonly needs?: string
  readonly permissions?: Readonly<Record<string, string>>
  readonly strategy?: {
    readonly 'fail-fast': boolean
    readonly matrix: { readonly engine: string[]; readonly shard: number[] }
  }
  readonly steps: readonly (Step & {
    readonly with?: Readonly<Record<string, unknown>>
  })[]
}

/**
 * Reads the Page QA workflow.
 *
 * @returns What the workflow runs on, who it may write as, and its jobs.
 */
function readPageQa(): {
  readonly on: Readonly<Record<string, unknown>>
  readonly permissions: Readonly<Record<string, string>>
  readonly jobs: Readonly<Record<string, QaJob>>
} {
  const workflow: ReturnType<typeof readPageQa> = parse(
    readFileSync('.github/workflows/page-qa.yml', 'utf8'),
  )
  return workflow
}

test('runs Page QA once a week and when started by hand, never on a deploy, a pull request or a merge group, so that no run of it waits on the deployed site, and builds the commit once for its page jobs', () => {
  // Arrange
  const workflow = readPageQa()

  // Act
  const { build, pages } = workflow.jobs
  const uploadOfBuilds = build?.steps.find((step) =>
    step.uses?.startsWith('actions/upload-artifact@'),
  )
  const downloadOfBuilds = pages?.steps.find((step) =>
    step.uses?.startsWith('actions/download-artifact@'),
  )

  // Assert
  expect(Object.keys(workflow.on)).toEqual(['schedule', 'workflow_dispatch'])
  expect(workflow.on.schedule).toEqual([{ cron: '47 22 * * 0' }])
  expect(Object.keys(workflow.jobs)).toEqual(['build', 'pages'])
  expect(build?.name).toBe('Page QA build')
  expect(runCommandsOf(build)).toEqual(['pnpm build:e2e'])
  expect(uploadOfBuilds?.with).toEqual({
    name: 'page-qa-builds',
    path: 'dist\n.hosted-build/dist\n.blume\n!.blume/node_modules\n',
    'include-hidden-files': true,
    'if-no-files-found': 'error',
    'retention-days': 1,
  })
  expect(pages?.needs).toBe('build')
  expect(downloadOfBuilds?.with).toEqual({ name: 'page-qa-builds' })
})

test('opens every page of the build in the three engines of Page QA, each in four shares, after the install, the download and the link of the build to its modules, and asks the deployed site for nothing', () => {
  // Arrange
  const { pages } = readPageQa().jobs

  // Act
  const commands = runCommandsOf(pages)

  // Assert
  // The engines of Page QA's own defaults (parseQaOptions in scripts/qa/page-qa.ts, whose test names the same three)
  expect(pages?.strategy?.matrix.engine).toEqual([
    'chromium',
    'firefox',
    'webkit',
  ])
  expect(pages?.strategy?.matrix.shard).toEqual([1, 2, 3, 4])
  expect(pages?.strategy?.['fail-fast']).toBe(false)
  expect(commands).toEqual([
    "sudo mkdir -p /etc/apt/sources-left-out\nsudo find /etc/apt/sources.list.d -maxdepth 1 -type f ! -name ubuntu.sources -exec mv -t /etc/apt/sources-left-out {} +\nprintf '%s\\n' 'Acquire::http::Timeout \"15\";' 'Acquire::https::Timeout \"15\";' 'Acquire::Retries \"1\";' | sudo tee -a /etc/apt/apt.conf\n",
    'mkdir -p ~/browser-packages\nfind ~/browser-packages -maxdepth 1 -name \'*.deb\' -exec sudo cp -t /var/cache/apt/archives {} +\nfor try in 1 2 3; do\n  limit=150s\n  [ "$try" != 3 ] || limit=0\n  timeout --verbose --kill-after=10s "$limit" pnpm exec playwright install --with-deps ${{ matrix.engine }} && exit 0\n  status=$?\n  echo "::warning::The install failed on try $try of 3 with exit status $status (124 or 137: stopped at its limit); apt\'s lists: $(ls -l --time-style=full-iso /etc/apt/sources.list.d | tail -n +2 | tr \'\\n\' \';\')"\n  [ "$try" = 3 ] || { sudo pkill -x apt-get || true; sleep 20; sudo dpkg --configure -a || true; }\ndone\nexit 1\n',
    'ln -s "$(dirname "$(realpath node_modules/blume)")" .blume/node_modules',
    'pnpm qa:pages --engine ${{ matrix.engine }} --shard ${{ matrix.shard }}/4 --concurrency 4 --out .qa-pages/${{ matrix.engine }}-${{ matrix.shard }}.json',
  ])
  expect(commands.join('\n')).not.toContain('--origin')
})

test('keeps the result of every share of Page QA, also of one that failed, from its hidden folder, and writes to GitHub as nothing: its jobs read alone', () => {
  // Arrange
  const workflow = readPageQa()
  const scripts = packageScripts()

  // Act
  const uploadsOfPages = (workflow.jobs.pages?.steps ?? []).filter((step) =>
    step.uses?.startsWith('actions/upload-artifact@'),
  )
  const jobPermissions = Object.values(workflow.jobs).map(
    (job) => job.permissions,
  )

  // Assert
  expect(workflow.permissions).toEqual({ contents: 'read' })
  expect(jobPermissions).toEqual([undefined, undefined])
  expect(uploadsOfPages).toHaveLength(1)
  expect(uploadsOfPages[0]?.if).toBe('${{ always() }}')
  expect(uploadsOfPages[0]?.with?.path).toBe(
    '.qa-pages/${{ matrix.engine }}-${{ matrix.shard }}.json',
  )
  // .qa-pages is a hidden folder, which the upload leaves out unless told to keep it
  expect(uploadsOfPages[0]?.with?.['include-hidden-files']).toBe(true)
  expect(scripts['qa:pages']).toBe('jiti scripts/qa/qa-pages.ts')
})

test('the shares of the Page QA workflow are as many as the matrix has, so that no address is left to a share that does not run', () => {
  // Arrange
  const { pages } = readPageQa().jobs
  const command = runCommandsOf(pages).find((run) =>
    run.startsWith('pnpm qa:pages'),
  )

  // Act
  const shareCount = /--shard \$\{\{ matrix\.shard \}\}\/(?<count>\d+)/u.exec(
    command ?? '',
  )?.groups?.count

  // Assert
  expect(shareCount).toBe('4')
  expect(pages?.strategy?.matrix.shard).toHaveLength(4)
  expect(pages?.name).toBe('${{ matrix.engine }} ${{ matrix.shard }}/4')
})

test('starts no workflow on a deployment, so that no deploy makes a run ask the billed deployed site for anything (the owner, 2026-12-31)', () => {
  // Arrange
  const files = readdirSync('.github/workflows').filter((file) =>
    /\.ya?ml$/u.test(file),
  )

  // Act
  const startedByADeployment = files.filter((file) => {
    const workflow: { readonly on: Readonly<Record<string, unknown>> } = parse(
      readFileSync(`.github/workflows/${file}`, 'utf8'),
    )
    return ['status', 'deployment', 'deployment_status'].some(
      (event) => event in workflow.on,
    )
  })

  // Assert
  expect(startedByADeployment).toEqual([])
})
