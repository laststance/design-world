import { execFileSync } from 'node:child_process'

/** The folder of the entries, from the project's root: a name is added when a file appears here. */
const ENTRIES_FOLDER = 'content/atlas'

/**
 * Runs git in a folder and returns what it prints.
 *
 * @param folder - The folder git runs in: the project's root.
 * @param args - The arguments after `git`.
 * @returns The text git wrote to standard output.
 * @throws When git fails (an unknown reference, a folder that is no repository): its own message goes with it.
 */
function git(folder: string, args: readonly string[]): string {
  return execFileSync('git', args, {
    cwd: folder,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/**
 * Finds the newest version tag: the one with the highest number among `v1`, `v2` and so on.
 *
 * `pnpm changelog:draft` calls it to know where "since the last tag" starts.
 *
 * @param folder - The project's root.
 * @returns The tag's name, or `undefined` while the repository has no version tag.
 *
 * @example
 * ```ts
 * lastVersionTag('.') // => 'v2'
 * ```
 */
export function lastVersionTag(folder: string): string | undefined {
  const tags = git(folder, [
    'tag',
    '--list',
    'v[1-9]*',
    '--sort=-version:refname',
  ])
  // The list is newest first; a repository with no such tag gives an empty text
  return tags.split('\n').find((tag) => /^v[1-9]\d*$/u.test(tag))
}

/**
 * Lists the files of the entries that were added between a reference and the commit now checked out. A file moved to
 * another place (an entry whose area changed) is no addition.
 *
 * `pnpm changelog:draft` calls it with the last tag, or with the commit of the newest version in `CHANGELOG.md`.
 *
 * @param folder - The project's root.
 * @param since - A tag or a commit.
 * @returns The added files' paths from the project's root, in git's order.
 * @throws When `since` names nothing the repository has (a shallow clone lacks old commits).
 *
 * @example
 * ```ts
 * addedEntryFiles('.', 'v1') // => ['content/atlas/components/toast.mdx', …]
 * ```
 */
export function addedEntryFiles(folder: string, since: string): string[] {
  const output = git(folder, [
    'diff',
    '--name-only',
    '--diff-filter=A',
    '--find-renames',
    `${since}..HEAD`,
    '--',
    ENTRIES_FOLDER,
  ])
  return output.split('\n').filter((file) => file !== '')
}

/**
 * Gives the short hash of the commit now checked out: what a version's `Commit` field holds.
 *
 * @param folder - The project's root.
 * @returns Seven characters of 0-9 and a-f.
 *
 * @example
 * ```ts
 * headCommit('.') // => '1a2b3c4'
 * ```
 */
export function headCommit(folder: string): string {
  return git(folder, ['rev-parse', '--short=7', 'HEAD']).trim()
}
