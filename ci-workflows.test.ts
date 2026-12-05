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
import { join } from 'node:path'

import ts from 'typescript'
import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { runFallow } from './fallow-run.ts'
import { assertStaticBuild } from './lib/host-headers.ts'
import playwrightConfig from './playwright.config.ts'
import vitestConfig from './vitest.config.ts'

/** One step of a job, as the workflow file holds it. */
interface Step {
  readonly name?: string
  readonly uses?: string
  readonly run?: string
  readonly with?: Readonly<Record<string, unknown>>
  readonly env?: Readonly<Record<string, string>>
  readonly 'continue-on-error'?: boolean
  readonly if?: string
  /** A group of steps that run at the same time; the job goes on when all have ended. */
  readonly parallel?: readonly Step[]
}

/** One job of a workflow file. */
interface Job {
  readonly 'continue-on-error'?: boolean
  readonly if?: string
  readonly needs?: string | readonly string[]
  readonly 'timeout-minutes'?: number
  readonly strategy?: {
    readonly matrix?: { readonly shard?: readonly number[] }
  }
  readonly env?: Readonly<Record<string, string>>
  readonly steps: readonly Step[]
}

/** A workflow file: when it runs, and its jobs. */
interface Workflow {
  readonly on: {
    readonly push?: { readonly branches?: readonly string[] }
    readonly pull_request?: { readonly branches?: readonly string[] }
    readonly workflow_dispatch?: unknown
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
 * Says whether a workflow runs on every push to `main` and on every pull request to it.
 *
 * @param workflow - A workflow file's content.
 * @returns Whether both triggers are there, for the `main` branch.
 */
function runsOnPushAndPullRequest(workflow: Workflow): boolean {
  return (
    workflow.on.push?.branches?.includes('main') === true &&
    workflow.on.pull_request?.branches?.includes('main') === true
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

test('runs the four fallow checks on every push to main and every pull request, each through its package.json script, which carries --fail-on-issues and no threshold', () => {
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
  expect(runsOnPushAndPullRequest(workflow)).toBe(true)
  expect(runsOnPushAndPullRequest(testWorkflow)).toBe(true)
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
  expect(manifest.devDependencies['fallow-similar-code']).toBe('3.50.0')
  expect(manifest.devDependencies.fallow).toBe('3.50.0')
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
  expect(runsOnPushAndPullRequest(workflow)).toBe(true)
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

test('runs lint, type check, unit tests with V8 coverage and the Playwright tests, the lens snapshot test among them, as the jobs of CI', () => {
  // Arrange
  const scripts = packageScripts()
  const lens = readFileSync('tests/site/lens.spec.ts', 'utf8')

  // Act
  const commandsByWorkflow = {
    lint: runCommandsOf(readWorkflow('lint.yml').jobs.lint),
    typecheck: runCommandsOf(readWorkflow('typecheck.yml').jobs.typecheck),
    unit: runCommandsOf(readWorkflow('test.yml').jobs.unit),
    merge: runCommandsOf(readWorkflow('test.yml').jobs.merge),
    e2e: runCommandsOf(readWorkflow('e2e.yml').jobs.e2e),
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
  // CI runs what pnpm test:e2e runs, in two steps: the builds beside the browser install, then the Playwright run
  expect(commandsByWorkflow.e2e).toEqual([
    'pnpm exec playwright install --with-deps chromium',
    'pnpm build:e2e',
    'pnpm exec playwright test',
  ])
  expect(scripts['test:e2e']).toBe('pnpm build:e2e && playwright test')
  expect(scripts['test:e2e']).toMatch(/&& playwright test$/u)
  expect(scripts['test:unit']).toBe('vitest run --coverage')
  // The lens test, which compares each specimen's accessibility tree with its committed one, is in the suite's folder
  expect(playwrightConfig.testDir).toBe('./tests/site')
  expect(lens).toContain('compareAccessibilityTree')
})

test('the lens, the keyboard, the flows, the accessibility check and the widths are tested on the one build, which the suite serves on a port of its own', () => {
  // Arrange
  const specsOnTheBuild = [
    'accessibility.spec.ts',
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
    servers: projects.map((project) => String(project.use?.baseURL)),
    specsInTheSuiteFolder: specsOnTheBuild.filter((spec) =>
      existsSync(join(suiteFolder, spec)),
    ),
  }

  // Assert
  expect(places).toEqual({
    suiteFolder: './tests/site',
    projects: ['site'],
    servers: ['http://127.0.0.1:8821'],
    specsInTheSuiteFolder: [
      'accessibility.spec.ts',
      'decision-page.spec.ts',
      'entry-page.spec.ts',
      'layout.spec.ts',
      'lens.spec.ts',
      'stage-keyboard.spec.ts',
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

test('runs the slow suites, the Playwright tests (the lens and the keyboard among them) and the walker, on every push to main and on demand, and on no pull request', () => {
  // Arrange
  const slowSuites = [
    { file: 'e2e.yml', command: 'pnpm exec playwright test' },
    {
      file: 'walk.yml',
      command: 'playwright test --config playwright.walk.config.ts',
    },
  ]

  // Act
  const whenEachRuns = slowSuites.map(({ file, command }) => {
    const workflow = readWorkflow(file)
    const commands = Object.values(workflow.jobs).flatMap(runCommandsOf)
    return {
      file,
      runsItsCommand: commands.some((run) => run.includes(command)),
      onEveryPushToMain: workflow.on.push?.branches?.includes('main') === true,
      onDemand: 'workflow_dispatch' in workflow.on,
      onPullRequests: 'pull_request' in workflow.on,
    }
  })

  // Assert
  expect(whenEachRuns).toEqual([
    {
      file: 'e2e.yml',
      runsItsCommand: true,
      onEveryPushToMain: true,
      onDemand: true,
      onPullRequests: false,
    },
    {
      file: 'walk.yml',
      runsItsCommand: true,
      onEveryPushToMain: true,
      onDemand: true,
      onPullRequests: false,
    },
  ])
  // The lens and keyboard tests are specs of the suite, which the E2E workflow runs
  expect(existsSync('tests/site/lens.spec.ts')).toBe(true)
  expect(existsSync('tests/site/stage-keyboard.spec.ts')).toBe(true)
})

test('deals the end-to-end tests out to the jobs of the E2E matrix one by one, each job taking its total from the matrix: the shard reporter is a reporter of the suite, the jobs are numbered 1 to the last with no gap, and the limit of a job is 30 minutes or less', () => {
  // Arrange
  const job = readWorkflow('e2e.yml').jobs.e2e
  const reporters = playwrightConfig.reporter

  // Act
  const shards = job?.strategy?.matrix?.shard ?? []
  const reporterFiles = Array.isArray(reporters)
    ? reporters.map((reporter) => String(reporter[0]))
    : []

  // Assert
  expect(job?.env?.E2E_SHARD).toBe(
    '${{ matrix.shard }}/${{ strategy.job-total }}',
  )
  expect(shards).toEqual(
    Array.from({ length: shards.length }, (_unused, index) => index + 1),
  )
  expect(shards.length).toBeGreaterThanOrEqual(12)
  expect(job?.['timeout-minutes']).toBeLessThanOrEqual(30)
  expect(reporterFiles).toContain('./tests/site/shard-reporter.ts')
  expect(existsSync('tests/site/shard-reporter.ts')).toBe(true)
})

test('installs the browsers beside the builds in the E2E and Walk jobs: one parallel group of the install and the build, then the step that runs the tests, so that the download does not wait for the build or the build for the download', () => {
  // Arrange
  const scripts = packageScripts()
  const jobs = [
    { file: 'e2e.yml', job: 'e2e', build: 'pnpm build:e2e' },
    { file: 'walk.yml', job: 'walk', build: 'pnpm build:walk' },
  ]

  // Act
  const groups = jobs.map(({ file, job, build }) => {
    const steps = readWorkflow(file).jobs[job]?.steps ?? []
    const index = steps.findIndex((step) => step.parallel !== undefined)
    const group = steps[index]?.parallel ?? []
    return {
      file,
      installsBrowsers: group.some((step) =>
        step.run?.startsWith('pnpm exec playwright install --with-deps'),
      ),
      builds: group.some((step) => step.run === build),
      runsTestsAfterTheGroup: (steps[index + 1]?.run ?? '').includes(
        'playwright test',
      ),
    }
  })

  // Assert
  expect(groups).toEqual([
    {
      file: 'e2e.yml',
      installsBrowsers: true,
      builds: true,
      runsTestsAfterTheGroup: true,
    },
    {
      file: 'walk.yml',
      installsBrowsers: true,
      builds: true,
      runsTestsAfterTheGroup: true,
    },
  ])
  // A local run makes the same builds, then runs the same tests
  expect(scripts['build:e2e']).toBe(
    'pnpm build:hosted && SITE_URL= VERCEL= pnpm build',
  )
  expect(scripts['build:walk']).toBe('SITE_URL= VERCEL= pnpm build')
  expect(scripts.walk).toBe(
    'pnpm build:walk && WALK_URL= playwright test --config playwright.walk.config.ts',
  )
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

test('runs format, lint and type checks as jobs of their own, each the only job of a workflow that runs on every push to main and every pull request', () => {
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
  expect(workflows.map(runsOnPushAndPullRequest)).toEqual([true, true, true])
  expect(scripts['format:check']).toMatch(/^prettier --check /u)
  expect(scripts.lint).toMatch(/^eslint /u)
  expect(scripts.typecheck).toBe('tsc --noEmit')
})

test("builds the site in CI and runs blume check and blume validate: the build job runs pnpm build, then the checks that call Blume's own check and validate", () => {
  // Arrange
  const scripts = packageScripts()
  const workflow = readWorkflow('build.yml')
  const checkSource = readFileSync('scripts/check-content.ts', 'utf8')

  // Act
  const buildCommands = runCommandsOf(workflow.jobs.build)

  // Assert
  expect(buildCommands).toEqual(['pnpm build', 'pnpm check', 'pnpm validate'])
  expect(runsOnPushAndPullRequest(workflow)).toBe(true)
  expect(scripts.build).toBe('blume build')
  expect(scripts.check).toBe('jiti scripts/check-content.ts')
  expect(checkSource).toMatch(
    /'node_modules\/blume\/bin\/blume\.mjs',\s*'check',\s*'--strict'/u,
  )
  expect(scripts.validate).toBe('blume validate --strict')
})

test('installs Node.js 24 from .node-version and the pnpm release package.json names, with the frozen pnpm lockfile, in every job of CI, and has pnpm as the package manager', () => {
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
  const jobsWithoutPrepare = jobsOfEveryWorkflow
    .filter(
      ([, job]) =>
        !job.steps.some((step) => step.uses === './.github/actions/prepare'),
    )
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

test('once Vercel reports a deployment as done, the Live workflow asks the deployed site what it answers: the production site for a commit of main, the branch’s preview for any other, each through pnpm live', () => {
  // Arrange
  const scripts = packageScripts()
  const source = readFileSync('.github/workflows/live.yml', 'utf8')
  const workflow: {
    readonly on: Readonly<Record<string, unknown>>
    readonly jobs: Readonly<Record<string, Job>>
  } = parse(source)

  // Act
  const job = workflow.jobs.live
  const commands = runCommandsOf(job)
    .join('\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.includes('pnpm live'))

  // Assert
  expect(Object.keys(workflow.on)).toEqual(['status'])
  expect(job?.if).toBe(
    "github.event.context == 'Vercel' && github.event.state == 'success'",
  )
  expect(commands).toEqual([
    '*" main "*) pnpm live production ;;',
    '*) pnpm live preview "${BRANCHES%% *}" ;;',
  ])
  expect(scripts.live).toBe('jiti scripts/check-live-site.ts')
})

test('once a day the Rebuild workflow asks Vercel for a new production build through pnpm rebuild:daily, with the project’s deploy hook from the repository’s secrets and nothing written into the repository', () => {
  // Arrange
  const scripts = packageScripts()
  const workflow: {
    readonly on: {
      readonly schedule?: readonly { readonly cron: string }[]
      readonly workflow_dispatch?: unknown
    }
    readonly permissions: Readonly<Record<string, string>>
    readonly jobs: Readonly<
      Record<
        string,
        {
          readonly steps: readonly (Step & {
            readonly env?: Readonly<Record<string, string>>
          })[]
        }
      >
    >
  } = parse(readFileSync('.github/workflows/rebuild.yml', 'utf8'))

  // Act
  const steps = workflow.jobs.rebuild?.steps ?? []
  const asking = steps.find((step) => step.run !== undefined)

  // Assert
  expect(workflow.on.schedule).toEqual([{ cron: '17 21 * * *' }])
  expect(Object.keys(workflow.on)).toEqual(['schedule', 'workflow_dispatch'])
  expect(workflow.permissions).toEqual({ contents: 'read' })
  expect(asking?.run).toBe('pnpm rebuild:daily')
  expect(asking?.env).toEqual({
    VERCEL_DEPLOY_HOOK: '${{ secrets.VERCEL_DEPLOY_HOOK }}',
  })
  expect(scripts['rebuild:daily']).toBe('jiti scripts/daily-rebuild.ts')
})

/** A job of the Production QA workflow, with what the tests below read of it. */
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
 * Reads the Production QA workflow.
 *
 * @returns What the workflow runs on, who it may write as, and its jobs.
 */
function readProductionQa(): {
  readonly on: Readonly<Record<string, unknown>>
  readonly permissions: Readonly<Record<string, string>>
  readonly jobs: {
    readonly plan: QaJob
    readonly pages: QaJob
    readonly report: QaJob
  }
} {
  const workflow: ReturnType<typeof readProductionQa> = parse(
    readFileSync('.github/workflows/production-qa.yml', 'utf8'),
  )
  return workflow
}

test('once Vercel reports the production deployment of a commit of main as done, the Production QA workflow plans the pages the merge changed and a fixed sample, and opens them in the three engines at the commit the status is of; a schedule and a start by hand plan the whole sitemap', () => {
  // Arrange
  const workflow = readProductionQa()
  const { plan, pages } = workflow.jobs

  // Act
  const checkouts = [plan, pages, workflow.jobs.report].map((job) =>
    job.steps.find((step) => step.uses?.startsWith('actions/checkout@')),
  )

  // Assert
  expect(Object.keys(workflow.on)).toEqual([
    'status',
    'schedule',
    'workflow_dispatch',
  ])
  expect(workflow.on.schedule).toEqual([{ cron: '47 22 * * *' }])
  expect(plan.if).toBe(
    "github.event_name != 'status' || (github.event.context == 'Vercel' && github.event.state == 'success' && contains(github.event.branches.*.name, 'main'))",
  )
  expect(checkouts.map((checkout) => checkout?.with?.ref)).toEqual([
    '${{ github.event.sha || github.sha }}',
    '${{ github.event.sha || github.sha }}',
    '${{ github.event.sha || github.sha }}',
  ])
  expect(runCommandsOf(plan)).toEqual([
    "pnpm qa:plan --scope ${{ github.event_name == 'status' && 'changed' || 'full' }} ${{ github.event.sha && format('--commit {0}', github.event.sha) || '' }}",
  ])
  expect(pages.needs).toBe('plan')
  expect(pages.if).toBe("${{ !cancelled() && needs.plan.result == 'success' }}")
  expect(pages.strategy?.matrix).toEqual({
    engine: ['chromium', 'firefox', 'webkit'],
    shard: [1, 2, 3, 4],
  })
  expect(pages.strategy?.['fail-fast']).toBe(false)
  expect(runCommandsOf(pages)).toEqual([
    'pnpm exec playwright install --with-deps ${{ matrix.engine }}',
    "pnpm qa:production --engine ${{ matrix.engine }} --shard ${{ matrix.shard }}/4 ${{ github.event.sha && format('--commit {0}', github.event.sha) || '' }} --plan .qa-production/plan.json --concurrency 4 --wait-minutes 10 --out .qa-production/${{ matrix.engine }}-${{ matrix.shard }}.json",
  ])
})

test('the Production QA workflow keeps the plan and the result of every share, also of one that failed, and reports last, also when a page job failed, with the permissions to comment and label on that job alone', () => {
  // Arrange
  const workflow = readProductionQa()
  const { plan, pages, report } = workflow.jobs
  const scripts = packageScripts()

  // Act
  const uploadOfPlan = plan.steps.find((step) =>
    step.uses?.startsWith('actions/upload-artifact@'),
  )
  const downloadOfPlan = pages.steps.find((step) =>
    step.uses?.startsWith('actions/download-artifact@'),
  )
  const uploadsOfPages = pages.steps.filter((step) =>
    step.uses?.startsWith('actions/upload-artifact@'),
  )
  const downloadOfReport = report.steps.find((step) =>
    step.uses?.startsWith('actions/download-artifact@'),
  )
  const reportStep = report.steps.find((step) => step.run !== undefined)

  // Assert
  expect(workflow.permissions).toEqual({ contents: 'read' })
  expect(plan.permissions).toEqual({
    contents: 'read',
    'pull-requests': 'read',
  })
  expect(pages.permissions).toBeUndefined()
  expect(report.permissions).toEqual({
    contents: 'read',
    issues: 'write',
    'pull-requests': 'write',
  })
  expect(uploadOfPlan?.with?.name).toBe('plan-for-qa')
  expect(downloadOfPlan?.with).toEqual({
    name: 'plan-for-qa',
    path: '.qa-production',
  })
  expect(report.needs).toBe('pages')
  expect(report.if).toBe(
    "${{ !cancelled() && needs.pages.result != 'skipped' }}",
  )
  expect(uploadsOfPages).toHaveLength(1)
  expect(uploadsOfPages[0]?.if).toBe('${{ always() }}')
  expect(uploadsOfPages[0]?.with?.path).toBe(
    '.qa-production/${{ matrix.engine }}-${{ matrix.shard }}.json',
  )
  expect(downloadOfReport?.with).toEqual({
    pattern: 'qa-*',
    path: 'qa-results',
    'merge-multiple': true,
  })
  expect(reportStep?.run).toBe(
    "pnpm qa:report qa-results ${{ github.event.sha && format('--commit {0}', github.event.sha) || '' }}",
  )
  expect(scripts['qa:plan']).toBe('jiti scripts/qa-plan.ts')
  expect(scripts['qa:production']).toBe('jiti scripts/qa-production.ts')
  expect(scripts['qa:report']).toBe('jiti scripts/qa-report.ts')
})

test('the shares of the Production QA workflow are as many as the matrix has, so that no address is left to a share that does not run', () => {
  // Arrange
  const workflow = readProductionQa()
  const { pages } = workflow.jobs
  const command = runCommandsOf(pages).find((run) =>
    run.startsWith('pnpm qa:production'),
  )

  // Act
  const shareCount = /--shard \$\{\{ matrix\.shard \}\}\/(?<count>\d+)/u.exec(
    command ?? '',
  )?.groups?.count

  // Assert
  expect(shareCount).toBe('4')
  expect(pages.strategy?.matrix.shard).toHaveLength(4)
  expect(pages.name).toBe('${{ matrix.engine }} ${{ matrix.shard }}/4')
})
