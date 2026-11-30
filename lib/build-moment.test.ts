import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  buildMomentOf,
  recordBuildMoment,
  recordedBuildMoment,
  takeBuildMoment,
} from './build-moment.ts'

test('takes the moment once per command: the first load of the configuration writes it down, a later load past midnight keeps it', () => {
  // Arrange
  const environment: Record<string, string | undefined> = {}

  // Act
  const firstLoad = takeBuildMoment(
    environment,
    new Date('2026-11-30T23:59:59.000Z'),
  )
  const secondLoad = takeBuildMoment(
    environment,
    new Date('2026-12-01T00:00:01.000Z'),
  )

  // Assert
  expect([
    firstLoad.toISOString(),
    secondLoad.toISOString(),
    environment.DESIGN_WORLD_BUILD_MOMENT,
  ]).toEqual([
    '2026-11-30T23:59:59.000Z',
    '2026-11-30T23:59:59.000Z',
    '2026-11-30T23:59:59.000Z',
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
      ).toISOString()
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
