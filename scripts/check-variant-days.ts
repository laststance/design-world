import { execFileSync } from 'node:child_process'

import type { ContentProblem } from '../lib/content-problems.ts'

/** The folder of the variant files, from the project's root, as git names its paths. */
const VARIANTS_FOLDER = 'variants/'

/** The branch every variant file enters, as a clone with its whole history names it. */
const MAIN = 'origin/main'

/** A day as a variant file writes it, `YYYY-MM-DD`: the first ten characters of an ISO date. */
const DAY_LENGTH = 10

/** The minutes of an hour, for a time zone's offset. */
const MINUTES_PER_HOUR = 60

/** The milliseconds of a minute. */
const MS_PER_MINUTE = 60_000

/** The mark that opens the line of a commit's day in {@link MAIN_LOG_FORMAT}'s output. */
const COMMIT_MARK = '\u0000'

/**
 * The format of each commit's line in the log of main: the mark (git's `%x00`, since an argument cannot hold the byte
 * itself), then the day the commit was made, `%cd` short.
 */
const MAIN_LOG_FORMAT = '--format=%x00%cd'

/** A time zone's offset as git writes it at the end of a strict ISO date: `+09:00`, `-05:30` or `Z`. */
const OFFSET = /(?<sign>[+-])(?<hours>\d{2}):(?<minutes>\d{2})$/u

/** A variant file and the day it says it was added. */
interface VariantDay {
  /** The file's path from the project's root, `variants/<entry-id>/<variant-id>.json`. */
  readonly file: string
  /** Its `added` day, `YYYY-MM-DD`. */
  readonly added: string
}

/** What git says of the variant files: where each entered main, which a branch moved, and the day it is on main. */
interface MainHistory {
  /** For each path that ever entered main, the day its file first did, following a move as `git log --follow` does. */
  readonly daysOnMain: ReadonlyMap<string, string>
  /** For each path a branch moved a file of main to since it left main, the path the file had. */
  readonly movedFrom: ReadonlyMap<string, string>
  /** Today, in the time zone of main's newest commit: the day a file merged now enters main. */
  readonly today: string
}

/**
 * Reads the day each variant file first entered main from the log of main's first-parent line, oldest first: a path
 * takes the day of the commit that added it, and a path a commit moved a file to takes the day of the path it came from,
 * so that a variant moved to another entry keeps its first day, as `git log --follow` gives it.
 *
 * {@link readMainHistory} calls it on the output of `git log --first-parent --reverse -M --name-status`.
 *
 * @param log - The log, each commit a line of {@link COMMIT_MARK} and its day, then a line for each file it changed.
 * @returns The first day of each path, by path.
 *
 * @example
 * ```ts
 * firstDaysOnMain('\u00002026-12-05\n\nA\tvariants/a/a--x.json\n\u00002026-12-06\n\nR084\tvariants/a/a--x.json\tvariants/b/b--x.json\n')
 * // => Map { 'variants/a/a--x.json' => '2026-12-05', 'variants/b/b--x.json' => '2026-12-05' }
 * ```
 */
export function firstDaysOnMain(log: string): Map<string, string> {
  const days = new Map<string, string>()
  let day = ''
  // Each line is a commit's day or a file the commit changed
  for (const line of log.split('\n')) {
    // A commit's line sets the day of the files under it
    if (line.startsWith(COMMIT_MARK)) {
      day = line.slice(COMMIT_MARK.length)
      continue
    }
    const [status = '', from = '', to = ''] = line.split('\t')
    // An added path takes the commit's day, unless an older commit added it before it was deleted
    if (status === 'A' && !days.has(from)) {
      days.set(from, day)
    }
    // A moved file keeps the day of the path it came from
    if (status.startsWith('R') && !days.has(to)) {
      days.set(to, days.get(from) ?? day)
    }
  }
  return days
}

/**
 * Reads the moves of variant files that a branch made since it left main, from `git diff -M --name-status`.
 *
 * {@link readMainHistory} calls it, so that a file a branch moved to another entry keeps the day its file first
 * entered main.
 *
 * @param nameStatus - The diff's lines: `R<score>`, the old path and the new one, each split by a tab.
 * @returns For each new path, the path the file had.
 *
 * @example
 * ```ts
 * movesOf('R091\tvariants/a/a--x.json\tvariants/b/b--x.json\n') // => Map { 'variants/b/b--x.json' => 'variants/a/a--x.json' }
 * ```
 */
export function movesOf(nameStatus: string): Map<string, string> {
  return new Map(
    nameStatus.split('\n').flatMap((line) => {
      const [status = '', from = '', to = ''] = line.split('\t')
      return status.startsWith('R') ? [[to, from] as const] : []
    }),
  )
}

/**
 * Gives the day a moment falls on in a time zone, as a variant file writes a day.
 *
 * {@link readMainHistory} calls it with the offset of main's newest commit: GitHub dates a merge in the zone of the
 * person who merged it, and every commit of main is dated in that zone.
 *
 * @param now - The moment.
 * @param isoDate - A strict ISO date whose offset names the zone (`git log --format=%cI`).
 * @returns The day, `YYYY-MM-DD`.
 * @throws When the date ends in no offset.
 *
 * @example
 * ```ts
 * dayInZoneOf(new Date('2026-12-10T16:30:00Z'), '2026-12-11T01:19:53+09:00') // => '2026-12-11'
 * ```
 */
export function dayInZoneOf(now: Date, isoDate: string): string {
  const groups = OFFSET.exec(isoDate)?.groups
  // A date that names no zone cannot say which day it is there
  if (groups === undefined) {
    throw new Error(`"${isoDate}" ends in no time zone offset.`)
  }
  const sign = groups.sign === '-' ? -1 : 1
  const offsetMinutes =
    sign * (Number(groups.hours) * MINUTES_PER_HOUR + Number(groups.minutes))
  return new Date(now.getTime() + offsetMinutes * MS_PER_MINUTE)
    .toISOString()
    .slice(0, DAY_LENGTH)
}

/**
 * Lists the variant files whose `added` day is not a day their file could have entered main (`DW1309`): a file on
 * main must name the day it first entered main, and a file that is not on main yet must name today, the day it enters
 * main if it is merged now. A file copied from another keeps that file's day, and a day in the future holds a tile at the
 * top of the Variants index: both fail (#553).
 *
 * The test of the repository's variant files calls it with what {@link readMainHistory} reads from git.
 *
 * @param variants - Each variant file with its `added` day.
 * @param history - The days of main, the moves of the branch, and today.
 * @returns One problem for each file whose day is wrong, naming the day to write; none when every day is right.
 *
 * @example
 * ```ts
 * variantDayProblems([{ file: 'variants/a/a--x.json', added: '2026-12-05' }], { daysOnMain: new Map(), movedFrom: new Map(), today: '2026-12-11' })[0]?.code // => 'DW1309'
 * ```
 */
export function variantDayProblems(
  variants: readonly VariantDay[],
  history: MainHistory,
): ContentProblem[] {
  return variants.flatMap(({ file, added }) => {
    const firstDay =
      history.daysOnMain.get(file) ??
      history.daysOnMain.get(history.movedFrom.get(file) ?? '')
    // A file on main names the day it first entered main
    if (firstDay !== undefined) {
      return added === firstDay
        ? []
        : [
            {
              code: 'DW1309',
              file,
              key: 'added',
              message: `is "${added}", but the file first entered main on ${firstDay}: write that day.`,
            },
          ]
    }
    // A file that is not on main yet enters it on the day it is merged
    return added === history.today
      ? []
      : [
          {
            code: 'DW1309',
            file,
            key: 'added',
            message: `is "${added}", but the file is not on main yet and enters it on the day it is merged: write today, ${history.today}.`,
          },
        ]
  })
}

/**
 * Runs git in the project and gives what it printed.
 *
 * @param projectRoot - The project's folder.
 * @param args - The arguments after `git`.
 * @returns The output.
 * @throws When git fails.
 */
function git(projectRoot: string, args: readonly string[]): string {
  return execFileSync('git', args, {
    cwd: projectRoot,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
}

/**
 * Reads from git what the variant days are judged by: the day each variant file first entered main, the files the
 * checked-out branch moved since it left main, and today in the zone main's commits are dated in. A clone needs main's
 * whole history (`origin/main`): CI's unit tests check it out with `fetch-depth: 0` (`.github/workflows/test.yml`).
 *
 * The test of the repository's variant files calls it.
 *
 * @param projectRoot - The project's folder, a clone of the repository.
 * @param now - The moment the check runs.
 * @returns The history.
 * @throws When the clone is shallow or has no `origin/main`, which would make every file look new or none.
 *
 * @example
 * ```ts
 * readMainHistory(process.cwd(), new Date()).daysOnMain.get('variants/drawer/drawer--push.json') // => '2026-12-01'
 * ```
 */
export function readMainHistory(projectRoot: string, now: Date): MainHistory {
  // A shallow clone holds the last commits alone, whose first would seem to add every file
  if (
    git(projectRoot, ['rev-parse', '--is-shallow-repository']).trim() !==
    'false'
  ) {
    throw new Error(
      'The variant days need the whole history of main, and this clone is shallow: fetch it whole (git fetch --unshallow, or fetch-depth: 0 in actions/checkout).',
    )
  }
  // Without main the check cannot tell a file on main from a new one
  try {
    git(projectRoot, ['rev-parse', '--verify', '--quiet', `${MAIN}^{commit}`])
  } catch {
    throw new Error(
      `The variant days are judged against ${MAIN}, which this clone does not have: git fetch origin main.`,
    )
  }
  const log = git(projectRoot, [
    'log',
    '--first-parent',
    '--reverse',
    '-M',
    '--name-status',
    MAIN_LOG_FORMAT,
    '--date=short',
    MAIN,
    '--',
    VARIANTS_FOLDER,
  ])
  const base = git(projectRoot, ['merge-base', MAIN, 'HEAD']).trim()
  const moves = git(projectRoot, [
    'diff',
    '-M',
    '--name-status',
    '--diff-filter=R',
    base,
    '--',
    VARIANTS_FOLDER,
  ])
  const newestOfMain = git(projectRoot, ['log', '-1', '--format=%cI', MAIN])
  return {
    daysOnMain: firstDaysOnMain(log),
    movedFrom: movesOf(moves),
    today: dayInZoneOf(now, newestOfMain.trim()),
  }
}
