import { spawnSync } from 'node:child_process'

import { expect, test } from 'vitest'

/** How long a start of the helper may take: it loads the catalog's modules through jiti first. */
const HELPER_START_TIMEOUT_MS = 30_000

/**
 * Starts the review helper as `pnpm review` does, with no terminal on its input or its output.
 *
 * @param args - The helper's arguments.
 * @returns The helper's exit status and what it wrote to each stream.
 */
function startWithoutATerminal(args: readonly string[]): {
  readonly status: number | null
  readonly stdout: string
  readonly stderr: string
} {
  const run = spawnSync(
    process.execPath,
    ['node_modules/jiti/lib/jiti-cli.mjs', 'scripts/review.ts', ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
  return { status: run.status, stdout: run.stdout, stderr: run.stderr }
}

test(
  'started with no terminal the helper ends with status 1, says on standard error that publishing needs the owner at a terminal, that nothing was changed and not to retry, names the summary command, and prints nothing else',
  { timeout: HELPER_START_TIMEOUT_MS },
  () => {
    // Arrange
    const args: string[] = []

    // Act
    const run = startWithoutATerminal(args)

    // Assert
    expect(run).toEqual({
      status: 1,
      stdout: '',
      stderr:
        'review: publishing needs the owner at a terminal, and none is attached. Nothing was changed. Do not retry: ask the owner to run `pnpm review` in a terminal. The summary of what waits needs no terminal: run `pnpm review:summary`. (DW2001) ERRORS.md#dw2001\n',
    })
  },
)

test(
  'the summary runs with no terminal: it ends with status 0 and prints what waits, each area against its floor and each kind of site against its own',
  { timeout: HELPER_START_TIMEOUT_MS },
  () => {
    // Arrange
    const args = ['--summary']

    // Act
    const run = startWithoutATerminal(args)
    const lines = run.stdout.split('\n')

    // Assert
    expect([run.status, run.stderr]).toEqual([0, ''])
    expect(lines[0]).toMatch(
      /^(?:\d+ links?, \d+ variants? and \d+ entr(?:y|ies) wait|Nothing waits)\.$/u,
    )
    expect(lines).toContain(
      'By area, the published entries against the v1 floor, and what waits there:',
    )
    expect(lines).toContain(
      'By kind of site, the published entries and variants against the v1 floor of 10:',
    )
  },
)
