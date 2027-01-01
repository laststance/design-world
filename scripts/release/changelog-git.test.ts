import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, beforeEach, expect, test } from 'vitest'

import { addedEntryFiles, headCommit, lastVersionTag } from './changelog-git.ts'

/** The repository the tests make in a folder of their own. */
let folder = ''

/**
 * Runs git in the test's repository, as a person with a name and no signing key.
 *
 * @param args - The arguments after `git`.
 * @returns What git printed.
 */
function git(...args: string[]): string {
  return execFileSync(
    'git',
    [
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ],
    { cwd: folder, encoding: 'utf8' },
  )
}

/**
 * Writes a file into the test's repository and commits it with the others written so far.
 *
 * @param path - The file's path from the repository's root.
 * @param message - The commit's message.
 */
function commitFile(path: string, message: string): void {
  mkdirSync(dirname(join(folder, path)), { recursive: true })
  writeFileSync(join(folder, path), `${message}\n`)
  git('add', '.')
  git('commit', '--message', message)
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'changelog-git-'))
  git('init', '--quiet', '--initial-branch=main')
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

test('finds the tag with the highest version number, not the latest in the alphabet: v10 is above v9', () => {
  // Arrange
  commitFile('README.md', 'first')
  git('tag', 'v9')
  git('tag', 'v10')
  git('tag', 'v2')
  git('tag', 'release-candidate')

  // Act
  const tag = lastVersionTag(folder)

  // Assert
  expect(tag).toBe('v10')
})

test('finds no tag in a repository that has none, so that the draft counts from the newest version of the file', () => {
  // Arrange
  commitFile('README.md', 'first')
  git('tag', 'release-candidate')

  // Act
  const tag = lastVersionTag(folder)

  // Assert
  expect(tag).toBeUndefined()
})

test('lists the entry files added since a tag, and none that were only changed or are outside the entries folder', () => {
  // Arrange
  commitFile('content/atlas/components/drawer.mdx', 'drawer')
  commitFile('content/licence.mdx', 'licence')
  git('tag', 'v1')
  commitFile('content/atlas/components/toast.mdx', 'toast')
  commitFile('content/atlas/layout/sidebar.mdx', 'sidebar')
  commitFile('content/atlas/components/drawer.mdx', 'drawer changed')
  commitFile('content/about.mdx', 'about')

  // Act
  const added = addedEntryFiles(folder, 'v1')

  // Assert
  expect(added).toEqual([
    'content/atlas/components/toast.mdx',
    'content/atlas/layout/sidebar.mdx',
  ])
})

test('counts a file moved to another area as no addition', () => {
  // Arrange
  commitFile('content/atlas/components/toast.mdx', 'toast')
  git('tag', 'v1')
  mkdirSync(join(folder, 'content/atlas/patterns'), { recursive: true })
  git(
    'mv',
    'content/atlas/components/toast.mdx',
    'content/atlas/patterns/toast.mdx',
  )
  git('commit', '--message', 'move toast')

  // Act
  const added = addedEntryFiles(folder, 'v1')

  // Assert
  expect(added).toEqual([])
})

test('names the commit now checked out by seven characters of its hash', () => {
  // Arrange
  commitFile('README.md', 'first')
  const full = git('rev-parse', 'HEAD').trim()

  // Act
  const short = headCommit(folder)

  // Assert
  expect(short).toBe(full.slice(0, 7))
})

test('fails on a reference the repository does not have, saying what git said', () => {
  // Arrange
  commitFile('README.md', 'first')

  // Act
  const ask = () => addedEntryFiles(folder, 'v99')

  // Assert
  expect(ask).toThrow("fatal: bad revision 'v99..HEAD'")
})
