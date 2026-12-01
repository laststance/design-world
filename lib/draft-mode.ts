import { existsSync, realpathSync } from 'node:fs'

/**
 * The two switches that decide whether a build shows drafts, and the check that they agree. Blume 2.2.7 reads draft
 * pages in every command that scans the content as its dev server does (`blume dev`, `blume sync`, `blume translate`,
 * and `blume version <id>`, which copies the content into a version of its own), and in any command given `--preview`;
 * no flag of another name, no short flag and no environment variable of Blume's does it. The catalog shows a draft
 * variant (its specimen page, its JSON file, its still) when `DESIGN_WORLD_SHOW_DRAFTS` is `1`. With one switch on and
 * the other off, a build would ship the specimens of drafts whose pages Blume left out, or render draft pages without
 * their variants.
 */

/** Blume's own command line, as Node names the program it runs. */
const BLUME_PROGRAM = /[\\/]blume[\\/]bin[\\/]blume\.[cm]?js$/u

/** The flag that makes a Blume command include drafts. */
const PREVIEW_FLAG = '--preview'

/**
 * The flag however it is written: plain, with a value (`--preview=true`), taken back (`--no-preview`). Blume takes all
 * of them; the site takes the plain one only, because one way to write it is one to check.
 */
const ANY_PREVIEW_FLAG = /^--(?:no-)?preview(?:=|$)/u

/** What ends the flags of a command line: whatever follows is no flag, also when it looks like one. */
const END_OF_FLAGS = '--'

/** The Blume command that goes on while the content changes. */
const DEV_COMMAND = 'dev'

/**
 * The Blume commands that always read drafts: the dev server, the command that regenerates its runtime, and the one
 * that translates the pages (it scans them as the dev server does).
 */
const DRAFT_COMMANDS: readonly (string | undefined)[] = [
  DEV_COMMAND,
  'sync',
  'translate',
]

/**
 * The Blume command that reads drafts when it is given a version's id (`blume version v1.0`, which scans the content
 * as the dev server does before it copies it); without one it only lists the versions.
 */
const VERSION_COMMAND = 'version'

/** A run of Blume's command line, as Blume reads it. */
interface BlumeRun {
  /** The command (`build`), or `undefined` when the line names none. */
  readonly command: string | undefined
  /** The flags Blume reads for the command: those after it, up to a bare `--`. */
  readonly flags: readonly string[]
  /** What Blume reads no flag from: what stands before the command, and what follows a bare `--`. */
  readonly unread: readonly string[]
  /**
   * What follows a bare `--`: no flag, but each part an argument of the command's own (`blume version -- v1.0` names the
   * version as `blume version v1.0` does).
   */
  readonly afterFlags: readonly string[]
}

/**
 * Gives a command line with the program's own path in place of a link to it: a package manager may start Blume through
 * a link of its own, whose path says nothing of what it leads to.
 *
 * The catalog's loader calls it with the process's arguments.
 *
 * @param argv - The process's arguments (`process.argv`).
 * @returns The same arguments, the program's path resolved where there is such a file.
 *
 * @example
 * ```ts
 * withOwnProgramPath(['node', '/x/node_modules/.bin/blume', 'build']) // => ['node', '/x/node_modules/blume/bin/blume.mjs', 'build']
 * ```
 */
export function withOwnProgramPath(argv: readonly string[]): string[] {
  return argv.map((part, index) =>
    // Only the second part names the program
    index === 1 && existsSync(part) ? realpathSync(part) : part,
  )
}

/**
 * Reads a process's arguments as Blume's command line does.
 *
 * @param argv - The process's arguments (`process.argv`): Node, the program, the command and its flags.
 * @returns The run, or `undefined` when the program is not Blume (a test runner, a script).
 */
function blumeRunOf(argv: readonly string[]): BlumeRun | undefined {
  const [, program, ...parts] = argv
  // Only Blume's own command line builds pages
  if (program === undefined || !BLUME_PROGRAM.test(program)) {
    return undefined
  }
  const end = parts.indexOf(END_OF_FLAGS)
  const read = end === -1 ? parts : parts.slice(0, end)
  const commandAt = read.findIndex((part) => !part.startsWith('-'))
  const afterFlags = end === -1 ? [] : parts.slice(end + 1)
  return {
    command: read[commandAt],
    flags: commandAt === -1 ? [] : read.slice(commandAt + 1),
    unread: [
      ...(commandAt === -1 ? read : read.slice(0, commandAt)),
      ...afterFlags,
    ],
    afterFlags,
  }
}

/**
 * Tells whether the process is a command of Blume's that reads the content as it is and ends (a build, a check): the
 * catalog, which every page asks for several times, is then read once.
 *
 * The catalog's loader calls it with the process's arguments.
 *
 * @param argv - The process's arguments (`process.argv`): Node, the program, the command and its flags.
 * @returns Whether it is; `false` for the dev server and for any other program.
 *
 * @example
 * ```ts
 * isOneOffBlumeCommand(['node', '/x/node_modules/blume/bin/blume.mjs', 'build']) // => true
 * isOneOffBlumeCommand(['node', '/x/node_modules/blume/bin/blume.mjs', 'dev']) // => false
 * ```
 */
export function isOneOffBlumeCommand(argv: readonly string[]): boolean {
  const run = blumeRunOf(argv)
  return run !== undefined && run.command !== DEV_COMMAND
}

/**
 * Tells whether the process is Blume's dev server, which goes on for as long as the owner works, days at a time: a
 * moment taken when it starts grows old under it, so it judges the sources from the clock as each page renders.
 *
 * The build's moment calls it with the process's arguments ({@link takeBuildMoment}, {@link buildMomentOf}).
 *
 * @param argv - The process's arguments (`process.argv`): Node, the program, the command and its flags.
 * @returns Whether it is; `false` for every other command of Blume's and for any other program.
 *
 * @example
 * ```ts
 * isBlumeDevServer(['node', '/x/node_modules/blume/bin/blume.mjs', 'dev']) // => true
 * isBlumeDevServer(['node', '/x/node_modules/blume/bin/blume.mjs', 'build']) // => false
 * isBlumeDevServer(['node', '/x/node_modules/vitest/vitest.mjs', 'run']) // => false
 * ```
 */
export function isBlumeDevServer(argv: readonly string[]): boolean {
  return blumeRunOf(argv)?.command === DEV_COMMAND
}

/**
 * Tells whether a run of Blume's command line shows draft pages: `blume dev`, `blume sync` (which regenerates the
 * dev server's runtime) and `blume translate` always do, `blume version` does when it is given a version's id, and any
 * command given `--preview` does.
 *
 * {@link draftSwitchProblem} calls it with the process's arguments.
 *
 * @param argv - The process's arguments (`process.argv`): Node, the program, the command and its flags.
 * @returns
 * - `true` or `false` for a run of Blume's command line
 * - `undefined` when the program is not Blume (a test runner, a script), where no page is built
 *
 * @example
 * ```ts
 * blumeShowsDrafts(['node', '/x/node_modules/blume/bin/blume.mjs', 'build', '--preview']) // => true
 * blumeShowsDrafts(['node', '/x/node_modules/blume/bin/blume.mjs', 'version', 'v1.0']) // => true
 * blumeShowsDrafts(['node', '/x/node_modules/blume/bin/blume.mjs', 'version', '--', 'v1.0']) // => true
 * blumeShowsDrafts(['node', '/x/node_modules/blume/bin/blume.mjs', 'build']) // => false
 * blumeShowsDrafts(['node', '/x/node_modules/vitest/vitest.mjs', 'run']) // => undefined
 * ```
 */
export function blumeShowsDrafts(argv: readonly string[]): boolean | undefined {
  const run = blumeRunOf(argv)
  // No page is built outside Blume's command line
  if (run === undefined) {
    return undefined
  }
  // A version's id, among the command's flags or after a bare `--`, where Blume reads it too
  const cutsVersion =
    run.command === VERSION_COMMAND &&
    (run.flags.some((part) => !part.startsWith('-')) ||
      run.afterFlags.length > 0)
  return (
    DRAFT_COMMANDS.includes(run.command) ||
    cutsVersion ||
    run.flags.includes(PREVIEW_FLAG)
  )
}

/**
 * Says what is wrong when the catalog's draft switch and Blume's disagree, with the command that sets both.
 *
 * The catalog's loader calls it before it reads any content, so that a wrong pair fails every command at once.
 *
 * @param input - The process's arguments, and whether the catalog shows drafts (`DESIGN_WORLD_SHOW_DRAFTS=1`).
 * @returns The problem in one sentence with its next step, or `null` when the two agree or the program is not Blume.
 * `--preview` written in any other way, or where Blume does not read it, is a problem of its own.
 *
 * @example
 * ```ts
 * draftSwitchProblem({ argv: ['node', '/x/node_modules/blume/bin/blume.mjs', 'build'], showDrafts: false }) // => null
 * draftSwitchProblem({ argv: ['node', '/x/node_modules/blume/bin/blume.mjs', 'build'], showDrafts: true })
 * // => 'DESIGN_WORLD_SHOW_DRAFTS=1 is set, but this command leaves draft pages out (it has no --preview): …'
 * ```
 */
export function draftSwitchProblem(input: {
  readonly argv: readonly string[]
  readonly showDrafts: boolean
}): string | null {
  const run = blumeRunOf(input.argv)
  // Nothing to compare outside Blume's command line
  if (run === undefined) {
    return null
  }
  const isPreviewFlag = (part: string): boolean => ANY_PREVIEW_FLAG.test(part)
  const isWrittenOtherwise = run.flags.some(
    (flag) => isPreviewFlag(flag) && flag !== PREVIEW_FLAG,
  )
  // Whether Blume shows drafts is read from the plain flag's presence, so one written otherwise would pass unread
  if (isWrittenOtherwise) {
    return 'Write --preview without a value, or leave it out: a value or --no-preview would decide whether the build holds drafts without this check seeing it.'
  }
  // A flag that Blume does not read would look as if it had been given
  if (run.unread.some(isPreviewFlag)) {
    return 'Write --preview after the command and before any --: Blume reads it nowhere else, and would leave the draft pages out.'
  }
  const blumeShows = blumeShowsDrafts(input.argv) === true
  // Nothing wrong when the two agree
  if (blumeShows === input.showDrafts) {
    return null
  }
  return input.showDrafts
    ? 'DESIGN_WORLD_SHOW_DRAFTS=1 is set, but this command leaves draft pages out (it has no --preview): the build would ship the specimens, variant files and stills of drafts whose pages are not in it. Run pnpm build:review for a build that shows drafts, or unset the variable.'
    : 'This command shows draft pages (blume dev, sync, translate, version with an id, or --preview), but DESIGN_WORLD_SHOW_DRAFTS is not 1: the draft pages would be read without their variants. Run pnpm dev or pnpm build:review, which set it, or set it for this command.'
}
