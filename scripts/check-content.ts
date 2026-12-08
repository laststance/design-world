/**
 * Runs Blume's check of the content, and fails on any diagnostic and any warning, which Blume's `--strict` lets by.
 * What is written is published, so the content is checked once, as the build reads it.
 *
 * Run it with `pnpm check`.
 */
import { spawnSync } from 'node:child_process'

import { checkContentFailure } from './content-diagnostics.ts'

const run = spawnSync(
  process.execPath,
  ['node_modules/blume/bin/blume.mjs', 'check', '--strict'],
  { encoding: 'utf8' },
)
const output = `${run.stdout}${run.stderr}`
console.log(output)
const failure = checkContentFailure({
  status: run.status,
  error: run.error,
  output,
})
// An error of Blume's own, a warning it would let by, or unrecognised output
if (failure !== null) {
  console.error(failure)
  process.exitCode = 1
}
