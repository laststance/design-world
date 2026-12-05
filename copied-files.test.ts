import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'
import {
  copiedFiles,
  hashBytes,
  readSourceLedger,
  type RepositoryFile,
} from './lib/source-ledger.ts'

/**
 * Hashes every file git tracks or would add, so that the test can look each one up in the ledger.
 *
 * @returns The files with their hashes and sizes, in the order of their paths.
 */
function hashedProjectFiles(): RepositoryFile[] {
  return projectFiles().map((path) => {
    const bytes = readFileSync(path)
    return { path, hash: hashBytes(bytes), bytes: bytes.length }
  })
}

test('no file of the repository is a copy of a file of the owner’s tried ideas: none has a hash the ledger records', () => {
  // Arrange
  const ledger = readSourceLedger()
  const files = hashedProjectFiles()

  // Act
  const copies = copiedFiles(files, ledger)

  // Assert
  expect(copies).toEqual([])
})
