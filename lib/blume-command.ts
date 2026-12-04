import { existsSync, realpathSync } from 'node:fs'

/** The path of Blume's own command-line program, however the package is installed (a link in `.bin` resolves to it). */
const BLUME_PROGRAM = /[\\/]blume[\\/]bin[\\/]blume\.[cm]?js$/u

/** The command that keeps running and reads the content again as it changes. */
const DEV_COMMAND = 'dev'

/**
 * Gives a command line with the program's path resolved, so that a link to Blume's program (`node_modules/.bin/blume`)
 * is known for what it runs.
 *
 * {@link loadCatalog} calls it with `process.argv`.
 *
 * @param argv - The command line, as Node gives it: the runtime, the program, then the arguments.
 * @returns The same command line, with the program's real path where the path exists.
 *
 * @example
 * ```ts
 * withOwnProgramPath(['node', '/project/node_modules/.bin/blume', 'build'])
 * // => ['node', '/project/node_modules/blume/bin/blume.mjs', 'build'] where the first is a link to the second
 * ```
 */
export function withOwnProgramPath(argv: readonly string[]): string[] {
  return argv.map((part, index) =>
    // Only the second part names the program
    index === 1 && existsSync(part) ? realpathSync(part) : part,
  )
}

/**
 * Says whether a command line is a command of Blume's that ends (a build, a check, a validation): the content cannot
 * change under it, so the catalog is read once for it. The dev server goes on and reads the content again each time,
 * and so does every other program (a test, a script).
 *
 * {@link loadCatalog} calls it before it gives a catalog it has read already.
 *
 * @param argv - The command line, with the program's real path ({@link withOwnProgramPath}).
 * @returns Whether Blume's program runs a command other than `dev`.
 *
 * @example
 * ```ts
 * isOneOffBlumeCommand(['node', '/project/node_modules/blume/bin/blume.mjs', 'build']) // => true
 * isOneOffBlumeCommand(['node', '/project/node_modules/blume/bin/blume.mjs', 'dev']) // => false
 * isOneOffBlumeCommand(['node', '/project/node_modules/vitest/vitest.mjs', 'run']) // => false
 * ```
 */
export function isOneOffBlumeCommand(argv: readonly string[]): boolean {
  const [, program, ...parts] = argv
  // Only Blume's own command line builds pages
  if (program === undefined || !BLUME_PROGRAM.test(program)) {
    return false
  }
  const command = parts.find((part) => !part.startsWith('-'))
  return command !== DEV_COMMAND
}
