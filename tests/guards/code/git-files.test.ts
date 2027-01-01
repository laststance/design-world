import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import { projectFiles } from './git-files.ts'

test('lists a file git does not track yet in its place among the tracked ones, by path, so that a guard that reads the list holds the same before and after a commit', () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-git-files-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true })
  })
  execFileSync('git', ['init', '--quiet'], { cwd: folder })
  writeFileSync(join(folder, 'a.ts'), '')
  writeFileSync(join(folder, 'c.ts'), '')
  execFileSync('git', ['add', 'a.ts', 'c.ts'], { cwd: folder })
  writeFileSync(join(folder, 'b.ts'), '')

  // Act
  const files = projectFiles(folder)

  // Assert
  expect(files).toEqual(['a.ts', 'b.ts', 'c.ts'])
})

test('leaves out what the project’s .gitignore ignores, tracked or not', () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-git-files-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true })
  })
  execFileSync('git', ['init', '--quiet'], { cwd: folder })
  writeFileSync(join(folder, '.gitignore'), 'private/\n')
  writeFileSync(join(folder, 'a.ts'), '')
  execFileSync('mkdir', ['private'], { cwd: folder })
  writeFileSync(join(folder, 'private', 'notes.ts'), '')

  // Act
  const files = projectFiles(folder)

  // Assert
  expect(files).toEqual(['.gitignore', 'a.ts'])
})
