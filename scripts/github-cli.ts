import { spawnSync } from 'node:child_process'

/**
 * Runs the GitHub command line with arguments and gives what it printed: the shape of {@link runGitHubCli}, which the
 * release gate's functions take, so that a test hands them a fake and nothing goes to GitHub.
 */
export type GitHubCli = (args: readonly string[]) => string

/**
 * Wraps a GitHub command line so that one run of the gate asks each question once: a question asked again gets its
 * first answer, and a question whose asking failed is asked again. So every check of one run judges one state of
 * GitHub: the round's check and the row of E2E's whole run read the same runs, and a run that turns green between them
 * is never judged twice (#1080).
 *
 * `qa:release` wraps {@link runGitHubCli} with it once for each run of the gate.
 *
 * @param gh - The GitHub command line to ask.
 * @returns The same command line, asking each distinct question once.
 * @throws What `gh` throws, each time a question that failed is asked.
 *
 * @example
 * ```ts
 * const gh = askedOnce(runGitHubCli)
 * gh(['api', 'repos/{owner}/{repo}/commits/main', '--jq', '.sha']) // asks GitHub
 * gh(['api', 'repos/{owner}/{repo}/commits/main', '--jq', '.sha']) // the first answer, not asked again
 * ```
 */
export function askedOnce(gh: GitHubCli): GitHubCli {
  const answers = new Map<string, string>()
  return (args) => {
    const question = JSON.stringify(args)
    const answer = answers.get(question) ?? gh(args)
    answers.set(question, answer)
    return answer
  }
}

/**
 * Runs a command line tool with arguments (no shell, so that no argument is read as shell words) and gives what it
 * printed. By default the tool is the GitHub command line, `gh`, which finds its token in `GH_TOKEN` or its own login.
 *
 * The script that talks to GitHub (`qa:release`) hands it to the functions that need a GitHub command line; tests
 * give those functions a fake instead.
 *
 * @param args - The arguments.
 * @param command - The tool; `gh` unless given.
 * @returns What the tool printed on its standard output.
 * @throws When the tool cannot run or exits with a status other than 0; the error holds what it printed on its
 * standard error, which never holds the token.
 *
 * @example
 * ```ts
 * runGitHubCli(['api', 'repos/laststance/design-world/pulls/1', '--jq', '.merged']) // => 'true\n'
 * ```
 */
export function runGitHubCli(
  args: readonly string[],
  command: string = 'gh',
): string {
  const run = spawnSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  // A tool that did not start has no status
  if (run.error !== undefined) {
    throw new Error(`${command} could not start: ${run.error.message}`)
  }
  // Any other status than 0 is a refusal, which the error carries as the tool wrote it
  if (run.status !== 0) {
    throw new Error(`${command} ${args[0] ?? ''} failed: ${run.stderr.trim()}`)
  }
  return run.stdout
}
