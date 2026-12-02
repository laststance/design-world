import { spawnSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, matchesGlob } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'

/** The keys that `.fallowrc.json` may hold: entry points, zones and boundary rules, and nothing that sets a threshold. */
const ALLOWED_CONFIGURATION_KEYS = [
  '$schema',
  'minimumVersion',
  'framework',
  'ignoreDependencies',
  'dynamicallyLoaded',
  'boundaries',
]

/** The parts of `.fallowrc.json` that these tests read. */
interface FallowConfiguration {
  readonly framework: readonly {
    readonly name: string
    readonly entryPoints: readonly string[]
  }[]
  readonly ignoreDependencies: readonly string[]
  readonly boundaries: {
    readonly zones: readonly { readonly name: string }[]
    readonly rules: readonly unknown[]
    readonly coverage: unknown
  }
}

/** What `fallow list --boundaries --format json` reports of the zones. */
interface BoundaryList {
  readonly boundaries: {
    readonly zone_count: number
    readonly zones: readonly {
      readonly name: string
      readonly file_count: number
    }[]
  }
}

/** The part of `fallow architecture --format json` that these tests read. */
interface ArchitectureReport {
  readonly boundary_coverage_violations: readonly { readonly path: string }[]
}

/** The part of `fallow suppressions --format json` that these tests read. */
interface SuppressionInventory {
  readonly summary: { readonly total: number }
}

/** The fallow binary the project installs. */
const FALLOW = fileURLToPath(
  new URL('./node_modules/.bin/fallow', import.meta.url),
)

/**
 * Runs the installed fallow in a folder, as `pnpm exec fallow` would.
 *
 * @param args - The fallow arguments, ending with `--format json`.
 * @param folder - Where to run it: the project's root, or a fixture project.
 * @returns The exit status and what fallow printed to its output (its progress notes go to stderr).
 * @throws When fallow cannot start.
 */
function runFallow(
  args: readonly string[],
  folder: string,
): { status: number; stdout: string } {
  const run = spawnSync(FALLOW, args, { cwd: folder, encoding: 'utf8' })
  // A run that could not start has no status, and no test may take it for the answer "no issue"
  if (run.status === null) {
    throw new Error(`fallow ${args.join(' ')} did not run: ${run.stderr}`)
  }
  return { status: run.status, stdout: run.stdout }
}

/**
 * Reads `.fallowrc.json`.
 *
 * @returns The configuration, as the file holds it.
 */
function readConfiguration(): FallowConfiguration {
  const configuration: FallowConfiguration = JSON.parse(
    readFileSync('.fallowrc.json', 'utf8'),
  )
  return configuration
}

test('holds fallow at its defaults: .fallowrc.json sets no threshold, no ignored finding and no override, no baseline file or flag exists, and no file holds a suppression marker', () => {
  // Arrange
  const configurationKeys = Object.keys(readConfiguration())
  const files = projectFiles()
  const sourceFiles = files.filter((file) =>
    /\.(?:ts|tsx|mjs|astro)$/u.test(file),
  )
  const commandFiles = files.filter(
    (file) => file === 'package.json' || /^\.github\/.+\.ya?ml$/u.test(file),
  )
  // A marker is a comment that opens with a word that tells a tool to look away (the opener keeps this file clear of it)
  const markerComment =
    /(?:\/\/|\/\*|<!--)\s*(?:fallow-ignore|eslint-disable|@ts-ignore|@ts-nocheck|@ts-expect-error|v8 ignore|c8 ignore|istanbul ignore|prettier-ignore)/u
  const baselineFlag = /--(?:save-)?(?:regression-)?baseline/u

  // Act
  const keysBeyondTheAllowedOnes = configurationKeys.filter(
    (key) => !ALLOWED_CONFIGURATION_KEYS.includes(key),
  )
  const baselineFiles = files.filter((file) => /baseline/iu.test(file))
  const filesWithABaselineFlag = commandFiles.filter((file) =>
    baselineFlag.test(readFileSync(file, 'utf8')),
  )
  const filesWithAMarker = sourceFiles.filter((file) =>
    markerComment.test(readFileSync(file, 'utf8')),
  )
  const inventory: SuppressionInventory = JSON.parse(
    runFallow(['suppressions', '--format', 'json'], '.').stdout,
  )

  // Assert
  expect(keysBeyondTheAllowedOnes).toEqual([])
  expect(baselineFiles).toEqual([])
  expect(filesWithABaselineFlag).toEqual([])
  expect(filesWithAMarker).toEqual([])
  expect(inventory.summary.total).toBe(0)
})

test("names Blume's folders as fallow entry points (content, pages and the variant files' endpoints) and ignores the astro:* and blume:* virtual modules, each entry-point pattern matching a file", () => {
  // Arrange
  const configuration = readConfiguration()
  const blume = configuration.framework.find(
    (framework) => framework.name === 'blume',
  )
  const files = projectFiles()

  // Act
  const patternsWithNoFile = (blume?.entryPoints ?? []).filter(
    (pattern) => !files.some((file) => matchesGlob(file, pattern)),
  )

  // Assert
  expect(blume?.entryPoints).toEqual([
    'content/**/*.{md,mdx}',
    'pages/**/*.astro',
    'features/variant-files/*-endpoint.ts',
  ])
  expect(patternsWithNoFile).toEqual([])
  expect(configuration.ignoreDependencies).toEqual(['astro:*', 'blume:*'])
})

test('has fallow architecture fail for a source file that no zone holds: requireAllFiles is on in .fallowrc.json, and a folder that no zone names is reported', () => {
  // Arrange
  const { boundaries } = readConfiguration()
  const fixture = mkdtempSync(join(tmpdir(), 'design-world-zones-'))
  mkdirSync(join(fixture, 'lib'))
  mkdirSync(join(fixture, 'stray'))
  writeFileSync(
    join(fixture, 'package.json'),
    '{ "private": true, "type": "module" }\n',
  )
  writeFileSync(join(fixture, 'lib', 'a.ts'), 'export const a = 1\n')
  writeFileSync(join(fixture, 'stray', 'b.ts'), 'export const b = 2\n')
  // The fixture takes the project's own boundaries, so that a change of them changes what the fixture shows
  writeFileSync(
    join(fixture, '.fallowrc.json'),
    JSON.stringify({ entry: ['lib/a.ts', 'stray/b.ts'], boundaries }),
  )

  // Act
  let run: { status: number; stdout: string }
  try {
    run = runFallow(
      ['architecture', '--fail-on-issues', '--format', 'json'],
      fixture,
    )
  } finally {
    rmSync(fixture, { recursive: true })
  }
  const report: ArchitectureReport = JSON.parse(run.stdout)

  // Assert
  expect(boundaries.coverage).toEqual({ requireAllFiles: true })
  expect(run.status).toBe(1)
  expect(
    report.boundary_coverage_violations.map((violation) => violation.path),
  ).toEqual(['stray/b.ts'])
})

test('fails when a boundary zone matches no file: every zone of .fallowrc.json holds at least one file, as fallow counts them', () => {
  // Arrange
  const { boundaries } = readConfiguration()

  // Act
  const listing: BoundaryList = JSON.parse(
    runFallow(['list', '--boundaries', '--format', 'json'], '.').stdout,
  )
  const zonesWithNoFile = listing.boundaries.zones
    .filter((zone) => zone.file_count === 0)
    .map((zone) => zone.name)

  // Assert
  expect(listing.boundaries.zone_count).toBe(boundaries.zones.length)
  expect(listing.boundaries.zones.map((zone) => zone.name)).toEqual(
    boundaries.zones.map((zone) => zone.name),
  )
  expect(zonesWithNoFile).toEqual([])
})
