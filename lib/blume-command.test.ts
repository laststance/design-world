import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import { isOneOffBlumeCommand, withOwnProgramPath } from './blume-command.ts'

test('a build, a check and a validation of Blume end, so the content is read once for them; the dev server and any other program read it again', () => {
  // Arrange
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const commandLines = [
    ['node', blume, 'build'],
    ['node', blume, 'check'],
    ['node', blume, '--verbose', 'validate', '--strict'],
    ['node', blume, 'dev'],
    ['node', '/project/node_modules/vitest/vitest.mjs', 'run'],
    ['node'],
  ]

  // Act
  const endings = commandLines.map((argv) => isOneOffBlumeCommand(argv))

  // Assert
  expect(endings).toEqual([true, true, true, false, false, false])
})

test('a link to Blume’s program is known for the program it runs: the command line gets the program’s real path, and a path that is no file stays as given', () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-command-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true })
  })
  writeFileSync(join(folder, 'blume.mjs'), '')
  symlinkSync(join(folder, 'blume.mjs'), join(folder, 'blume-link'))

  // Act
  const linked = withOwnProgramPath([
    'node',
    join(folder, 'blume-link'),
    'build',
  ])
  const missing = withOwnProgramPath(['node', '/no/such/program', 'build'])

  // Assert
  expect(linked[1]?.endsWith('/blume.mjs')).toBe(true)
  expect(linked[2]).toBe('build')
  expect(missing).toEqual(['node', '/no/such/program', 'build'])
})
