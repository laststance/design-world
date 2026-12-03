import { spawnSync } from 'node:child_process'
import { devNull } from 'node:os'

/**
 * Runs git in the project's folder with the owner's global ignore file left out, so that what git says is what this
 * project's own `.gitignore` says, on any machine.
 *
 * The root guard tests call it when they ask git what the project holds or ignores ({@link projectFiles} and the
 * ignore checks of `ignored-files.test.ts`).
 *
 * @param args - The git arguments, after the command's name.
 * @returns The command's exit status (0 or 1: the answer of a question such as `check-ignore`) and what it printed.
 * @throws When git cannot run, or exits with a status above 1, which is a failure of git and no answer.
 *
 * @example
 * ```ts
 * runGit(['check-ignore', '--quiet', 'reference/some-site/home.png']) // => { status: 0, output: '' }
 * runGit(['ls-files', '--', '.gstack']) // => { status: 0, output: '.gstack/pregate.json\n' }
 * ```
 */
export function runGit(args: readonly string[]): {
  status: number
  output: string
} {
  const run = spawnSync(
    'git',
    ['-c', `core.excludesFile=${devNull}`, ...args],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  // A status above 1 is a failure of git itself, which no test may take for the answer "no"
  if (run.status === null || run.status > 1) {
    throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`)
  }
  return { status: run.status, output: run.stdout }
}

/**
 * Lists every file git tracks or would take with `git add .`: the tracked ones and the untracked ones that
 * `.gitignore` does not ignore, from the project's root, in git's order. Git never enters an ignored folder, so
 * `reference/` (7.6 GB) is not walked.
 *
 * The root guard tests that scan the project's own files call it, so that none of them names a folder to walk or a
 * folder to skip by hand.
 *
 * @returns The files' paths, with `/` as the separator.
 * @throws When git cannot run ({@link runGit}).
 *
 * @example
 * ```ts
 * projectFiles() // => ['.coderabbit.yaml', '.fallowrc.json', …, 'variants/modal/modal--confirm.png', 'vercel.json', 'vitest.config.ts']
 * ```
 */
export function projectFiles(): string[] {
  const { output } = runGit([
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '-z',
  ])
  // `-z` ends each path with a NUL, so that no name is quoted or split
  return output.split('\0').filter((path) => path !== '')
}
