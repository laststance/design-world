/**
 * The two switches that decide whether a build shows drafts, and the check that they agree. Blume shows a draft
 * page in `blume dev` and `blume sync` and in any command given `--preview`; the catalog shows a draft variant (its specimen page,
 * its JSON file, its still) when `DESIGN_WORLD_SHOW_DRAFTS` is `1`. With one switch on and the other off, a build
 * would ship the specimens of drafts whose pages Blume left out, or render draft pages without their variants.
 */

/** Blume's own command line, as Node names the program it runs. */
const BLUME_PROGRAM = /[\\/]blume[\\/]bin[\\/]blume\.[cm]?js$/u

/** The flag that makes a Blume command include drafts. */
const PREVIEW_FLAG = '--preview'

/** The Blume commands that always show drafts: the dev server, and the command that regenerates its runtime. */
const DRAFT_COMMANDS: readonly (string | undefined)[] = ['dev', 'sync']

/**
 * Tells whether a run of Blume's command line shows draft pages: `blume dev` and `blume sync` (which regenerates the
 * dev server's runtime) always do, and any command given `--preview` does.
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
 * blumeShowsDrafts(['node', '/x/node_modules/blume/bin/blume.mjs', 'build']) // => false
 * blumeShowsDrafts(['node', '/x/node_modules/vitest/vitest.mjs', 'run']) // => undefined
 * ```
 */
export function blumeShowsDrafts(argv: readonly string[]): boolean | undefined {
  const [, program, command] = argv
  // Only Blume's own command line builds pages
  if (program === undefined || !BLUME_PROGRAM.test(program)) {
    return undefined
  }
  return DRAFT_COMMANDS.includes(command) || argv.includes(PREVIEW_FLAG)
}

/**
 * Says what is wrong when the catalog's draft switch and Blume's disagree, with the command that sets both.
 *
 * The catalog's loader calls it before it reads any content, so that a wrong pair fails every command at once.
 *
 * @param input - The process's arguments, and whether the catalog shows drafts (`DESIGN_WORLD_SHOW_DRAFTS=1`).
 * @returns The problem in one sentence with its next step, or `null` when the two agree or the program is not Blume.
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
  const blumeShows = blumeShowsDrafts(input.argv)
  // Nothing to compare outside Blume's command line, and nothing wrong when the two agree
  if (blumeShows === undefined || blumeShows === input.showDrafts) {
    return null
  }
  return input.showDrafts
    ? 'DESIGN_WORLD_SHOW_DRAFTS=1 is set, but this command leaves draft pages out (it has no --preview): the build would ship the specimens, variant files and stills of drafts whose pages are not in it. Run pnpm build:review for a build that shows drafts, or unset the variable.'
    : 'This command shows draft pages (blume dev, blume sync, or --preview), but DESIGN_WORLD_SHOW_DRAFTS is not 1: the draft pages would render without their variants. Run pnpm dev or pnpm build:review, which set it.'
}
