import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'

import {
  dayInJapan,
  firstDaysOnMain,
  movesOf,
  readMainHistory,
  variantDayProblems,
} from './check-variant-days.ts'

/**
 * Runs git in a folder as a fixed person, with each commit dated as asked and no hook or signature of the machine.
 *
 * @param folder - The repository.
 * @param args - The arguments after `git`.
 * @param date - The commit's date, strict ISO with its offset; git's own clock when not given.
 * @returns What git printed.
 */
function gitIn(folder: string, args: readonly string[], date?: string): string {
  return execFileSync(
    'git',
    ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args],
    {
      cwd: folder,
      encoding: 'utf8',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@example.org',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@example.org',
        ...(date === undefined
          ? {}
          : { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }),
      },
    },
  )
}

/**
 * Writes a variant file of a repository, with its folder.
 *
 * @param folder - The repository.
 * @param path - The file's path, from the repository's root.
 * @param added - The day the file names.
 */
function writeVariant(folder: string, path: string, added: string): void {
  mkdirSync(join(folder, dirname(path)), { recursive: true })
  writeFileSync(
    join(folder, path),
    `${JSON.stringify({ id: path, added, title: 'A long enough title for git to see the file move' }, null, 2)}\n`,
  )
}

/**
 * Makes a repository whose main added one variant on 2026-12-05 and another on 2026-12-07 in Japan time (a commit
 * dated in UTC on 2026-12-06 at 16:00, as the merge queue dates its commits), with a branch off main
 * that moves the first to another entry and adds a third; `origin/main` names main, as in a clone.
 *
 * @returns The repository's folder, removed when the test ends.
 */
function repositoryWithABranch(): string {
  const folder = mkdtempSync(join(tmpdir(), 'design-world-variant-days-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true })
  })
  gitIn(folder, ['init', '--quiet', '--initial-branch=main'])
  writeVariant(folder, 'variants/steps/steps--sections.json', '2026-12-05')
  gitIn(folder, ['add', '.'])
  gitIn(
    folder,
    ['commit', '--quiet', '-m', 'Add a variant'],
    '2026-12-05T10:00:00+09:00',
  )
  writeVariant(folder, 'variants/drawer/drawer--push.json', '2026-12-06')
  gitIn(folder, ['add', '.'])
  gitIn(
    folder,
    ['commit', '--quiet', '-m', 'Add another variant'],
    '2026-12-06T16:00:00+00:00',
  )
  gitIn(folder, ['update-ref', 'refs/remotes/origin/main', 'HEAD'])
  gitIn(folder, ['switch', '--quiet', '-c', 'feature'])
  mkdirSync(join(folder, 'variants', 'form'))
  gitIn(folder, [
    'mv',
    'variants/steps/steps--sections.json',
    'variants/form/form--sections.json',
  ])
  writeVariant(folder, 'variants/badge/badge--dot.json', '2026-12-11')
  gitIn(folder, ['add', '.'])
  gitIn(
    folder,
    ['commit', '--quiet', '-m', 'Move a variant and add one'],
    '2026-12-08T09:00:00+09:00',
  )
  return folder
}

test('fails a variant copied from another file that keeps the old file’s day, since a file not on main enters it on the day it is merged (#553)', () => {
  // Arrange
  const copied = [
    { file: 'variants/badge/badge--dot.json', added: '2026-12-05' },
  ]
  const history = {
    daysOnMain: new Map([['variants/badge/badge--pill.json', '2026-12-05']]),
    movedFrom: new Map<string, string>(),
    today: '2026-12-11',
  }

  // Act
  const problems = variantDayProblems(copied, history)

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1309',
      file: 'variants/badge/badge--dot.json',
      key: 'added',
      message:
        'is "2026-12-05", but the file is not on main yet and enters it on the day it is merged: write today, 2026-12-11.',
    },
  ])
})

test('fails a variant whose day is in the future, which would hold its tile at the top of the Variants index until that day (#553)', () => {
  // Arrange
  const future = [
    { file: 'variants/badge/badge--dot.json', added: '2027-01-01' },
  ]
  const history = {
    daysOnMain: new Map<string, string>(),
    movedFrom: new Map<string, string>(),
    today: '2026-12-11',
  }

  // Act
  const problems = variantDayProblems(future, history)

  // Assert
  expect(problems.map((problem) => problem.code)).toEqual(['DW1309'])
})

test('passes a new variant that names today, and fails a variant on main whose day is not the day its file first entered main', () => {
  // Arrange
  const variants = [
    { file: 'variants/badge/badge--dot.json', added: '2026-12-11' },
    { file: 'variants/drawer/drawer--push.json', added: '2026-12-06' },
    { file: 'variants/drawer/drawer--inline.json', added: '2026-12-07' },
  ]
  const history = {
    daysOnMain: new Map([
      ['variants/drawer/drawer--push.json', '2026-12-06'],
      ['variants/drawer/drawer--inline.json', '2026-12-06'],
    ]),
    movedFrom: new Map<string, string>(),
    today: '2026-12-11',
  }

  // Act
  const problems = variantDayProblems(variants, history)

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1309',
      file: 'variants/drawer/drawer--inline.json',
      key: 'added',
      message:
        'is "2026-12-07", but the file first entered main on 2026-12-06: write that day.',
    },
  ])
})

test('keeps the first day of a variant that a branch moved to another entry, as git log --follow gives it', () => {
  // Arrange
  const moved = [
    { file: 'variants/form/form--sections.json', added: '2026-12-05' },
  ]
  const history = {
    daysOnMain: new Map([
      ['variants/steps/steps--sections.json', '2026-12-05'],
    ]),
    movedFrom: new Map([
      [
        'variants/form/form--sections.json',
        'variants/steps/steps--sections.json',
      ],
    ]),
    today: '2026-12-11',
  }

  // Act
  const problems = variantDayProblems(moved, history)

  // Assert
  expect(problems).toEqual([])
})

test('reads the day each path first entered main from the log of main, a moved file keeping the day of the path it came from and a path added again keeping its first day', () => {
  // Arrange
  const log = [
    '\u00002026-12-05',
    '',
    'A\tvariants/steps/steps--sections.json',
    'A\tvariants/drawer/drawer--push.json',
    '\u00002026-12-06',
    '',
    'R084\tvariants/steps/steps--sections.json\tvariants/form/form--sections.json',
    'M\tvariants/drawer/drawer--push.json',
    '\u00002026-12-07',
    '',
    'D\tvariants/drawer/drawer--push.json',
    '\u00002026-12-08',
    '',
    'A\tvariants/drawer/drawer--push.json',
    '',
  ].join('\n')

  // Act
  const days = firstDaysOnMain(log)

  // Assert
  expect(Object.fromEntries(days)).toEqual({
    'variants/steps/steps--sections.json': '2026-12-05',
    'variants/drawer/drawer--push.json': '2026-12-05',
    'variants/form/form--sections.json': '2026-12-05',
  })
})

test('reads the moves of a branch from a diff, and nothing else it changed', () => {
  // Arrange
  const diff = [
    'R091\tvariants/steps/steps--sections.json\tvariants/form/form--sections.json',
    '',
  ].join('\n')

  // Act
  const moves = movesOf(diff)

  // Assert
  expect(Object.fromEntries(moves)).toEqual({
    'variants/form/form--sections.json': 'variants/steps/steps--sections.json',
  })
})

test('reads today in Japan time, the zone every commit of main was dated in before the merge queue, which can be a day ahead of the runner’s clock', () => {
  // Arrange
  const beforeMidnightInJapan = new Date('2026-12-10T14:59:00Z')
  const afterMidnightInJapan = new Date('2026-12-10T15:00:00Z')

  // Act
  const days = [
    dayInJapan(beforeMidnightInJapan),
    dayInJapan(afterMidnightInJapan),
  ]

  // Assert
  expect(days).toEqual(['2026-12-10', '2026-12-11'])
})

test('reads from a clone the day each file entered main in Japan time, a commit the merge queue dated in UTC included, the files its branch moved and today', () => {
  // Arrange
  const folder = repositoryWithABranch()

  // Act
  const history = readMainHistory(folder, new Date('2026-12-10T16:30:00Z'))

  // Assert
  expect(Object.fromEntries(history.daysOnMain)).toEqual({
    'variants/steps/steps--sections.json': '2026-12-05',
    'variants/drawer/drawer--push.json': '2026-12-07',
  })
  expect(Object.fromEntries(history.movedFrom)).toEqual({
    'variants/form/form--sections.json': 'variants/steps/steps--sections.json',
  })
  expect(history.today).toBe('2026-12-11')
})

test('refuses a shallow clone, whose first commit would seem to add every file, rather than judge the days by it', () => {
  // Arrange
  const folder = repositoryWithABranch()
  const shallow = `${folder}-shallow`
  onTestFinished(() => {
    rmSync(shallow, { recursive: true, force: true })
  })
  gitIn(folder, [
    'clone',
    '--quiet',
    '--depth',
    '1',
    `file://${folder}`,
    shallow,
  ])

  // Act
  const read = (): unknown => readMainHistory(shallow, new Date())

  // Assert
  expect(read).toThrow(/this clone is shallow/u)
})

test('refuses a clone without origin/main, against which no file can be told new or old', () => {
  // Arrange
  const folder = repositoryWithABranch()
  gitIn(folder, ['update-ref', '-d', 'refs/remotes/origin/main'])

  // Act
  const read = (): unknown => readMainHistory(folder, new Date())

  // Assert
  expect(read).toThrow(/which this clone does not have/u)
})

test('every variant file of the repository names the day its file first entered main, or today for a file not on main yet (DW1309)', () => {
  // Arrange
  const variants = loadCatalog().variants.map(({ file, added }) => ({
    file,
    added,
  }))

  // Act
  const problems = variantDayProblems(
    variants,
    readMainHistory(process.cwd(), new Date()),
  )

  // Assert
  expect(problems).toEqual([])
})
