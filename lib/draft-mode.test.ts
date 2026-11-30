import { expect, test } from 'vitest'

import { blumeShowsDrafts, draftSwitchProblem } from './draft-mode.ts'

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
    'This command shows draft pages (blume dev, blume sync, or --preview), but DESIGN_WORLD_SHOW_DRAFTS is not 1: the draft pages would render without their variants. Run pnpm dev or pnpm build:review, which set it.',
  )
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
