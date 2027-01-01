import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/** The fallow binary the project installs. */
const FALLOW = fileURLToPath(
  new URL('../../../node_modules/.bin/fallow', import.meta.url),
)

/**
 * Runs the installed fallow in a folder, as `pnpm exec fallow` would.
 *
 * The guard tests call it to ask fallow itself what it does with a configuration or a missing file, on the
 * project (`.`) or on a fixture project in a folder of its own.
 *
 * @param args - The fallow arguments, ending with `--format json` when the answer is read as JSON.
 * @param folder - Where to run it: the project's root, or a fixture project.
 * @returns The exit status and what fallow printed to its output (its progress notes go to stderr).
 * @throws When fallow cannot start.
 *
 * @example
 * ```ts
 * runFallow(['suppressions', '--format', 'json'], '.') // => { status: 0, stdout: '{"kind":"suppression-inventory",…}' }
 * ```
 */
export function runFallow(
  args: readonly string[],
  folder: string,
): { status: number; stdout: string } {
  const run = spawnSync(FALLOW, args, { cwd: folder, encoding: 'utf8' })
  // A run that could not start has no status, and no test may take it for the answer "no issue"
  if (run.status === null) {
    throw new Error(`fallow ${args.join(' ')} did not run: ${run.stderr}`)
  }
  return { status: run.status, stdout: run.stdout }
}
