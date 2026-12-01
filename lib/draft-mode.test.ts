import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  blumeShowsDrafts,
  draftSwitchProblem,
  isBlumeDevServer,
  isOneOffBlumeCommand,
  withOwnProgramPath,
} from './draft-mode.ts'

test('Blume shows drafts in dev, in sync and under --preview, and leaves them out of a plain build or check', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    ['node', blume, 'dev'],
    ['node', blume, 'sync'],
    ['node', blume, 'build', '--preview'],
    ['node', blume, 'check', '--strict', '--preview'],
    ['node', blume, 'build'],
    ['node', blume, 'check', '--strict'],
    ['node', blume, 'preview', '--host', '127.0.0.1'],
  ]

  // Act
  const shown = runs.map((argv) => blumeShowsDrafts(argv))

  // Assert
  expect(shown).toEqual([true, true, true, true, false, false, false])
})

test('says nothing of drafts for a program that is not Blume: a test runner, a script, a bare node', () => {
  // Arrange
  const runs = [
    ['node', '/project/node_modules/vitest/vitest.mjs', 'run'],
    [
      'node',
      '/project/node_modules/jiti/lib/jiti-cli.mjs',
      'scripts/record-specimens.ts',
    ],
    ['node'],
  ]

  // Act
  const shown = runs.map((argv) => blumeShowsDrafts(argv))

  // Assert
  expect(shown).toEqual([undefined, undefined, undefined])
})

test('refuses a production build with the draft variable set: it would ship the specimens of drafts', () => {
  // Arrange
  const argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'build']

  // Act
  const problem = draftSwitchProblem({ argv, showDrafts: true })

  // Assert
  expect(problem).toBe(
    'DESIGN_WORLD_SHOW_DRAFTS=1 is set, but this command leaves draft pages out (it has no --preview): the build would ship the specimens, variant files and stills of drafts whose pages are not in it. Run pnpm build:review for a build that shows drafts, or unset the variable.',
  )
})

test('refuses a command that shows drafts without the draft variable: the pages would have no variants', () => {
  // Arrange
  const argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'dev']

  // Act
  const problem = draftSwitchProblem({ argv, showDrafts: false })

  // Assert
  expect(problem).toBe(
    'This command shows draft pages (blume dev, sync, translate, version with an id, or --preview), but DESIGN_WORLD_SHOW_DRAFTS is not 1: the draft pages would be read without their variants. Run pnpm dev or pnpm build:review, which set it, or set it for this command.',
  )
})

test("Blume shows drafts also in translate and in version with a version's id, which scan the content as the dev server does, and not in version alone, which lists the versions", () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    ['node', blume, 'translate'],
    ['node', blume, 'version', 'v1.0'],
    ['node', blume, 'version', '--force', 'v1.0'],
    ['node', blume, 'version'],
    ['node', blume, 'version', '--force'],
  ]

  // Act
  const shown = runs.map((argv) => blumeShowsDrafts(argv))

  // Assert
  expect(shown).toEqual([true, true, true, false, false])
})

test("Blume shows drafts in a cut of a version whose id follows a bare --, which Blume reads as the version's id too, and not in version followed by a bare -- alone", () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    ['node', blume, 'version', '--', 'v1.0'],
    ['node', blume, 'version', '--force', '--', 'v1.0'],
    ['node', blume, 'version', '--'],
  ]

  // Act
  const shown = runs.map((argv) => blumeShowsDrafts(argv))

  // Assert
  expect(shown).toEqual([true, true, false])
})

test('refuses a translation or a cut of a version without the draft variable: Blume reads the draft pages there too', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    ['node', blume, 'translate'],
    ['node', blume, 'version', 'v1.0'],
    ['node', blume, 'version'],
  ]

  // Act
  const problems = runs.map((argv) =>
    draftSwitchProblem({ argv, showDrafts: false }),
  )

  // Assert
  expect(problems).toEqual([
    'This command shows draft pages (blume dev, sync, translate, version with an id, or --preview), but DESIGN_WORLD_SHOW_DRAFTS is not 1: the draft pages would be read without their variants. Run pnpm dev or pnpm build:review, which set it, or set it for this command.',
    'This command shows draft pages (blume dev, sync, translate, version with an id, or --preview), but DESIGN_WORLD_SHOW_DRAFTS is not 1: the draft pages would be read without their variants. Run pnpm dev or pnpm build:review, which set it, or set it for this command.',
    null,
  ])
})

test('finds nothing wrong when the two switches agree, or outside Blume', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const pairs = [
    { argv: ['node', blume, 'build'], showDrafts: false },
    { argv: ['node', blume, 'build', '--preview'], showDrafts: true },
    { argv: ['node', blume, 'dev'], showDrafts: true },
    {
      argv: ['node', '/project/node_modules/vitest/vitest.mjs'],
      showDrafts: true,
    },
  ]

  // Act
  const problems = pairs.map((pair) => draftSwitchProblem(pair))

  // Assert
  expect(problems).toEqual([null, null, null, null])
})

test("knows the program of the installed Blume: one it took for another program would turn the drafts' check off", () => {
  // Arrange
  const installed: unknown = JSON.parse(
    readFileSync('node_modules/blume/package.json', 'utf8'),
  )
  const program =
    typeof installed === 'object' && installed !== null && 'bin' in installed
      ? Object.values(installed.bin ?? {})
      : []

  // Act
  const shown = program.map((path) =>
    blumeShowsDrafts([
      'node',
      `/project/node_modules/blume/${String(path)}`,
      'dev',
    ]),
  )

  // Assert
  expect(shown).toEqual([true])
})

test('refuses --preview with a value or taken back, whatever the draft variable says: the check reads only whether it is there', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    { argv: ['node', blume, 'build', '--preview=true'], showDrafts: false },
    { argv: ['node', blume, 'build', '--preview=false'], showDrafts: true },
    { argv: ['node', blume, 'build', '--no-preview=0'], showDrafts: false },
    {
      argv: ['node', blume, 'build', '--preview', '--no-preview'],
      showDrafts: true,
    },
    { argv: ['node', blume, 'build', '--no-preview'], showDrafts: false },
  ]

  // Act
  const problems = runs.map((run) => draftSwitchProblem(run))

  // Assert
  expect(problems).toEqual([
    'Write --preview without a value, or leave it out: a value or --no-preview would decide whether the build holds drafts without this check seeing it.',
    'Write --preview without a value, or leave it out: a value or --no-preview would decide whether the build holds drafts without this check seeing it.',
    'Write --preview without a value, or leave it out: a value or --no-preview would decide whether the build holds drafts without this check seeing it.',
    'Write --preview without a value, or leave it out: a value or --no-preview would decide whether the build holds drafts without this check seeing it.',
    'Write --preview without a value, or leave it out: a value or --no-preview would decide whether the build holds drafts without this check seeing it.',
  ])
})

test('a command of Blume that ends reads the content once; the dev server, and any other program, each time', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    ['node', blume, 'build'],
    ['node', blume, 'check', '--strict'],
    ['node', blume, 'sync'],
    ['node', blume, 'dev'],
    ['node', '/project/node_modules/vitest/vitest.mjs', 'run'],
    ['node'],
  ]

  // Act
  const once = runs.map((argv) => isOneOffBlumeCommand(argv))

  // Assert
  expect(once).toEqual([true, true, true, false, false, false])
})

test('knows the dev server, which goes on for days, from every command of Blume that ends and from any other program', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    ['node', blume, 'dev'],
    ['node', blume, 'dev', '--port', '4322'],
    ['node', blume, 'build'],
    ['node', blume, 'check', '--strict'],
    ['node', blume, 'preview'],
    ['node', blume, 'build', '--', 'dev'],
    ['node', '/project/node_modules/vitest/vitest.mjs', 'dev'],
    ['node'],
  ]

  // Act
  const isDevServer = runs.map((argv) => isBlumeDevServer(argv))

  // Assert
  expect(isDevServer).toEqual([
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
})

test('refuses --preview where Blume does not read it, before the command or after a bare --: the build would hold draft specimens without their pages', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    { argv: ['node', blume, '--preview', 'build'], showDrafts: true },
    { argv: ['node', blume, 'build', '--', '--preview'], showDrafts: true },
    { argv: ['node', blume, 'build', '--', '--preview'], showDrafts: false },
    {
      argv: ['node', blume, 'build', '--preview', '--', '--no-preview'],
      showDrafts: true,
    },
    { argv: ['node', blume, '--preview'], showDrafts: true },
  ]

  // Act
  const problems = runs.map((run) => draftSwitchProblem(run))

  // Assert
  expect(problems).toEqual([
    'Write --preview after the command and before any --: Blume reads it nowhere else, and would leave the draft pages out.',
    'Write --preview after the command and before any --: Blume reads it nowhere else, and would leave the draft pages out.',
    'Write --preview after the command and before any --: Blume reads it nowhere else, and would leave the draft pages out.',
    'Write --preview after the command and before any --: Blume reads it nowhere else, and would leave the draft pages out.',
    'Write --preview after the command and before any --: Blume reads it nowhere else, and would leave the draft pages out.',
  ])
})

test('reads the command past the flags before it, and what follows a bare -- as no flag', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const runs = [
    ['node', blume, '--verbose', 'dev'],
    ['node', blume, 'build', '--strict', '--preview'],
    ['node', blume, 'build', '--', '--preview'],
    ['node', blume],
  ]

  // Act
  const shown = runs.map((argv) => blumeShowsDrafts(argv))

  // Assert
  expect(shown).toEqual([true, true, false, false])
})

test('knows Blume when it is started through a link, as some package managers do', () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-program-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true })
  })
  mkdirSync(join(folder, 'node_modules/blume/bin'), { recursive: true })
  mkdirSync(join(folder, 'node_modules/.bin'))
  writeFileSync(join(folder, 'node_modules/blume/bin/blume.mjs'), '')
  const link = join(folder, 'node_modules/.bin/blume')
  symlinkSync(join(folder, 'node_modules/blume/bin/blume.mjs'), link)

  // Act
  const shown = [
    blumeShowsDrafts(['node', link, 'dev']),
    blumeShowsDrafts(withOwnProgramPath(['node', link, 'dev'])),
  ]

  // Assert
  expect(shown).toEqual([undefined, true])
})

test('leaves a command line as it is whose program is no file, or that names none', () => {
  // Arrange
  const lines = [['node', '[eval]'], ['node']]

  // Act
  const taken = lines.map((line) => withOwnProgramPath(line))

  // Assert
  expect(taken).toEqual([['node', '[eval]'], ['node']])
})
