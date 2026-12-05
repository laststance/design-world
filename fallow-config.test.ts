import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, matchesGlob } from 'node:path'

import { expect, test } from 'vitest'

import { runFallow } from './fallow-run.ts'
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
  readonly boundary_violations: readonly {
    readonly from_path: string
    readonly to_path: string
    readonly from_zone: string
    readonly to_zone: string
  }[]
}

/** The part of `fallow suppressions --format json` that these tests read. */
interface SuppressionInventory {
  readonly summary: { readonly total: number }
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
    'content/**/meta.ts',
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

test('has fallow architecture fail on a deliberate boundary violation: a file of lib/ that imports a feature and a component that imports a specimen are each reported, with the two zones', () => {
  // Arrange
  const { boundaries } = readConfiguration()
  const fixture = mkdtempSync(join(tmpdir(), 'design-world-violation-'))
  mkdirSync(join(fixture, 'lib'))
  mkdirSync(join(fixture, 'features'))
  mkdirSync(join(fixture, 'components'))
  mkdirSync(join(fixture, 'specimens'))
  writeFileSync(
    join(fixture, 'package.json'),
    '{ "private": true, "type": "module" }\n',
  )
  writeFileSync(
    join(fixture, 'features', 'feature.ts'),
    'export const feature = 1\n',
  )
  writeFileSync(
    join(fixture, 'specimens', 'Specimen.ts'),
    'export const specimen = 2\n',
  )
  writeFileSync(
    join(fixture, 'lib', 'helper.ts'),
    "import { feature } from '../features/feature.ts'\n\nexport const helper = feature\n",
  )
  writeFileSync(
    join(fixture, 'components', 'part.ts'),
    "import { specimen } from '../specimens/Specimen.ts'\n\nexport const part = specimen\n",
  )
  // The fixture takes the project's own boundaries: the rules tried are the ones the project is held to
  writeFileSync(
    join(fixture, '.fallowrc.json'),
    JSON.stringify({
      entry: ['lib/helper.ts', 'components/part.ts'],
      boundaries,
    }),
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
  expect(run.status).toBe(1)
  expect(
    report.boundary_violations.map(
      (violation) =>
        `${violation.from_path} -> ${violation.to_path} (${violation.from_zone} -> ${violation.to_zone})`,
    ),
  ).toEqual([
    'components/part.ts -> specimens/Specimen.ts (components -> specimens)',
    'lib/helper.ts -> features/feature.ts (lib -> features)',
  ])
})

test('the boundaries let a specimen’s own test import the specimen it tests: fallow architecture reports nothing for a test file under specimens/, by the project’s own zones and rules', () => {
  // Arrange
  const { boundaries } = readConfiguration()
  const fixture = mkdtempSync(join(tmpdir(), 'design-world-specimen-test-'))
  mkdirSync(join(fixture, 'specimens', 'drawer'), { recursive: true })
  writeFileSync(
    join(fixture, 'package.json'),
    '{ "private": true, "type": "module" }\n',
  )
  writeFileSync(
    join(fixture, 'specimens', 'drawer', 'row-panel.ts'),
    'export const panel = 1\n',
  )
  writeFileSync(
    join(fixture, 'specimens', 'drawer', 'row-panel.test.ts'),
    "import { panel } from './row-panel.ts'\n\nexport const tested = panel\n",
  )
  // The fixture takes the project's own boundaries: the rules tried are the ones the project is held to
  writeFileSync(
    join(fixture, '.fallowrc.json'),
    JSON.stringify({
      entry: ['specimens/drawer/row-panel.test.ts'],
      boundaries,
    }),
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
  expect(run.status).toBe(0)
  expect([
    report.boundary_violations.length,
    report.boundary_coverage_violations.length,
  ]).toEqual([0, 0])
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
