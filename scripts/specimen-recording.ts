import {
  closeSync,
  constants,
  fstatSync,
  linkSync,
  lstatSync,
  mkdtempSync,
  openSync,
  readdirSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import type { Stats } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'

import {
  accessibilityTreeFile,
  shownVariants,
  specimenAddress,
  stillFile,
} from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import { narrowWindowOf, specimenWindowOf } from '../lib/specimen-window.ts'
import type { SpecimenWindow } from '../lib/specimen-window.ts'

/** One recording of a specimen: where it runs, the window it runs in, and the files the recording writes. */
export interface RecordingJob {
  readonly variantId: string
  /** The specimen page's address in its still state, from the review build's root. */
  readonly address: string
  /** The window the still is taken at. */
  readonly window: SpecimenWindow
  /** Where the still goes, from the project root. */
  readonly stillPath: string
  /** Where the accessibility tree goes, from the project root; `null` for a narrow still, which has none of its own. */
  readonly treePath: string | null
}

/**
 * Lists what the recording script records: every variant the review build shows, at its window size and, for a wide
 * one, at a phone's stage, in its still state (forced through `?state=`, so that the still never depends on a
 * default).
 *
 * The recording script (`record-specimens.ts`) calls it with the review build's catalog.
 *
 * @param catalog - The catalog of the review build.
 * @returns One job per still of the shown variants.
 *
 * @example
 * ```ts
 * recordingJobs(reviewCatalog)[0]
 * // => { variantId: 'drawer--overlay', address: '/specimens/drawer--overlay?state=open', window: { widthPx: 1024, heightPx: 576 }, stillPath: 'variants/drawer/drawer--overlay.png', treePath: 'variants/drawer/drawer--overlay.aria.yml' }
 * ```
 */
export function recordingJobs(catalog: Catalog): RecordingJob[] {
  return shownVariants(catalog).flatMap(({ variant }) => {
    const narrowWindow = narrowWindowOf(variant.platform)
    const job = {
      variantId: variant.id,
      address: `${specimenAddress(variant.id)}?${new URLSearchParams({ state: variant.stillState }).toString()}`,
      window: specimenWindowOf(variant.platform),
      stillPath: stillFile(variant),
      treePath: accessibilityTreeFile(variant),
    }
    return narrowWindow === null
      ? [job]
      : [
          job,
          {
            ...job,
            window: narrowWindow,
            stillPath: stillFile(variant, 'narrow'),
            treePath: null,
          },
        ]
  })
}

/** What a request of the recording script is given: what ends it when its time is up. */
interface RequestOptions {
  readonly signal: AbortSignal
}

/**
 * Makes sure nothing answers yet at the address the recording script is about to serve the review build on. The
 * preview server refuses a port that is held (`strictPort`, which `blume.config.ts` sets), so a server left over from an
 * earlier run, or one of another checkout, would stop the script's own server from starting, and would answer in its
 * place: this says so before the script starts its server, with the address.
 *
 * The recording script calls it before it starts its server.
 *
 * Whatever takes the connection holds the port, also when it never answers.
 *
 * @param origin - The address the script serves the review build on.
 * @param request - Asks the address (the script passes `fetch`).
 * @param timeoutMs - How long something that takes the connection has for its answer.
 * @throws When anything holds the port.
 *
 * @example
 * ```ts
 * await assertNothingAnswers('http://127.0.0.1:8823', fetch, 2000)
 * ```
 */
export async function assertNothingAnswers(
  origin: string,
  request: (address: string, options: RequestOptions) => Promise<unknown>,
  timeoutMs: number,
): Promise<void> {
  const signal = AbortSignal.timeout(timeoutMs)
  const isHeld = await request(origin, { signal }).then(
    () => true,
    () => signal.aborted,
  )
  // Only the server the script starts itself may be recorded
  if (isHeld) {
    throw new Error(
      `Something already answers at ${origin}. Stop it first: the script records only the server it starts itself.`,
    )
  }
}

/**
 * Waits until a limit of time is reached.
 *
 * @param signal - The limit.
 * @returns Nothing, once it is.
 */
async function aborted(signal: AbortSignal): Promise<null> {
  return new Promise((resolve) => {
    signal.addEventListener('abort', () => {
      resolve(null)
    })
  })
}

/**
 * Waits until the preview server the recording script started answers, and makes sure that it is that server: two
 * checkouts that record at the same time can both find the port free, the second server then cannot have it, and both
 * scripts would read the first. So the script puts a file with a text of its own into the build it serves, and only a
 * server that hands that text out is its own.
 *
 * The recording script calls it once it has started its server.
 *
 * @param input - The address of the file and its text, how to ask for it (the script passes `fetch`), what says that
 * the server has ended (`null` while it runs), how long to wait at most, and how long between two tries.
 * @throws When the server has ended, with what it said; when it has not answered in time, or another one answers.
 *
 * @example
 * ```ts
 * await waitForOwnServer({ address: 'http://127.0.0.1:8823/recording-1.txt', text: '1', request: fetch, ended: () => null, timeoutMs: 30_000, pauseMs: 250 })
 * ```
 */
export async function waitForOwnServer(input: {
  readonly address: string
  readonly text: string
  readonly request: (
    address: string,
    options: RequestOptions,
  ) => Promise<{ readonly text: () => Promise<string> }>
  readonly ended: () => string | null
  readonly timeoutMs: number
  readonly pauseMs: number
}): Promise<void> {
  // One limit for all of it: the connection, the answer and its text, which a server may begin and never end
  const signal = AbortSignal.timeout(input.timeoutMs)
  const timeIsUp = aborted(signal)
  // Ask until this build answers, its server ends or the time is up
  while (!signal.aborted) {
    const end = input.ended()
    // A server that has ended never answers: what it said is the reason
    if (end !== null) {
      throw new Error(`The preview server ended before it answered. ${end}`)
    }
    const answer = await Promise.race([
      input
        .request(input.address, { signal })
        .then(async (response) => response.text())
        .catch(() => null),
      timeIsUp,
    ])
    if (answer === input.text) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, input.pauseMs))
  }
  throw new Error(
    `This checkout's review build did not answer at ${new URL(input.address).origin} in time: its server is slow, or another server has taken the port.`,
  )
}

/** What a recording of one job gives: the still's picture, its look and, with the still at the variant's own window, the tree. */
export interface Recording {
  readonly still: Uint8Array
  /** The fingerprint of the still's look. */
  readonly look: string
  readonly tree: string
}

/** One file a recording writes. */
interface RecordedFile {
  /** The file's path from the project root. */
  readonly path: string
  readonly content: Uint8Array | string
}

/** Where the fingerprints of the stills' looks go, which the test of the stills compares. */
const LOOKS_FILE = 'tests/review/still-looks.json'

/**
 * Takes every recording and gives the files to write once the last one is taken, none before: a specimen that never
 * becomes ready would otherwise leave new stills and trees beside the old ones' fingerprints.
 *
 * The recording script calls it and writes the files.
 *
 * @param jobs - What to record.
 * @param take - Records one job.
 * @returns The files: each job's still, its tree where it has one, and the fingerprints of all looks.
 * @throws What a recording throws; nothing is written then.
 *
 * @example
 * ```ts
 * const files = await recordJobs(jobs, async (job) => record(job))
 * files.at(-1)?.path // => 'tests/review/still-looks.json'
 * ```
 */
export async function recordJobs(
  jobs: readonly RecordingJob[],
  take: (job: RecordingJob) => Promise<Recording>,
): Promise<RecordedFile[]> {
  const files: RecordedFile[] = []
  const looks: Record<string, string> = {}
  // One after the other, so that each specimen has the machine to itself
  for (const job of jobs) {
    const recording = await take(job)
    files.push({ path: job.stillPath, content: recording.still })
    looks[job.stillPath] = recording.look
    // The tree is recorded once, with the still at the variant's own window
    if (job.treePath !== null) {
      files.push({ path: job.treePath, content: recording.tree })
    }
  }
  return [
    ...files,
    { path: LOOKS_FILE, content: `${JSON.stringify(looks, null, 2)}\n` },
  ]
}

/**
 * The beginning of the name of the folder a run of the recording script makes for itself inside each folder a recorded
 * file goes to, on the same disk as the places there (also where that folder is a volume of its own), so that each file
 * takes its place in one step. Its leading dot keeps Blume's own search for pages out of it, and git ignores it at any
 * depth.
 */
const RUN_FOLDER_PREFIX = '.recording-'

/** What is at a path, a link not followed: a link is neither the file nor the folder it may point to. */
type FoundAtPath = 'nothing' | 'folder' | 'file' | 'link'

/**
 * A folder recorded files go to, as the run found it before it made or wrote anything: the run works inside that very
 * folder only, never in another one put in its place since, nor through a link put on the way to it since.
 */
interface FolderOfPlaces {
  /** The project's folder, from which the way down to this one is walked. */
  readonly projectRoot: string
  /** The folder's path. */
  readonly path: string
  /** Its device and inode when the run looked at it. */
  readonly identity: string
}

/**
 * A folder the run made for itself inside a folder of places, on the same disk as the places there: the new files wait
 * in it, and the old ones are kept in it. The run works in that very folder only, never in another one or a link put in
 * its place since.
 */
interface RunFolder {
  readonly path: string
  /** Its device and inode, noted when the run made it. */
  readonly identity: string
  /** The folder of places it is in. */
  readonly folder: FolderOfPlaces
}

/**
 * A file the run holds open until it lets go of it: meanwhile no other file is given its device and inode, also once no
 * name is left to it, so that the run knows that very file again wherever it looks.
 */
interface HeldFile {
  /** Says whether what is at a path, a link not followed, is the held file. */
  readonly isAt: (path: string) => boolean
  /** Lets go of the file. */
  readonly release: () => void
}

/**
 * What looks at paths, tells files apart, makes folders, writes, links, renames and removes files, works from inside a
 * folder and holds files: Node's own functions ({@link NODE_DISK}), or a test's.
 */
interface FileSystem {
  /** Makes a folder of its own, whose name is the prefix and something no other folder has, and gives its path. */
  readonly makeFolder: (prefix: string) => string
  /** Writes a file; with `flag: 'wx'` only where nothing is yet, so that a link there is never written through. */
  readonly write: (
    path: string,
    content: Uint8Array | string,
    options: { readonly flag: 'wx' },
  ) => void
  /** Gives a file a second name, which keeps the file when another one takes its first name. */
  readonly link: (existing: string, secondName: string) => void
  /** Moves a file, replacing in one step what is where it goes. */
  readonly rename: (from: string, to: string) => void
  /** Says what is at a path, a link not followed. */
  readonly whatIsAt: (path: string) => FoundAtPath
  /**
   * Says which file is at a path, a link not followed: its device and inode, which no other file has while it is
   * there; throws when nothing is there.
   */
  readonly identityOf: (path: string) => string
  /** Removes one file, never a folder: all the run ever removes in a place. */
  readonly removeFile: (path: string) => void
  /** Removes the run's own folder of the action with the files in it: never another folder. */
  readonly removeFolder: (path: string) => void
  /**
   * Runs an action from inside a folder of places, and gives what the action gives: walks down to it from the
   * project's folder again, one folder at a time, each looked at from the one above it itself, through no link, file
   * or nothing; then works from that folder, once it is found to be the very one the run looked at, until the action
   * ends. Every path the action names in it is found from the folder itself, never again through the folders above it,
   * which another writer could have made lead elsewhere meanwhile; a path in the run's own folder there (the third
   * argument) only while that is still the very folder the run made, and from inside it wherever nothing outside it
   * is named. Throws, running nothing more, where one of those folders, or one on the way, has changed.
   */
  readonly within: <Result>(
    folder: FolderOfPlaces,
    action: () => Result,
    runFolder?: RunFolder,
  ) => Result
  /** Holds the file at a path, a link not followed, until the run lets go of it. */
  readonly hold: (path: string) => HeldFile
}

/** How {@link assertRealFoldersOnTheWay} and {@link NODE_DISK} name what stands where a project folder belongs. */
const NOT_A_FOLDER: Readonly<Record<Exclude<FoundAtPath, 'folder'>, string>> = {
  link: 'is a link, not a folder of the project',
  file: 'is a file, not a folder',
  nothing: 'is not there',
}

/**
 * What {@link NODE_DISK} throws where a folder the run works in, or its own folder there, is no longer the one it found
 * or made: the run then does nothing more there, and names, for each place it cannot give back, what kept it.
 */
class ChangedFolderError extends Error {}

/** Where {@link NODE_DISK} works during an action: the folder of places, and the run's own folder there, if any. */
interface Workplace {
  readonly folder: FolderOfPlaces
  readonly runFolder: RunFolder | null
}

/**
 * Where {@link NODE_DISK} works while it runs an action (the process's working folder is the folder of places, or the
 * run's own folder there for a moment), or `null` between two actions.
 */
let workplace: Workplace | null = null

/**
 * Says what lstat found at a path.
 *
 * @param found - What lstat gave, `undefined` where nothing is.
 * @returns What is there, a link told apart from what it points to.
 */
function whatIsThere(found: Stats | undefined): FoundAtPath {
  // Nothing is there yet: the first recording of a variant
  if (found === undefined) {
    return 'nothing'
  }
  // A link is told apart from what it points to, which may be outside the project
  if (found.isSymbolicLink()) {
    return 'link'
  }
  return found.isDirectory() ? 'folder' : 'file'
}

/**
 * Gives the device and inode of what is at a path, a link not followed, in full: a number cannot hold every inode a
 * disk gives.
 *
 * @param path - The path, as Node's functions find it.
 * @returns The device and inode.
 * @throws When nothing is there.
 */
function identityAt(path: string): string {
  const { dev, ino } = lstatSync(path, { bigint: true })
  return `${String(dev)}:${String(ino)}`
}

/**
 * Makes sure the process works from the very folder of an identity.
 *
 * @param identity - The folder's device and inode.
 * @param changed - Gives the error for a folder that is another one.
 * @throws What `changed` gives, when the working folder is another one.
 */
function assertWorkingFrom(
  identity: string,
  changed: () => ChangedFolderError,
): void {
  // Another folder than the one the run found or made: nothing is done in it
  if (identityAt('.') !== identity) {
    throw changed()
  }
}

/**
 * Makes the process work from a folder of places: walks down to it from the project's folder, one folder at a time,
 * each looked at from the one above it itself, and makes sure it is the very folder the run looked at.
 *
 * {@link NODE_DISK} calls it to begin an action.
 *
 * @param folder - The folder of places.
 * @throws When a folder on the way is no longer a real folder, or the folder is no longer the one the run looked at.
 */
function walkTo(folder: FolderOfPlaces): void {
  // The project's folder may well be reached through a link: the walk begins in it
  process.chdir(folder.projectRoot)
  const parts = relative(folder.projectRoot, folder.path)
    .split(sep)
    .filter((part) => part !== '')
  // Down one folder at a time, each looked at from the folder above it itself
  for (const [depth, part] of parts.entries()) {
    const found = whatIsThere(lstatSync(part, { throwIfNoEntry: false }))
    // Nothing goes through what is no longer a real folder of the project: a link there could lead out of it
    if (found !== 'folder') {
      throw new ChangedFolderError(
        `${join(folder.projectRoot, ...parts.slice(0, depth + 1))} ${NOT_A_FOLDER[found]} now, though the run found a folder there: no recorded file goes through it.`,
      )
    }
    process.chdir(part)
  }
  // The very folder the run looked at before it wrote anything, never another one put in its place since
  assertWorkingFrom(
    folder.identity,
    () =>
      new ChangedFolderError(
        `${folder.path} is no longer the folder the run found there: no recorded file goes into it.`,
      ),
  )
}

/**
 * Says that the run's own folder is no longer the one the run made: another folder, or a link, has been put in its
 * place, which gets nothing.
 *
 * @param runFolder - The run's own folder.
 * @returns The error.
 */
function changedRunFolder(runFolder: RunFolder): ChangedFolderError {
  return new ChangedFolderError(
    `${runFolder.path} is no longer the folder the run made there: nothing goes into it, and nothing comes out of it.`,
  )
}

/**
 * Gives the run's own folder of the action when a path is in it.
 *
 * @param path - A path the run names.
 * @returns The run's own folder, or `null` for a path elsewhere or between two actions.
 */
function runFolderOf(path: string): RunFolder | null {
  const runFolder = workplace?.runFolder ?? null
  return runFolder !== null && dirname(path) === runFolder.path
    ? runFolder
    : null
}

/**
 * Runs one operation from inside the run's own folder, by the bare name of its file: enters the folder by its name from
 * the folder of places, makes sure it is the very folder the run made (what a link there leads to is not), and comes
 * back by `..`, the folder the run's folder is in now, which must still be the folder of places: a run's folder moved
 * elsewhere meanwhile stops the action. An operation that fails ends the action, whose end gives the process its own
 * working folder back.
 *
 * @param runFolder - The run's own folder of the action.
 * @param operation - The operation, on bare names.
 * @returns What the operation gives.
 * @throws When the run's folder is no longer the one the run made, or is no longer in the folder of places; what the
 * operation throws.
 */
function insideRunFolder<Result>(
  runFolder: RunFolder,
  operation: () => Result,
): Result {
  const changed = (): ChangedFolderError => changedRunFolder(runFolder)
  process.chdir(basename(runFolder.path))
  // A link there led elsewhere, and another folder is no folder of the run's: either way nothing is done there
  assertWorkingFrom(runFolder.identity, changed)
  const result = operation()
  process.chdir('..')
  // Back in the folder of places, unless the run's folder has been moved out of it meanwhile
  assertWorkingFrom(runFolder.folder.identity, changed)
  return result
}

/**
 * Gives the path by which Node's functions find a place from the working folder, for an operation that names a path
 * in the folder of places and one in the run's own folder there. The run's folder is then reached by its name from
 * the folder of places, and only while it is still the very folder the run made: POSIX moves or links a file between
 * two folders only by their paths, which leaves the moment between this look and the operation.
 *
 * @param path - A path the run names: inside an action, one in the folder of places or in the run's own folder there.
 * @returns The path from the working folder inside an action, else the path itself.
 * @throws When the path is in the run's own folder, and that is no longer the folder the run made.
 */
function fromWorkingFolder(path: string): string {
  // Between two actions: the path as the run gives it
  if (workplace === null) {
    return path
  }
  const runFolder = runFolderOf(path)
  // Through the run's own folder only while it is still the very folder the run made
  if (
    runFolder !== null &&
    identityAt(basename(runFolder.path)) !== runFolder.identity
  ) {
    throw changedRunFolder(runFolder)
  }
  return relative(workplace.folder.path, path)
}

/**
 * Runs an operation that names one path: in the run's own folder, from inside it, by the file's bare name; elsewhere,
 * by the path from the working folder.
 *
 * @param path - A path the run names.
 * @param operation - The operation, on the name it is given.
 * @returns What the operation gives.
 * @throws What {@link insideRunFolder} or the operation throws.
 */
function atPath<Result>(
  path: string,
  operation: (name: string) => Result,
): Result {
  const runFolder = runFolderOf(path)
  // In the run's own folder: from inside it, never through its name
  if (runFolder !== null) {
    return insideRunFolder(runFolder, () => operation(basename(path)))
  }
  return operation(fromWorkingFolder(path))
}

/**
 * Node's own functions for {@link putInPlace}, which the recording script passes. While it runs an action inside a
 * folder (`within`), the process works from that folder, which stays its working folder also when another writer makes
 * the path to it lead elsewhere, and every function finds the paths it is given from there: a file of the run's own
 * folder there from inside that folder, by its bare name, where nothing outside it is named. The process has its own
 * working folder back after each action. The run is synchronous: nothing else of the process uses a relative path
 * meanwhile.
 *
 * @example
 * ```ts
 * putInPlace(files, process.cwd(), NODE_DISK)
 * ```
 */
export const NODE_DISK: FileSystem = {
  // Inside an action mkdtemp names the folder from the working folder: the full path puts the prefix's folder first
  makeFolder: (prefix) =>
    join(dirname(prefix), basename(mkdtempSync(fromWorkingFolder(prefix)))),
  write: (path, content, options) => {
    atPath(path, (name) => {
      writeFileSync(name, content, options)
    })
  },
  link: (existing, secondName) => {
    linkSync(fromWorkingFolder(existing), fromWorkingFolder(secondName))
  },
  rename: (from, to) => {
    renameSync(fromWorkingFolder(from), fromWorkingFolder(to))
  },
  whatIsAt: (path) =>
    atPath(path, (name) =>
      whatIsThere(lstatSync(name, { throwIfNoEntry: false })),
    ),
  identityOf: (path) => atPath(path, identityAt),
  // unlink fails on a folder: it never removes one, let alone what is in it
  removeFile: (path) => {
    atPath(path, unlinkSync)
  },
  removeFolder: (path) => {
    const runFolder = workplace?.runFolder
    // Nothing but the run's own folder of the action goes
    if (runFolder?.path !== path) {
      throw new Error(`${path} is not the run's own folder here: it stays.`)
    }
    insideRunFolder(runFolder, () => {
      // Its files, by their bare names: unlink fails on a folder, which only another writer can have put there
      for (const name of readdirSync('.')) {
        unlinkSync(name)
      }
    })
    // Back in the folder of places: rmdir removes nothing but an empty folder, and never goes through a link
    rmdirSync(basename(path))
  },
  within: <Result>(
    folder: FolderOfPlaces,
    action: () => Result,
    runFolder?: RunFolder,
  ): Result => {
    const previous = process.cwd()
    try {
      walkTo(folder)
      workplace = { folder, runFolder: runFolder ?? null }
      return action()
    } finally {
      workplace = null
      process.chdir(previous)
    }
  },
  hold: (path) => {
    // Read only, never through a link, and without waiting where the file is a pipe
    const descriptor = atPath(path, (name) =>
      openSync(
        name,
        constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
      ),
    )
    const { dev, ino } = fstatSync(descriptor, { bigint: true })
    return {
      isAt: (place) => {
        const found = atPath(place, (name) =>
          lstatSync(name, { bigint: true, throwIfNoEntry: false }),
        )
        return found?.dev === dev && found.ino === ino
      },
      release: (): void => {
        closeSync(descriptor)
      },
    }
  },
}

/**
 * Makes sure that every recorded file's path leads to a place inside the project's folder: a path from that folder
 * (never an absolute one, which names a place of its own), with no `..` part, whose place is below that folder. The
 * catalog gives such paths; one that is not would have the run write, and replace, a file outside the project.
 *
 * {@link putInPlace} calls it first, before it looks at the disk.
 *
 * @param paths - The places' paths, meant to be from the project's folder, with forward slashes.
 * @param projectRoot - The project's folder.
 * @throws When a path does not stay inside the project, naming it.
 */
function assertPathsInsideTheProject(
  paths: readonly string[],
  projectRoot: string,
): void {
  // Every path, before anything is made
  for (const path of paths) {
    const fromRoot = relative(projectRoot, join(projectRoot, path))
    // An absolute path, a `..` part, or a place that is not below the project's folder (that folder itself, or beyond)
    if (
      isAbsolute(path) ||
      path.split('/').includes('..') ||
      fromRoot === '' ||
      fromRoot.split(sep)[0] === '..' ||
      isAbsolute(fromRoot)
    ) {
      throw new Error(
        `${path} does not stay inside the project: a recorded file goes only to a place below ${projectRoot}, and none was written.`,
      )
    }
  }
}

/**
 * Makes sure that every folder on the way from the project's folder to each place is a real folder, and no link: a
 * link there (to a folder shared with other checkouts, say) would take the new file, and the old one it replaces, to a
 * folder outside the project. lstat looks only at the last part of a path, through any link above it, so each folder
 * on the way is looked at on its own, from the top down. What it finds holds only for the moment it looks: the run
 * walks the way again each time it works in a folder ({@link FileSystem}'s `within`).
 *
 * {@link putInPlace} calls it before it makes, writes or moves anything, once {@link assertPathsInsideTheProject} has
 * found every path to stay inside the project.
 *
 * @param paths - The places' paths from the project's folder, with forward slashes.
 * @param projectRoot - The project's folder, which is not looked at itself: it may well be reached through a link.
 * @param disk - What tells a folder from a link.
 * @throws When a folder on the way is a link, a file or not there, naming it.
 */
function assertRealFoldersOnTheWay(
  paths: readonly string[],
  projectRoot: string,
  disk: FileSystem,
): void {
  // Each folder once, after every folder above it
  const folders = new Set(
    paths.flatMap((path) => {
      const parts = path.split('/').slice(0, -1)
      return parts.map((part, depth) =>
        join(projectRoot, ...parts.slice(0, depth), part),
      )
    }),
  )
  // From the top down, so that no folder is looked at through a link above it
  for (const folder of folders) {
    const found = disk.whatIsAt(folder)
    // Nothing goes through what is not a real folder of the project, and nothing has been made or written yet
    if (found !== 'folder') {
      throw new Error(
        `${folder} ${NOT_A_FOLDER[found]}: no recorded file goes through it, and none was written.`,
      )
    }
  }
}

/**
 * Gives what a map has under a key, and makes it for the first call with that key: the run looks at each folder of
 * places once, and makes its own folder in each once.
 *
 * {@link putInPlace} calls it for the folder of each file, and for the run's folder there.
 *
 * @param made - What was made so far, by key; what it makes is added.
 * @param key - The key.
 * @param make - Makes what goes under the key.
 * @returns What is under the key.
 */
function onceFor<Value>(
  made: Map<string, Value>,
  key: string,
  make: () => Value,
): Value {
  const found = made.get(key)
  // An earlier call with the same key has made it
  if (found !== undefined) {
    return found
  }
  const value = make()
  made.set(key, value)
  return value
}

/**
 * Makes the run's own folder inside a folder of places, and notes its identity: the run works in that very folder
 * only.
 *
 * {@link putInPlace} calls it for the first file that goes to a folder of places.
 *
 * @param folder - The folder of places.
 * @param disk - What makes folders, tells files apart and works from inside a folder.
 * @returns The run's folder.
 * @throws When the folder of places has changed since the run looked at it, or the run's folder cannot be made.
 */
function makeRunFolder(folder: FolderOfPlaces, disk: FileSystem): RunFolder {
  return disk.within(folder, () => {
    const path = disk.makeFolder(join(folder.path, RUN_FOLDER_PREFIX))
    return { path, identity: disk.identityOf(path), folder }
  })
}

/**
 * Removes the run's folders with the files in them, but those that keep an old file that could not go back, each from
 * inside the folder of places it is in. One that cannot go keeps no other one from going.
 *
 * {@link putInPlace} calls it once every new file is in its place, or once a file could not be written;
 * {@link takePlaces} once it has given back every place it could.
 *
 * @param runFolders - The run's folders.
 * @param disk - What removes folders and works from inside a folder.
 * @param kept - The paths of the run's folders that stay, each with an old file still away.
 * @returns For each run's folder that could not go, an error naming it and why; empty when every one has gone.
 */
function removeRunFolders(
  runFolders: Iterable<RunFolder>,
  disk: FileSystem,
  kept: ReadonlySet<string> = new Set(),
): unknown[] {
  const failures: unknown[] = []
  // One by one: each is a folder the run made for itself
  for (const runFolder of runFolders) {
    // An old file still away stays where the error says it waits
    if (!kept.has(runFolder.path)) {
      try {
        disk.within(
          runFolder.folder,
          () => {
            disk.removeFolder(runFolder.path)
          },
          runFolder,
        )
      } catch (failure) {
        // A folder of the run that cannot go stays, named with why, and keeps no other one from going
        failures.push(
          new Error(
            `${runFolder.path} could not be removed: ${String(failure)}`,
            {
              cause: failure,
            },
          ),
        )
      }
    }
  }
  return failures
}

/**
 * Says which folders of the run could not go, and why, for an error.
 *
 * @param leftBehind - What {@link removeRunFolders} gave.
 * @returns Each one's error, one after the other.
 */
function whyFoldersStay(leftBehind: readonly unknown[]): string {
  return leftBehind.map(String).join('; ')
}

/** A recorded file on its way: where it goes, and the run's folder beside that place, where it waits until then. */
interface FileOnItsWay {
  readonly place: string
  readonly runFolder: RunFolder
  /** The new file, in the run's folder. */
  readonly waiting: string
  /** Where the run's folder keeps what the place had until every new file is in its place. */
  readonly backup: string
  /**
   * The new file, which the run holds until it is over: a place is the run's own while this very file is in it. A disk
   * gives a freed inode to the next file or folder it makes (Linux does at once), so without the hold the place alone
   * could not tell the run's file from what another writer has put there since.
   */
  readonly newFile: HeldFile
}

/** A place a recorded file has taken. */
interface TakenPlace {
  readonly file: FileOnItsWay
  /** Whether the place had a file (or a link), which waits in the file's backup; else it had nothing. */
  readonly hadOne: boolean
}

/**
 * The errors of a disk that gives no file a second name: one without hard links (exFAT and FAT drives, some network and
 * container mounts: ENOTSUP, EOPNOTSUPP, EPERM, ENOSYS), Linux where the file is another user's (EPERM), and a file
 * that has as many names as it can have (EMLINK).
 */
const LINK_REFUSALS: ReadonlySet<string> = new Set([
  'ENOTSUP',
  'EOPNOTSUPP',
  'EPERM',
  'ENOSYS',
  'EMLINK',
])

/**
 * Says whether giving a file a second name failed because the disk gives none here, which the run gets by without, or
 * for another reason, which ends the run.
 *
 * @param error - What the link threw.
 * @returns Whether the disk refused the second name.
 */
function isLinkRefused(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    LINK_REFUSALS.has(error.code)
  )
}

/**
 * Says that a place no longer holds the file the run found there, where the run then replaces nothing.
 *
 * @param place - The place.
 * @returns The error.
 */
function changedOldFile(place: string): Error {
  return new Error(
    `${place} no longer holds the file the run found there: another writer has changed it, and the run replaces nothing there.`,
  )
}

/**
 * Moves what is in a place to the place's backup in the run's folder, the place then having nothing. The move goes
 * over a file the run first writes there: a move replaces a file with a file or a link, never with a folder, so that a
 * folder another writer may have put in the place meanwhile stays where it is, and never goes with the run's folder.
 *
 * {@link takePlace} calls it for a link in a place, {@link replaceOldFile} for an old file on a disk without second
 * names.
 *
 * @param place - The place.
 * @param backup - Where what it had goes.
 * @param disk - What writes and renames files.
 * @throws When the move fails: among others where a folder is in the place, which stays there.
 */
function moveAside(place: string, backup: string, disk: FileSystem): void {
  disk.write(backup, '', { flag: 'wx' })
  disk.rename(place, backup)
}

/**
 * Puts a new file into a place that had nothing a moment ago, never over what has come into it since: as a second name
 * of the waiting file, which fails where something is; or, on a disk that gives no file a second name, by a move, once
 * the place is seen to have nothing still.
 *
 * {@link takePlace} and {@link replaceOldFile} call it for a place that has nothing.
 *
 * @param waiting - The new file, in the run's folder.
 * @param place - The place.
 * @param disk - What looks at paths, links and renames files.
 * @throws When something has come into the place since the look, which stays as it is; when the link or the move fails.
 */
function putIntoEmptyPlace(
  waiting: string,
  place: string,
  disk: FileSystem,
): void {
  try {
    disk.link(waiting, place)
  } catch (error) {
    // Anything but a disk that gives no second names: the error says why
    if (!isLinkRefused(error)) {
      throw error
    }
    // A move replaces what is where it goes: the place must still have nothing. POSIX has no move only into nothing,
    // which leaves another writer the moment between this look and the move
    if (disk.whatIsAt(place) !== 'nothing') {
      throw new Error(
        `${place} has had something put in it since the run found it empty: it stays as it is.`,
      )
    }
    disk.rename(waiting, place)
  }
}

/**
 * Puts one recorded file in its place, keeping what the place had in the run's folder beside it, and counts the place
 * as taken from the moment it has lost what it had.
 *
 * {@link takePlaces} calls it for each file in turn, from inside the folder of its place.
 *
 * @param file - The file on its way.
 * @param taken - The places taken so far, to which this one is added.
 * @param disk - What looks at paths, tells files apart, holds, writes, links and renames them.
 * @throws When a folder is in the place, when something has come into the place since the look, or a link or a move
 * fails.
 */
function takePlace(
  file: FileOnItsWay,
  taken: TakenPlace[],
  disk: FileSystem,
): void {
  const { place, waiting, backup } = file
  const found = disk.whatIsAt(place)
  // A folder where a file goes is nothing the script recorded: it stays as it is
  if (found === 'folder') {
    throw new Error(`${place} is a folder: a recorded file goes there.`)
  }
  // The first recording of a variant: taken back, the new file goes again, and only that very file
  if (found === 'nothing') {
    putIntoEmptyPlace(waiting, place, disk)
    taken.push({ file, hadOne: false })
    return
  }
  // A link in the place is no file of the project (content files are never links, so this is an anomaly): it is moved
  // away as it is, and the place has nothing until the new file comes. A second name of a link is, on some systems,
  // one of the file it points to, which taking the place back would put there instead of the link.
  if (found === 'link') {
    moveAside(place, backup, disk)
    // Taken at once: the place has lost its link
    taken.push({ file, hadOne: true })
    putIntoEmptyPlace(waiting, place, disk)
    return
  }
  replaceOldFile(file, taken, disk)
}

/**
 * Replaces the old file in a place with the new one, and keeps the old one in the run's folder beside it: as a second
 * name there, the new file then replacing it in one step, so that the place never has nothing and a run cut off at any
 * moment leaves it the old file or the new one; or, on a disk that gives no file a second name, moved there, the place
 * having nothing until the new file comes. Either way only the very file the run found there is replaced, never one
 * another writer has saved there since.
 *
 * {@link takePlace} calls it for a place that has a file.
 *
 * @param file - The file on its way.
 * @param taken - The places taken so far, to which this one is added once it has lost its old file.
 * @param disk - What tells files apart, holds, writes, links and renames them.
 * @throws When the place no longer holds the file the run found there, which stays; when a link or a move fails.
 */
function replaceOldFile(
  file: FileOnItsWay,
  taken: TakenPlace[],
  disk: FileSystem,
): void {
  const { place, waiting, backup } = file
  // Held from the look on: the run knows the file it found there again, also once it has a second name
  const oldFile = disk.hold(place)
  try {
    try {
      disk.link(place, backup)
    } catch (error) {
      // Anything but a disk that gives no second names: the error says why
      if (!isLinkRefused(error)) {
        throw error
      }
      // No second names here: the old file moves aside, and only the file the run found there. POSIX has no move of
      // only a given file, which leaves another writer the moment between this look and the move
      if (!oldFile.isAt(place)) {
        throw changedOldFile(place)
      }
      moveAside(place, backup, disk)
      // Taken at once: the place has lost its old file
      taken.push({ file, hadOne: true })
      putIntoEmptyPlace(waiting, place, disk)
      return
    }
    // The place must still hold the very file its second name keeps: another writer may have saved over it since the
    // look. POSIX has no move over only a given file, which leaves the moment between this look and the move
    if (!oldFile.isAt(place) || !oldFile.isAt(backup)) {
      throw changedOldFile(place)
    }
    disk.rename(waiting, place)
    // Taken once the new file is there: until then the place still has its old file
    taken.push({ file, hadOne: true })
  } finally {
    oldFile.release()
  }
}

/**
 * Gives one place back what it had, but only where the place holds the very file the run put there (or, where it had a
 * file, nothing): its old file, which replaces the new one in one step, or nothing where it had none. What another
 * writer has put there since stays, and so does the old file, in the run's folder.
 *
 * {@link takeAllBack} calls it for each place taken, from inside the folder of the place.
 *
 * @param takenPlace - The place, its file, and whether its old file waits in the run's folder.
 * @param disk - What looks at paths, renames and removes files.
 * @throws When the old file cannot go back; when the place holds something another writer has put there since (a
 * file, a folder or a link), which stays as it is, naming it and where the old file waits.
 */
function takePlaceBack({ file, hadOne }: TakenPlace, disk: FileSystem): void {
  const { place, newFile } = file
  // The place had none: only the very file the run put there goes, never what another writer has put there since
  if (!hadOne) {
    // A name is removed whatever file it has: POSIX leaves the moment between this look and the removal
    if (!newFile.isAt(place)) {
      throw new Error(
        `${place} is no longer the file the run put there: it stays as it is.`,
      )
    }
    disk.removeFile(place)
    return
  }
  // The place had a file: the old one goes back over the run's own new file, or where the place has nothing, never over
  // another writer's. POSIX has no move over only a given file, which leaves the moment between this look and the move
  if (!newFile.isAt(place) && disk.whatIsAt(place) !== 'nothing') {
    throw new Error(
      `${place} holds what another writer has put there since the run's own file: it stays as it is, and the old one waits in ${file.backup}.`,
    )
  }
  disk.rename(file.backup, place)
}

/**
 * Takes back what {@link takePlaces} did, last first and each place on its own, so that a place that cannot be given
 * back what it had keeps no other one from it.
 *
 * @param taken - The places taken, in the order they were.
 * @param disk - What looks at paths, renames and removes files, and works from inside a folder.
 * @returns What kept a place from being given back what it had, and the paths of the run's folders that keep an old
 * file still away; both empty when every place has what it had again.
 */
function takeAllBack(
  taken: readonly TakenPlace[],
  disk: FileSystem,
): { readonly failures: unknown[]; readonly foldersKept: ReadonlySet<string> } {
  const failures: unknown[] = []
  const foldersKept = new Set<string>()
  // Last first, each place on its own
  for (const takenPlace of taken.toReversed()) {
    try {
      disk.within(
        takenPlace.file.runFolder.folder,
        () => {
          takePlaceBack(takenPlace, disk)
        },
        takenPlace.file.runFolder,
      )
    } catch (failure) {
      // A folder that has changed says nothing of the places in it: the error names the place it kept
      failures.push(
        failure instanceof ChangedFolderError
          ? new Error(
              `${takenPlace.file.place} could not be given back what it had: ${failure.message}`,
              { cause: failure },
            )
          : failure,
      )
      // An old file that could not go back waits in the run's folder beside its place, which stays with it
      if (takenPlace.hadOne) {
        foldersKept.add(takenPlace.file.runFolder.path)
      }
    }
  }
  return { failures, foldersKept }
}

/**
 * Puts each recorded file in its place, one right after the other. When one cannot take its place, every place taken
 * so far is given back what it had (its old file, or nothing where it had none), but one that holds what another
 * writer has put there since, which stays, its old file staying in the run's folder.
 *
 * {@link putInPlace} calls it once every file is written.
 *
 * @param files - The files, each written in the run's folder beside its place.
 * @param runFolders - The run's folders, which go once the places are given back, but one that keeps an old file that
 * could not go back.
 * @param disk - What looks at paths, tells files apart, holds, writes, links, renames and removes them, and works from
 * inside a folder.
 * @throws What a link or a move throws, once every place is given back what it had and every run's folder has gone;
 * else an error that names what kept the files from their places, each place that could not be given back what it
 * had and why, the run's folders that keep an old file still away, and each run's folder that could not go and why.
 */
function takePlaces(
  files: readonly FileOnItsWay[],
  runFolders: readonly RunFolder[],
  disk: FileSystem,
): void {
  const taken: TakenPlace[] = []
  try {
    // One right after the other, in the order the files come, each from inside the folder of its place
    for (const file of files) {
      disk.within(
        file.runFolder.folder,
        () => {
          takePlace(file, taken, disk)
        },
        file.runFolder,
      )
    }
  } catch (error) {
    const { failures, foldersKept } = takeAllBack(taken, disk)
    const leftBehind = removeRunFolders(runFolders, disk, foldersKept)
    // Every place has what it had again and every run's folder has gone: the run ends with what kept the file
    if (failures.length === 0 && leftBehind.length === 0) {
      throw error
    }
    // The places that could not be given back what they had, each with why
    const notGivenBack =
      failures.length > 0
        ? `, and not every place could be given back what it had (${failures.map(String).join('; ')})`
        : ''
    // Only an old file that could not go back is still away, in a run's folder that stays
    const stillAway =
      foldersKept.size > 0
        ? ` The old files still away are in ${[...foldersKept].join(', ')}.`
        : ''
    // A run's folder that could not go is named with the rest, never instead of it
    const notRemoved =
      leftBehind.length > 0
        ? ` Not every folder of the run could be removed (${whyFoldersStay(leftBehind)}).`
        : ''
    throw new Error(
      `The recorded files could not take their places (${String(error)})${notGivenBack}.${stillAway}${notRemoved}`,
      { cause: new AggregateError([...failures, ...leftBehind]) },
    )
  }
}

/** A recorded file before the run writes it: what it holds, where it goes, and the folder of that place. */
interface FileToWrite {
  readonly place: string
  readonly content: Uint8Array | string
  readonly folder: FolderOfPlaces
}

/**
 * Writes one recorded file as a new file in the run's folder beside its place, and holds the new file from then on.
 *
 * {@link putInPlace} calls it for each file in turn, from inside the folder of its place, with the run's folder there.
 *
 * @param file - The file and its place.
 * @param index - Its number among the recorded files: two files of one name never meet in a run's folder.
 * @param runFolder - The run's folder beside the place.
 * @param disk - What writes and holds files.
 * @returns The file on its way, waiting in the run's folder.
 * @throws When the file cannot be written or held.
 */
function writeBeside(
  { place, content }: FileToWrite,
  index: number,
  runFolder: RunFolder,
  disk: FileSystem,
): FileOnItsWay {
  const waiting = join(
    runFolder.path,
    `new-${String(index)}-${basename(place)}`,
  )
  disk.write(waiting, content, { flag: 'wx' })
  return {
    place,
    runFolder,
    waiting,
    backup: join(runFolder.path, `old-${String(index)}-${basename(place)}`),
    newFile: disk.hold(waiting),
  }
}

/**
 * Puts the recorded files in their places. Each is written first as a new file in a folder the run makes for itself
 * inside the folder of the file's place, on the same disk as the place (also where that folder is a volume of its
 * own), and only when the last one is there do they take their places, one right after the other: each old file keeps
 * its place, with a second name in the run's folder, until its new one replaces it in one step, so that a run cut off
 * at any moment leaves every place its old file or its new one. On a disk that gives no file a second name (exFAT, say)
 * the old file moves into the run's folder instead, and its place has nothing until the new one comes. A disk that is
 * full leaves the old files as they were, and so does a file that cannot take its place: every place taken by then is
 * given back what it had, but only where it still holds the very file the run put there (or, where it had a file,
 * nothing): what another writer has put there since stays, and so does the old file, in the run's folder, both named
 * in the error. The run holds each new file until it is over, and each old file while it replaces it, so that no
 * other file can be given their device and inode meanwhile.
 *
 * Before anything is made or written, every path must stay inside the project (from its folder, with no `..` part, to a
 * place below it), and every folder on the way to each place must be a real folder of the project, never a link, which
 * could lead out of it. Then the run works only from inside the very folders it looked at: for each step there it
 * walks down to the folder again through real folders only, makes sure it is the one it looked at, and finds every
 * path from the folder itself, so that a folder that has become a link since, or another folder put in its place,
 * stops the run before it does anything there. Its own folders likewise: each is known by the identity it had when
 * the run made it, a file of it is written, held, looked at and removed from inside it by its bare name, and a move or
 * a second name between it and its place goes through its name only while it is still that folder; one swapped for a
 * link, or another folder, gets nothing, nor is anything of it removed. A link in a file's place is replaced, never
 * written through, and nothing the run did not make is written or removed, but the old files it replaces. POSIX has no
 * move over only a given file, nor into only nothing, nor between two folders but by their paths: another writer's
 * file put in a place, or a folder put in place of the run's own, in the moment between the run's last look and the
 * move is the one thing the run cannot keep.
 *
 * The recording script calls it with what {@link recordJobs} gave.
 *
 * @param files - The files.
 * @param projectRoot - The project's folder; every place must be below it, and every folder on the way a real one.
 * @param disk - What looks at paths, tells files apart, makes folders, writes, links, renames and removes files, works
 * from inside a folder and holds files.
 * @throws When a path does not stay inside the project, or a folder on the way to a place is a link, a file or not
 * there, naming it; nothing is made or written then. When a folder of places, one on the way to it or a folder of the
 * run has changed since, naming it; nothing more is done in it then. What writing a file or moving it throws; every
 * place has what it had then. When a place cannot be given back what it had either, an error that names what kept the
 * files from their places, each place that could not be given back and why, and where each old file still away waits.
 * A folder of the run that cannot be removed is named inside that error (or inside the error of a file that could not
 * be written, or in an error saying that the files are in their places), never instead of it.
 *
 * @example
 * ```ts
 * putInPlace(files, process.cwd(), NODE_DISK)
 * ```
 */
export function putInPlace(
  files: readonly RecordedFile[],
  projectRoot: string,
  disk: FileSystem,
): void {
  const paths = files.map(({ path }) => path)
  assertPathsInsideTheProject(paths, projectRoot)
  assertRealFoldersOnTheWay(paths, projectRoot, disk)
  const folders = new Map<string, FolderOfPlaces>()
  // Each folder of places as the run finds it before anything is made or written: the run works in those very folders
  const toWrite = files.map(({ path, content }) => {
    const place = join(projectRoot, path)
    const folder = onceFor(folders, dirname(place), () => ({
      projectRoot,
      path: dirname(place),
      identity: disk.identityOf(dirname(place)),
    }))
    return { place, content, folder }
  })
  const runFolders = new Map<string, RunFolder>()
  const onTheirWay: FileOnItsWay[] = []
  try {
    try {
      // Every file is written beside its place before any of them takes it
      for (const [index, file] of toWrite.entries()) {
        const runFolder = onceFor(runFolders, file.folder.path, () =>
          makeRunFolder(file.folder, disk),
        )
        onTheirWay.push(
          disk.within(
            file.folder,
            () => writeBeside(file, index, runFolder, disk),
            runFolder,
          ),
        )
      }
    } catch (error) {
      // What was written so far goes with the run's folders: the old files are still all there
      const leftBehind = removeRunFolders(runFolders.values(), disk)
      // A run's folder that could not go is named with what kept the files from being written, never instead of it
      if (leftBehind.length > 0) {
        throw new Error(
          `The recorded files could not be written (${String(error)}). Not every folder of the run could be removed (${whyFoldersStay(leftBehind)}).`,
          { cause: new AggregateError([error, ...leftBehind]) },
        )
      }
      throw error
    }
    takePlaces(onTheirWay, [...runFolders.values()], disk)
    // Every new file is in its place: the old ones go with the run's folders
    const leftBehind = removeRunFolders(runFolders.values(), disk)
    // A run's folder that could not go does not take back what is done: the error says so, and names each
    if (leftBehind.length > 0) {
      throw new Error(
        `The recorded files are in their places, but not every folder of the run could be removed (${whyFoldersStay(leftBehind)}).`,
        { cause: new AggregateError(leftBehind) },
      )
    }
  } finally {
    // The run lets go of its new files only once it is over
    for (const { newFile } of onTheirWay) {
      newFile.release()
    }
  }
}

/** The signals that end the recording script from outside: an interrupt from the keyboard, and a request to stop. */
const STOP_SIGNALS = ['SIGINT', 'SIGTERM'] as const

/**
 * Stops the script's preview server when the script itself is interrupted or told to stop. The server runs in a
 * process group of its own, which a signal to the script does not reach, and the script's `finally` does not run on a
 * signal: without this, the server would stay up and a later run would record it.
 *
 * The recording script calls it once its server is started.
 *
 * @param input - Where signals arrive (the script passes `process`), what stops the server, and how the script
 * leaves.
 *
 * @example
 * ```ts
 * stopServerOnSignal({ runner: process, stop: stopServer, exit: (code) => process.exit(code) })
 * ```
 */
export function stopServerOnSignal(input: {
  readonly runner: {
    readonly once: (
      signal: (typeof STOP_SIGNALS)[number],
      handler: () => void,
    ) => unknown
  }
  readonly stop: () => void
  readonly exit: (code: number) => void
}): void {
  // Either signal stops the server, then ends the script as failed
  for (const signal of STOP_SIGNALS) {
    input.runner.once(signal, () => {
      input.stop()
      input.exit(1)
    })
  }
}
