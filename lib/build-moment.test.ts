import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  buildMomentOf,
  buildMomentOr,
  recordBuildMoment,
  recordedBuildMoment,
  takeBuildMoment,
} from './build-moment.ts'

test('takes the moment once per command: the first load of the configuration writes it down, a later load past midnight keeps it', () => {
  // Arrange
  const build = ['node', '/project/node_modules/blume/bin/blume.mjs', 'build']
  const environment: Record<string, string | undefined> = {}

  // Act
  const firstLoad = takeBuildMoment(
    environment,
    new Date('2026-11-30T23:59:59.000Z'),
    build,
  )
  const secondLoad = takeBuildMoment(
    environment,
    new Date('2026-12-01T00:00:01.000Z'),
    build,
  )

  // Assert
  expect([
    firstLoad?.toISOString(),
    secondLoad?.toISOString(),
    environment.DESIGN_WORLD_BUILD_MOMENT,
  ]).toEqual([
    '2026-11-30T23:59:59.000Z',
    '2026-11-30T23:59:59.000Z',
    '2026-11-30T23:59:59.000Z',
  ])
})

test('takes no moment in the dev server, which goes on for days, so that a check and a page there judge from the clock as they run, and pins one in a build', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const devEnvironment: Record<string, string | undefined> = {}
  const buildEnvironment: Record<string, string | undefined> = {}
  const started = new Date('2026-11-30T23:00:00.000Z')
  const dayAndAHalfLater = new Date('2026-12-02T11:00:00.000Z')

  // Act
  const devMoment = takeBuildMoment(devEnvironment, started, [
    'node',
    blume,
    'dev',
  ])
  const buildMoment = takeBuildMoment(buildEnvironment, started, [
    'node',
    blume,
    'build',
  ])

  // Assert
  // The dev server writes nothing down: its check and its page read the clock of a day and a half later
  expect([
    devMoment,
    devEnvironment.DESIGN_WORLD_BUILD_MOMENT,
    buildMomentOr(devEnvironment, dayAndAHalfLater).toISOString(),
    buildMomentOf(devEnvironment, dayAndAHalfLater, [
      'node',
      blume,
      'dev',
    ]).toISOString(),
    buildMoment?.toISOString(),
    buildMomentOr(buildEnvironment, dayAndAHalfLater).toISOString(),
    buildMomentOf(buildEnvironment, dayAndAHalfLater, [
      'node',
      blume,
      'build',
    ]).toISOString(),
  ]).toEqual([
    null,
    undefined,
    '2026-12-02T11:00:00.000Z',
    '2026-12-02T11:00:00.000Z',
    '2026-11-30T23:00:00.000Z',
    '2026-11-30T23:00:00.000Z',
    '2026-11-30T23:00:00.000Z',
  ])
})

test('holds a moment given to the dev server for its every check and page, as a build holds it', () => {
  // Arrange
  const dev = ['node', '/project/node_modules/blume/bin/blume.mjs', 'dev']
  const environment = { DESIGN_WORLD_BUILD_MOMENT: '2026-11-27T12:00:00.000Z' }
  const dayAndAHalfLater = new Date('2026-12-02T11:00:00.000Z')

  // Act
  const moments = [
    takeBuildMoment(environment, new Date('2026-11-30T23:00:00.000Z'), dev),
    buildMomentOr(environment, dayAndAHalfLater),
    buildMomentOf(environment, dayAndAHalfLater, dev),
  ].map((moment) => moment?.toISOString())

  // Assert
  expect(moments).toEqual([
    '2026-11-27T12:00:00.000Z',
    '2026-11-27T12:00:00.000Z',
    '2026-11-27T12:00:00.000Z',
  ])
})

test('builds at the moment the environment gives, and refuses one that is no instant written the ISO way', () => {
  // Arrange
  const environments = [
    { DESIGN_WORLD_BUILD_MOMENT: '2026-11-27T12:00:00.000Z' },
    { DESIGN_WORLD_BUILD_MOMENT: '2026-11-27' },
    { DESIGN_WORLD_BUILD_MOMENT: '2026-13-45T12:00:00.000Z' },
  ]

  // Act
  const moments = environments.map((environment) => {
    try {
      return takeBuildMoment(
        environment,
        new Date('2026-11-30T09:00:00.000Z'),
        ['node', '/project/node_modules/blume/bin/blume.mjs', 'build'],
      )?.toISOString()
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(moments).toEqual([
    '2026-11-27T12:00:00.000Z',
    'DESIGN_WORLD_BUILD_MOMENT holds "2026-11-27", which is no instant written as 2026-11-30T12:00:00.000Z.',
    'DESIGN_WORLD_BUILD_MOMENT holds "2026-13-45T12:00:00.000Z", which is no instant written as 2026-11-30T12:00:00.000Z.',
  ])
})

test('refuses a given moment on a day or at a time the calendar does not have, which the clock would read as a later one, and takes a real leap day', () => {
  // Arrange
  const environments = [
    { DESIGN_WORLD_BUILD_MOMENT: '2026-02-29T12:00:00.000Z' },
    { DESIGN_WORLD_BUILD_MOMENT: '2026-02-30T12:00:00.000Z' },
    { DESIGN_WORLD_BUILD_MOMENT: '2026-11-30T24:00:00.000Z' },
    { DESIGN_WORLD_BUILD_MOMENT: '2028-02-29T12:00:00Z' },
  ]

  // Act
  const moments = environments.map((environment) => {
    try {
      return takeBuildMoment(
        environment,
        new Date('2026-11-30T09:00:00.000Z'),
        ['node', '/project/node_modules/blume/bin/blume.mjs', 'build'],
      )?.toISOString()
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(moments).toEqual([
    'DESIGN_WORLD_BUILD_MOMENT holds "2026-02-29T12:00:00.000Z", which is no instant written as 2026-11-30T12:00:00.000Z.',
    'DESIGN_WORLD_BUILD_MOMENT holds "2026-02-30T12:00:00.000Z", which is no instant written as 2026-11-30T12:00:00.000Z.',
    'DESIGN_WORLD_BUILD_MOMENT holds "2026-11-30T24:00:00.000Z", which is no instant written as 2026-11-30T12:00:00.000Z.',
    '2028-02-29T12:00:00.000Z',
  ])
})

test('takes the moment itself when the variable is set to nothing, as a script that clears it leaves it, instead of stopping the command', () => {
  // Arrange
  const environment: Record<string, string | undefined> = {
    DESIGN_WORLD_BUILD_MOMENT: '',
  }

  // Act
  const moment = takeBuildMoment(
    environment,
    new Date('2026-11-30T09:00:00.000Z'),
    ['node', '/project/node_modules/blume/bin/blume.mjs', 'build'],
  )

  // Assert
  expect([
    moment?.toISOString(),
    environment.DESIGN_WORLD_BUILD_MOMENT,
  ]).toEqual(['2026-11-30T09:00:00.000Z', '2026-11-30T09:00:00.000Z'])
})

test("judges the content from the build's moment when the environment carries one, and from the clock when it carries none or an empty one", () => {
  // Arrange
  const clock = new Date('2026-12-08T09:00:00.000Z')
  const environments = [
    { DESIGN_WORLD_BUILD_MOMENT: '2026-12-10T12:00:00.000Z' },
    {},
    { DESIGN_WORLD_BUILD_MOMENT: '' },
  ]

  // Act
  const moments = environments.map((environment) =>
    buildMomentOr(environment, clock).toISOString(),
  )

  // Assert
  expect(moments).toEqual([
    '2026-12-10T12:00:00.000Z',
    '2026-12-08T09:00:00.000Z',
    '2026-12-08T09:00:00.000Z',
  ])
})

test('gives a page the moment the build took, and refuses to judge from no moment at all', () => {
  // Arrange
  const environments = [
    { DESIGN_WORLD_BUILD_MOMENT: '2026-11-30T23:59:59.000Z' },
    {},
  ]

  // Act
  const moments = environments.map((environment) => {
    try {
      return buildMomentOf(environment).toISOString()
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(moments).toEqual([
    '2026-11-30T23:59:59.000Z',
    'DESIGN_WORLD_BUILD_MOMENT is not set: blume.config.ts sets it when Blume loads it, before anything is rendered.',
  ])
})

test("records the build's moment in its runtime folder, where a test reads the same moment back", () => {
  // Arrange
  const runtimeFolder = mkdtempSync(join(tmpdir(), 'design-world-runtime-'))
  onTestFinished(() => {
    rmSync(runtimeFolder, { recursive: true, force: true })
  })

  // Act
  recordBuildMoment(runtimeFolder, new Date('2026-11-30T23:59:59.000Z'))
  const recorded = recordedBuildMoment(runtimeFolder)

  // Assert
  expect([
    readFileSync(join(runtimeFolder, 'design-world-build-moment.txt'), 'utf8'),
    recorded.toISOString(),
  ]).toEqual(['2026-11-30T23:59:59.000Z\n', '2026-11-30T23:59:59.000Z'])
})

test("records the build's moment in place of a link at the record's name, and never writes the file elsewhere that the link points to", () => {
  // Arrange
  const runtimeFolder = mkdtempSync(join(tmpdir(), 'design-world-runtime-'))
  const elsewhere = mkdtempSync(join(tmpdir(), 'design-world-elsewhere-'))
  onTestFinished(() => {
    rmSync(runtimeFolder, { recursive: true, force: true })
    rmSync(elsewhere, { recursive: true, force: true })
  })
  writeFileSync(join(elsewhere, 'notes.txt'), "The owner's notes.\n")
  symlinkSync(
    join(elsewhere, 'notes.txt'),
    join(runtimeFolder, 'design-world-build-moment.txt'),
  )

  // Act
  recordBuildMoment(runtimeFolder, new Date('2026-11-30T23:59:59.000Z'))

  // Assert
  // The file elsewhere is as it was; the record is a file of its own, the only one in the folder
  expect([
    readFileSync(join(elsewhere, 'notes.txt'), 'utf8'),
    lstatSync(
      join(runtimeFolder, 'design-world-build-moment.txt'),
    ).isSymbolicLink(),
    readFileSync(join(runtimeFolder, 'design-world-build-moment.txt'), 'utf8'),
    readdirSync(runtimeFolder),
  ]).toEqual([
    "The owner's notes.\n",
    false,
    '2026-11-30T23:59:59.000Z\n',
    ['design-world-build-moment.txt'],
  ])
})

test("stops the build when a folder stands at the record's name, and leaves no file of its own behind", () => {
  // Arrange
  const runtimeFolder = mkdtempSync(join(tmpdir(), 'design-world-runtime-'))
  onTestFinished(() => {
    rmSync(runtimeFolder, { recursive: true, force: true })
  })
  mkdirSync(join(runtimeFolder, 'design-world-build-moment.txt'))

  // Act
  const code = (() => {
    try {
      recordBuildMoment(runtimeFolder, new Date('2026-11-30T23:59:59.000Z'))
      return 'recorded'
    } catch (error) {
      return error instanceof Error && 'code' in error ? error.code : null
    }
  })()

  // Assert
  expect([code, readdirSync(runtimeFolder)]).toEqual([
    'EISDIR',
    ['design-world-build-moment.txt'],
  ])
})

test('refuses a runtime folder whose build recorded no moment, or a record that is no instant, naming the file', () => {
  // Arrange
  const emptyFolder = mkdtempSync(join(tmpdir(), 'design-world-runtime-'))
  const wrongFolder = mkdtempSync(join(tmpdir(), 'design-world-runtime-'))
  onTestFinished(() => {
    rmSync(emptyFolder, { recursive: true, force: true })
    rmSync(wrongFolder, { recursive: true, force: true })
  })
  writeFileSync(
    join(wrongFolder, 'design-world-build-moment.txt'),
    'yesterday\n',
  )

  // Act
  const messages = [emptyFolder, wrongFolder].map((folder) => {
    try {
      return recordedBuildMoment(folder).toISOString()
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(messages).toEqual([
    `${join(emptyFolder, 'design-world-build-moment.txt')} does not exist: build the site there again, and the build records its moment.`,
    `${join(wrongFolder, 'design-world-build-moment.txt')} holds "yesterday", which is no instant written as 2026-11-30T12:00:00.000Z.`,
  ])
})
