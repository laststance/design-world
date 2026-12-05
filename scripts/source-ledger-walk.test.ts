import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  FOUND_DESIGNS_HOME_FOLDER,
  FOUND_DESIGNS_PROJECT_FOLDER,
  LEFT_OUT_FILES,
  filesOfSession,
  LEFT_OUT_FOLDERS,
  SESSION_ROOTS,
  foundDesignsFolder,
  walkFoundDesigns,
  walkSession,
} from './source-ledger-walk.ts'

/**
 * Makes a home folder with a session folder in it, and removes it when the test ends.
 *
 * @returns The home folder's path.
 */
function homeWithSession(): string {
  const home = mkdtempSync(join(tmpdir(), 'design-world-ledger-walk-'))
  onTestFinished(() => {
    rmSync(home, { recursive: true })
  })
  mkdirSync(join(home, 'trials'))
  return home
}

test('hashes every file of a session, in its folders too, so that no file of the owner’s can go without a row', () => {
  // Arrange
  const home = homeWithSession()
  mkdirSync(join(home, 'trials', 'idea'))
  writeFileSync(join(home, 'trials', 'top.txt'), 'abc')
  writeFileSync(join(home, 'trials', 'idea', 'deep.txt'), '')

  // Act
  const walked = walkSession(home, { path: 'trials', nested: [] })

  // Assert
  expect(walked.files.toSorted()).toEqual([
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  ])
})

test('leaves out installed dependencies, built output, the profile a run wrote and the files the system writes', () => {
  // Arrange
  const home = homeWithSession()
  // Each folder the walk leaves out gets a file inside it
  for (const folder of Object.keys(LEFT_OUT_FOLDERS)) {
    mkdirSync(join(home, 'trials', folder, 'inner'), { recursive: true })
    writeFileSync(join(home, 'trials', folder, 'inner', 'out.txt'), folder)
  }
  writeFileSync(join(home, 'trials', LEFT_OUT_FILES[0] ?? ''), 'system')
  writeFileSync(join(home, 'trials', 'kept.txt'), 'abc')

  // Act
  const walked = walkSession(home, { path: 'trials', nested: [] })

  // Assert
  expect(walked.files).toEqual([
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  ])
  expect(Object.keys(LEFT_OUT_FOLDERS)).toEqual([
    'node_modules',
    'dist',
    'user-data',
  ])
  expect(LEFT_OUT_FILES).toEqual(['.DS_Store'])
})

test('leaves out the folder of a nested session, which is a session of its own, but keeps a folder of the same name elsewhere', () => {
  // Arrange
  const home = homeWithSession()
  mkdirSync(join(home, 'trials', '_archived'))
  mkdirSync(join(home, 'trials', 'idea', '_archived'), { recursive: true })
  writeFileSync(join(home, 'trials', '_archived', 'old.txt'), 'old')
  writeFileSync(join(home, 'trials', 'idea', '_archived', 'kept.txt'), 'abc')

  // Act
  const walked = walkSession(home, { path: 'trials', nested: ['_archived'] })

  // Assert
  expect(walked.files).toEqual([
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  ])
})

test('knows a session by its manifest file when it has one', () => {
  // Arrange
  const home = homeWithSession()
  writeFileSync(join(home, 'trials', '.manifest.json'), '{}')
  writeFileSync(join(home, 'trials', 'other.txt'), 'abc')

  // Act
  const walked = walkSession(home, { path: 'trials', nested: [] })

  // Assert
  expect(walked.manifest).toBe(
    '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a',
  )
})

test('knows a session without a manifest by the listing of the files directly in its folder, not of the folders in it', () => {
  // Arrange
  const home = homeWithSession()
  mkdirSync(join(home, 'trials', 'idea'))
  writeFileSync(join(home, 'trials', 'top.txt'), 'abc')
  writeFileSync(join(home, 'trials', 'idea', 'deep.txt'), 'deep')

  // Act
  const walked = walkSession(home, { path: 'trials', nested: [] })

  // Assert
  expect(walked.manifest).toBe(
    'dfe7a23fefeea519e9bbfdd1a6be94c4b2e4529dd6b7cbea83f9959c2621b13c',
  )
})

test('says which session folder is missing when the walk runs on a machine without the owner’s folders', () => {
  // Arrange
  const home = homeWithSession()

  // Act
  const walk = () => walkSession(home, { path: 'not-here', nested: [] })

  // Assert
  expect(walk).toThrow('The session folder not-here is not on this machine.')
})

test('lists the ten sessions of the goal, each folder once, with the archived sessions named inside the two trial folders that hold them', () => {
  // Arrange
  const paths = SESSION_ROOTS.map((root) => root.path)

  // Act
  const nestedFolders = SESSION_ROOTS.filter((root) => root.nested.length > 0)

  // Assert
  expect(paths).toHaveLength(10)
  expect(new Set(paths).size).toBe(10)
  expect(nestedFolders.map((root) => root.nested)).toEqual([
    ['_archived'],
    ['_archived'],
  ])
})

test('takes in the child folders of another folder whose names match a session, so that the ideas an archive keeps side by side each go to the session they were tried in', () => {
  // Arrange
  const home = homeWithSession()
  mkdirSync(join(home, 'trials', '_archived', 'pattern-1-first'), {
    recursive: true,
  })
  mkdirSync(join(home, 'trials', '_archived', 'pattern-2-second'))
  writeFileSync(
    join(home, 'trials', '_archived', 'pattern-1-first', 'one.txt'),
    'abc',
  )
  writeFileSync(
    join(home, 'trials', '_archived', 'pattern-2-second', 'two.txt'),
    'two',
  )
  writeFileSync(join(home, 'trials', 'own.txt'), '{}')

  // Act
  const walked = walkSession(home, {
    path: 'trials',
    nested: ['_archived'],
    alsoFrom: [{ path: 'trials/_archived', only: /^pattern-1-/u }],
  })

  // Assert
  expect(walked.files.toSorted()).toEqual([
    '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a',
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  ])
})

test('lists the path of each file of a session, so that the generator of the ledger can assign a destination by the file’s place and never write the place down', () => {
  // Arrange
  const home = homeWithSession()
  mkdirSync(join(home, 'trials', 'idea'))
  writeFileSync(join(home, 'trials', 'top.txt'), 'abc')
  writeFileSync(join(home, 'trials', 'idea', 'deep.txt'), 'deep')

  // Act
  const paths = filesOfSession(home, { path: 'trials', nested: [] })

  // Assert
  expect(paths.map((path) => path.slice(home.length)).toSorted()).toEqual([
    '/trials/idea/deep.txt',
    '/trials/top.txt',
  ])
})

test('reads the found designs from the copy in the project when it is there, so that the owner’s copy is the one every worker reads', () => {
  // Arrange
  const home = homeWithSession()
  const project = join(home, 'project')
  mkdirSync(join(project, FOUND_DESIGNS_PROJECT_FOLDER), { recursive: true })
  mkdirSync(join(home, FOUND_DESIGNS_HOME_FOLDER), { recursive: true })

  // Act
  const folder = foundDesignsFolder(project, home)

  // Assert
  expect(folder).toBe(join(project, 'Web UI'))
})

test('reads the found designs from the home folder when the project holds no copy, as a worktree does', () => {
  // Arrange
  const home = homeWithSession()
  const project = join(home, 'project')
  mkdirSync(project)
  mkdirSync(join(home, FOUND_DESIGNS_HOME_FOLDER), { recursive: true })

  // Act
  const folder = foundDesignsFolder(project, home)

  // Assert
  expect(folder).toBe(join(home, 'Pictures', 'Web UI'))
})

test('refuses to walk when the found designs are nowhere on the machine, so that the script cannot say every file has a destination without having looked', () => {
  // Arrange
  const home = homeWithSession()

  // Act
  const walk = () => walkFoundDesigns(join(home, 'project'), home)

  // Assert
  expect(walk).toThrow(
    'The found designs are on neither Web UI/ of the project',
  )
})

test('hashes every file of the found designs, hidden files and files in a folder named dist included, and leaves out only what the system writes', () => {
  // Arrange
  const home = homeWithSession()
  const project = join(home, 'project')
  const folder = join(project, FOUND_DESIGNS_PROJECT_FOLDER)
  mkdirSync(join(folder, 'dist'), { recursive: true })
  writeFileSync(join(folder, '.notes.tsv'), 'abc')
  writeFileSync(join(folder, 'dist', 'capture.png'), '')
  writeFileSync(join(folder, LEFT_OUT_FILES[0] ?? ''), 'system')

  // Act
  const hashes = walkFoundDesigns(project, home)

  // Assert
  expect(hashes.toSorted()).toEqual([
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  ])
})
