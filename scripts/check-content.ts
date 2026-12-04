/**
 * Runs Blume's check of the content, and fails on any diagnostic and any warning, which Blume's `--strict` lets by.
 * What is written is published, so the content is checked once, as the build reads it.
 *
 * Run it with `pnpm check`.
 */
import { spawnSync } from 'node:child_process'

import { diagnosticsIn } from './content-diagnostics.ts'

const run = spawnSync(
  process.execPath,
  ['node_modules/blume/bin/blume.mjs', 'check', '--strict'],
  { encoding: 'utf8' },
)
const output = `${run.stdout}${run.stderr}`
const codes = diagnosticsIn(output)
console.log(output)
// An error of Blume's own, or a warning it would let by
if (run.status !== 0 || codes.length > 0) {
  console.error(
    `The check of the content failed${codes.length > 0 ? ` on ${codes.join(', ')}` : ''}.`,
  )
  process.exitCode = 1
}
