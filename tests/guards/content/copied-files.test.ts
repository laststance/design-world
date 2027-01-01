import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import {
  copiedFiles,
  hashBytes,
  readSourceLedger,
  type RepositoryFile,
} from '../../../lib/source-ledger.ts'
import { projectFiles } from '../code/git-files.ts'

/**
 * Hashes each path that is a file, so that the test can look each one up in the ledger. A symbolic link is left out,
 * whether it points at a file or a folder: git keeps a link as the path it points at, never the bytes there, and an
 * untracked link to a folder (`git ls-files --others` lists one) would make the read fail with `EISDIR`.
 *
 * @param paths - The paths from the folder, as git lists them.
 * @param folder - The folder the paths start from; the project's root unless given.
 * @returns The files with their hashes and sizes, in the order of the paths.
 */
function hashedFiles(
  paths: readonly string[],
  folder: string = process.cwd(),
): RepositoryFile[] {
  return paths
    .filter((path) => lstatSync(join(folder, path)).isFile())
    .map((path) => {
      const bytes = readFileSync(join(folder, path))
      return { path, hash: hashBytes(bytes), bytes: bytes.length }
    })
}

test('no file of the repository is a copy of a file of the owner’s tried ideas: none has a hash the ledger records', () => {
  // Arrange
  const ledger = readSourceLedger()
  const files = hashedFiles(projectFiles())

  // Act
  const copies = copiedFiles(files, ledger)

  // Assert
  expect(copies).toEqual([])
})

test('hashes the files of a checkout and leaves out a symbolic link to a folder and one to a file, so that an untracked link does not stop the copy check', () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-copied-files-'))
  mkdirSync(join(folder, 'skills'))
  writeFileSync(join(folder, 'notes.txt'), 'a file of the project')
  writeFileSync(join(folder, 'skills', 'verify.md'), 'a file in a folder')
  symlinkSync('skills', join(folder, 'linked-folder'))
  symlinkSync('notes.txt', join(folder, 'linked-file'))

  // Act
  const hashed = hashedFiles(
    ['linked-file', 'linked-folder', 'notes.txt', 'skills/verify.md'],
    folder,
  )
  rmSync(folder, { recursive: true, force: true })

  // Assert
  expect(hashed.map((file) => file.path)).toEqual([
    'notes.txt',
    'skills/verify.md',
  ])
})
