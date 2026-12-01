/**
 * Checks the content and the types of the `.astro` files with Blume's own check, once as the production build sees the
 * content and once with drafts, and fails on any diagnostic: Blume's `--strict` fails on errors only, and the plain
 * check leaves out every draft, which is where the writing is done.
 *
 * Run it with `pnpm check`; `pnpm verify` and CI do.
 */
import { spawnSync } from 'node:child_process'

import { diagnosticsIn } from './content-diagnostics.ts'

/** The two runs: what each sees, its flags and the settings that go with them (`lib/draft-mode.ts` says why both). */
const RUNS = [
  { sees: 'the published content', flags: [], settings: {} },
  {
    sees: 'the content with drafts',
    flags: ['--preview'],
    settings: {
      DESIGN_WORLD_SHOW_DRAFTS: '1',
      BLUME_RUNTIME_DIR: '.blume-review',
    },
  },
] as const

// Both runs, also when the first one fails: one look shows everything there is to fix
for (const { sees, flags, settings } of RUNS) {
  const run = spawnSync(
    process.execPath,
    ['node_modules/blume/bin/blume.mjs', 'check', '--strict', ...flags],
    { encoding: 'utf8', env: { ...process.env, ...settings } },
  )
  const output = `${run.stdout}${run.stderr}`
  const codes = diagnosticsIn(output)
  console.log(`== ${sees}\n${output}`)
  // An error of Blume's own, or a warning it would let by
  if (run.status !== 0 || codes.length > 0) {
    console.error(
      `The check of ${sees} failed${codes.length > 0 ? ` on ${codes.join(', ')}` : ''}.`,
    )
    process.exitCode = 1
  }
}
