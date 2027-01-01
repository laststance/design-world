import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

import {
  hashBytes,
  hashOfHashes,
  type WalkedSession,
} from '../../lib/source-ledger.ts'

/**
 * Folders whose child folders are part of a session although they stand outside the session's own folder: an archive
 * that keeps the ideas of two sessions side by side. A child folder is part of the session when its name matches.
 */
interface SessionPart {
  /** The folder, from the home folder, with `/` as the separator. */
  readonly path: string
  /** The names of the child folders that are part of the session. */
  readonly only: RegExp
}

/**
 * A folder of the owner's that is one session: where it is from the home folder, the folders inside it that are
 * not part of it, and the folders elsewhere that are.
 */
interface SessionRoot {
  /** The session's own folder, from the home folder, with `/` as the separator. It holds the manifest. */
  readonly path: string
  /** Folders inside it, from it, that are no part of it (sessions of their own, or an archive of several). */
  readonly nested: readonly string[]
  /** Folders elsewhere whose child folders belong to it. */
  readonly alsoFrom?: readonly SessionPart[]
}

/**
 * The sessions of the owner's tried ideas, as `PRODUCT_GOAL.md` ("載せるもの 2", "試した案") lists them: four sessions
 * of Product Inspiration, and the trial folders of four projects with the sessions archived inside two of them. The
 * archive of one project keeps the ideas that two of its sessions put aside, side by side: the ideas of the earlier
 * session stand beside that session's own folder, and the one idea of the later session beside them.
 *
 * `pnpm sources:ledger` walks each of them; a folder that moves or a session that is added changes this list and the
 * ledger together.
 */
export const SESSION_ROOTS: readonly SessionRoot[] = [
  {
    path: '.config/Product Inspiration/CoreLive/2026-11-18-desktop-settings',
    nested: [],
  },
  {
    path: '.config/Product Inspiration/desktop-walkthrough/2026-11-19-hud-controls',
    nested: [],
  },
  {
    path: '.config/Product Inspiration/desktop-walkthrough/2026-11-20-reading-feedback',
    nested: [],
  },
  {
    path: '.config/Product Inspiration/desktop-walkthrough/2026-12-01-hud-right-end',
    nested: [],
  },
  {
    path: 'laststance/corelive/_trials',
    nested: ['_archived'],
    alsoFrom: [
      { path: 'laststance/corelive/_trials/_archived', only: /^pattern-1-/u },
    ],
  },
  {
    path: 'laststance/corelive/_trials/_archived/2026-07-14-completed-filters',
    nested: [],
    alsoFrom: [
      {
        path: 'laststance/corelive/_trials/_archived',
        only: /^pattern-[2-5]-/u,
      },
    ],
  },
  { path: 'laststance/skills-desktop/_trials', nested: ['_archived'] },
  {
    path: 'laststance/skills-desktop/_trials/_archived/background-image-20260907',
    nested: [],
  },
  { path: 'laststance/Engage/_trials/routine-auto-add', nested: [] },
  { path: 'repository/vigil/_trials', nested: [] },
]

/**
 * The folders the walk leaves out wherever it meets them, each with why. None of them holds a file the owner wrote as
 * an idea: they hold what a package manager installed, what a build wrote, or what a run of the trial wrote.
 */
export const LEFT_OUT_FOLDERS: Readonly<Record<string, string>> = {
  node_modules: 'the dependencies a package manager installed',
  dist: 'what a build of the trial wrote',
  'user-data':
    'the profile of a browser that the trial’s Electron window wrote as it ran: caches, cookies and logs, which change on every launch',
}

/** The files the walk leaves out wherever it meets them: what the operating system writes into a folder. */
export const LEFT_OUT_FILES: readonly string[] = ['.DS_Store']

/**
 * The folder of the owner's found designs in the project's main checkout, from the project's root. The owner copied the
 * found designs there on 2026-12-06; git ignores it, so that nothing of it is ever committed.
 */
export const FOUND_DESIGNS_PROJECT_FOLDER = 'Web UI'

/** The folder the found designs were collected in, from the home folder: the walk reads it when the project holds no copy. */
export const FOUND_DESIGNS_HOME_FOLDER = 'Pictures/Web UI'

/** The name of the manifest file a session may have in its own folder. */
const MANIFEST_FILE = '.manifest.json'

/**
 * Lists the files of a folder of a session, in no particular order, leaving out the {@link LEFT_OUT_FOLDERS}, the
 * {@link LEFT_OUT_FILES} and the folders that are no part of the session.
 *
 * @param folder - The folder to list, as a path on this machine.
 * @param sessionFolder - The folder the session's own part starts at, which the left-out folders are named from.
 * @param nested - The folders, from the session's folder, that are no part of the session.
 * @param leftOutFolders - The names of the folders to leave out wherever they stand: the {@link LEFT_OUT_FOLDERS} for a
 * session, none for the found designs, where no folder may go without a row for its files.
 * @returns The paths of the files found, on this machine.
 */
function filesIn(
  folder: string,
  sessionFolder: string,
  nested: readonly string[],
  leftOutFolders: Readonly<Record<string, string>> = LEFT_OUT_FOLDERS,
): string[] {
  const found: string[] = []
  // Each item of the folder is a folder to list or leave out, or a file to hash
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, item.name)
    // A folder is left out, is no part of the session, or is listed in turn
    if (item.isDirectory()) {
      const isLeftOut = Object.hasOwn(leftOutFolders, item.name)
      const isNested = nested.includes(relative(sessionFolder, path))
      // A folder that is neither left out nor outside the session is listed in turn
      if (!isLeftOut && !isNested) {
        found.push(...filesIn(path, sessionFolder, nested, leftOutFolders))
      }
    } else if (item.isFile() && !LEFT_OUT_FILES.includes(item.name)) {
      // A file the system wrote is left out; any other is part of the session
      found.push(path)
    }
  }
  return found
}

/**
 * Lists the files of the child folders of a folder that a session takes from it.
 *
 * @param home - The home folder, which the part's path starts from.
 * @param part - The folder and the pattern of the child folders that belong to the session.
 * @returns The paths of the files found, on this machine.
 */
function filesOfPart(home: string, part: SessionPart): string[] {
  const folder = join(home, part.path)
  return readdirSync(folder, { withFileTypes: true })
    .filter((item) => item.isDirectory() && part.only.test(item.name))
    .flatMap((item) => {
      const child = join(folder, item.name)
      return filesIn(child, child, [])
    })
}

/**
 * Lists the files of one session of the owner's, with the path of each on this machine.
 *
 * {@link walkSession} hashes them; the ledger's generator reads the paths too, since it is the one place that may
 * know a file's name (it never writes one down).
 *
 * @param home - The home folder, which a root's path starts from.
 * @param root - The session.
 * @returns The paths of the session's files, in no particular order.
 * @throws When the session's folder is not there.
 *
 * @example
 * ```ts
 * filesOfSession(homedir(), SESSION_ROOTS[0]).length // => 11
 * ```
 */
export function filesOfSession(home: string, root: SessionRoot): string[] {
  const folder = join(home, root.path)
  // The folders are on the owner's machine alone: say which is missing
  if (!existsSync(folder)) {
    throw new Error(`The session folder ${root.path} is not on this machine.`)
  }
  return [
    ...filesIn(folder, folder, root.nested),
    ...(root.alsoFrom ?? []).flatMap((part) => filesOfPart(home, part)),
  ]
}

/**
 * Hashes the files of one session of the owner's, and finds the hash it is known by.
 *
 * `pnpm sources:ledger` calls it for each of the {@link SESSION_ROOTS}; the ledger's generator calls it too, so that
 * the rows are made by the rules the check applies.
 *
 * @param home - The home folder, which a root's path starts from.
 * @param root - The session.
 * @returns The hash of each file, and the manifest hash: the hash of the session's `.manifest.json`, or, when it has
 * none, the hash of the listing of the files that stand directly in its folder.
 * @throws When the session's folder is not there.
 *
 * @example
 * ```ts
 * walkSession(homedir(), SESSION_ROOTS[0]).files.length // => 11
 * ```
 */
export function walkSession(home: string, root: SessionRoot): WalkedSession {
  const folder = join(home, root.path)
  const paths = filesOfSession(home, root)
  const hashByPath = new Map(
    paths.map((path) => [path, hashBytes(readFileSync(path))]),
  )
  const manifestPath = join(folder, MANIFEST_FILE)
  const directHashes = paths
    // The files that stand directly in the session's folder, not in a folder of it
    .filter((path) => dirname(path) === folder)
    .map((path) => hashByPath.get(path) ?? '')
  return {
    files: [...hashByPath.values()],
    manifest: hashByPath.has(manifestPath)
      ? (hashByPath.get(manifestPath) ?? '')
      : hashOfHashes(directHashes),
  }
}

/**
 * Walks every session of the owner's on this machine.
 *
 * @param home - The home folder.
 * @returns One walk for each of the {@link SESSION_ROOTS}, in their order.
 * @throws When a session's folder is not there ({@link walkSession}).
 *
 * @example
 * ```ts
 * walkSessions(homedir()).length // => 10
 * ```
 */
export function walkSessions(home: string): WalkedSession[] {
  return SESSION_ROOTS.map((root) => walkSession(home, root))
}

/**
 * Finds the folder the owner's found designs are read from on this machine: the copy in the project's checkout when it
 * is there, and the folder the designs were collected in otherwise. Both hold the same files with the same hashes, so
 * the ledger's rows are the same whichever is read.
 *
 * {@link walkFoundDesigns} calls it; a worktree has no copy (only the main checkout does), so it reads the home folder.
 *
 * @param projectRoot - The project's folder.
 * @param home - The home folder.
 * @returns The folder's path on this machine.
 * @throws When neither folder is on this machine: a walk that skipped the found designs would let the script say that
 * every file has a destination when it had not looked at them.
 *
 * @example
 * ```ts
 * foundDesignsFolder('/work/design-world', '/Users/someone') // => '/Users/someone/Pictures/Web UI' in a worktree
 * ```
 */
export function foundDesignsFolder(projectRoot: string, home: string): string {
  const inProject = join(projectRoot, FOUND_DESIGNS_PROJECT_FOLDER)
  // The project's copy is the one the owner told the workers to read
  if (existsSync(inProject)) {
    return inProject
  }
  const inHome = join(home, FOUND_DESIGNS_HOME_FOLDER)
  // The folder of the owner's collection stands in for a checkout with no copy (a worktree)
  if (existsSync(inHome)) {
    return inHome
  }
  throw new Error(
    `The found designs are on neither ${FOUND_DESIGNS_PROJECT_FOLDER}/ of the project nor ${FOUND_DESIGNS_HOME_FOLDER}/ of the home folder of this machine.`,
  )
}

/**
 * Hashes every file of the owner's found designs: the captures, and the notes and the script that stand beside them.
 * Nothing is left out but the files the system writes ({@link LEFT_OUT_FILES}), so that a file added to the folder has
 * no row until it gets one.
 *
 * `pnpm sources:ledger` calls it beside {@link walkSessions}; the ledger's generator calls it too.
 *
 * @param projectRoot - The project's folder, which may hold the copy of the found designs.
 * @param home - The home folder, which holds the collection when the project holds no copy.
 * @returns The SHA-256 of each file, in no particular order; two files with the same bytes give the same hash twice.
 * @throws When the folder is not on this machine ({@link foundDesignsFolder}).
 *
 * @example
 * ```ts
 * walkFoundDesigns(process.cwd(), homedir()).length // => 109
 * ```
 */
export function walkFoundDesigns(projectRoot: string, home: string): string[] {
  const folder = foundDesignsFolder(projectRoot, home)
  return filesIn(folder, folder, [], {}).map((path) =>
    hashBytes(readFileSync(path)),
  )
}
