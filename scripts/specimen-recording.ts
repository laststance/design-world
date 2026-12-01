import { createHash } from 'node:crypto'
import {
  closeSync,
  constants,
  fstatSync,
  linkSync,
  lstatSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import type { BigIntStats, Stats } from 'node:fs'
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

/**
 * The most new files the run holds open at once. Where the disk gives a file a second name, the new file's name in the
 * run's folder keeps its identity and the run holds none; on a disk that gives none, it holds each new file it has
 * written into its place until it is over, so that no other file is given that file's identity meanwhile, and it stops
 * before it would hold more. Well under the 256 descriptors a process may be allowed: what the run opens to give places
 * back, and what the browser and the server use, always have descriptors left.
 */
const MAX_HELD_FILES = 128

/** How the run opens a file to read it: read only, never through a link, and without waiting where it is a pipe. */
const READ_FLAGS =
  constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK

/** What is at a path, a link not followed: a link is neither the file nor the folder it may point to. */
type FoundAtPath = 'nothing' | 'folder' | 'file' | 'link'

/** Which regular file is at a path, and what it holds: its device and inode, and the hash of its bytes. */
interface FileFingerprint {
  readonly identity: string
  readonly hash: string
}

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
 * What the run has made in one of its folders. Anything else there is not the run's, and stays.
 */
interface RunFolderNames {
  /** The names the run has made there and still has: they go once the run is over. */
  readonly removable: Set<string>
  /**
   * The names of what stays there once the run is over, which the error names: an old file that could not go back, or
   * what another writer had put in a place.
   */
  readonly kept: Set<string>
}

/**
 * A folder the run made for itself inside a folder of places, on the same disk as the places there: the new files wait
 * in it, and the old ones are kept in it. The run works in that very folder only, never in another one or a link put in
 * its place since.
 */
interface RunFolder {
  readonly path: string
  /** Its device and inode, noted from inside it when the run made it. */
  readonly identity: string
  /** The folder of places it is in. */
  readonly folder: FolderOfPlaces
  /** What the run has made in it. */
  readonly names: RunFolderNames
}

/**
 * A file the run holds open until it lets go of it: meanwhile no other file is given its device and inode, also once no
 * name is left to it, so that the run knows that very file again wherever it looks.
 */
interface HeldFile {
  /** The held file's device and inode. */
  readonly identity: string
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
  /**
   * Gives the device and inode of the folder the run has just made, found from inside it, once the run is sure that it
   * is that folder: its parent is the working folder, and it holds nothing yet. Throws otherwise.
   */
  readonly identityOfNewFolder: (path: string) => string
  /**
   * Writes a new file only where nothing is yet (`wx`, so that nothing there is ever written through or replaced), and
   * gives its device and inode; a write that fails once the file is made takes the file away again.
   */
  readonly write: (
    path: string,
    content: Uint8Array | string,
    options: { readonly flag: 'wx' },
  ) => string
  /**
   * Gives a file a second name, which keeps the file when another one takes its first name; fails where anything is.
   */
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
  /**
   * Says which regular file is at a path, a link not followed, and what it holds; `null` where nothing, or anything but
   * a regular file, is there.
   */
  readonly fingerprintOf: (path: string) => FileFingerprint | null
  /** Removes one file, never a folder: all the run ever removes in a place. */
  readonly removeFile: (path: string) => void
  /** Lists the names in the run's own folder of the action, from inside it. */
  readonly namesIn: (path: string) => readonly string[]
  /** Removes the run's own folder of the action once it holds nothing: never another folder, nor anything in one. */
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
 * Writes a device and an inode in full: a number cannot hold every inode a disk gives.
 *
 * {@link identityAt}, {@link writeNewFile}, {@link fingerprintAt} and {@link NODE_DISK}'s `hold` call it.
 *
 * @param found - What lstat or fstat gave, with big integers.
 * @returns The device and inode.
 */
function identityText(found: Pick<BigIntStats, 'dev' | 'ino'>): string {
  return `${String(found.dev)}:${String(found.ino)}`
}

/**
 * Gives the device and inode of what is at a path, a link not followed.
 *
 * @param path - The path, as Node's functions find it.
 * @returns The device and inode.
 * @throws When nothing is there.
 */
function identityAt(path: string): string {
  return identityText(lstatSync(path, { bigint: true }))
}

/**
 * Gives the code of an error of Node's functions.
 *
 * {@link openToRead}, {@link isLinkRefused} and {@link writeIntoEmptyPlace} call it.
 *
 * @param error - What a function threw.
 * @returns Its code (`ENOENT`, say), or `null` for an error without one.
 */
function errorCode(error: unknown): string | null {
  return error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string'
    ? error.code
    : null
}

/**
 * Gives the hash of the bytes of a file: a place holds the run's file only while its bytes are the ones the run wrote.
 *
 * {@link writeBeside} calls it for what the run writes, {@link fingerprintAt} for what a file holds.
 *
 * @param bytes - The bytes, or the text the run writes as UTF-8.
 * @returns The hash, in hexadecimal.
 */
function hashOf(bytes: Uint8Array | string): string {
  return createHash('sha256').update(bytes).digest('hex')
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
 * Gives the run's own folder of the action, which a path must name: nothing else is listed or removed as the run's
 * folder.
 *
 * {@link NODE_DISK}'s `namesIn` and `removeFolder` call it.
 *
 * @param path - The path of the folder.
 * @returns The run's own folder of the action.
 * @throws When the path names another folder, or no action runs.
 */
function ownRunFolder(path: string): RunFolder {
  const runFolder = workplace?.runFolder
  // Nothing but the run's own folder of the action
  if (runFolder?.path !== path) {
    throw new Error(`${path} is not the run's own folder here: it stays.`)
  }
  return runFolder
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
 * Gives the path by which Node's functions find a place from the working folder: inside an action, from the folder of
 * places; between two actions, the path itself.
 *
 * {@link atPath}, {@link betweenPaths} and {@link NODE_DISK}'s `makeFolder` call it.
 *
 * @param path - A path the run names.
 * @returns The path from the working folder inside an action, else the path itself.
 */
function fromWorkingFolder(path: string): string {
  // Between two actions: the path as the run gives it
  if (workplace === null) {
    return path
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
 * Makes sure the run's own folder is still the very folder its name finds from the folder of places, right before an
 * operation that names a path in it and one outside it, with nothing else done in between. POSIX links and moves a file
 * between two folders by their paths only (Node has no linkat or renameat, which find a path from a folder's
 * descriptor), so the operation finds the run's folder by its name once more: the moment between this look and the
 * operation is the one in which another writer could swap that folder for a link, unseen.
 *
 * {@link betweenPaths} calls it.
 *
 * @param runFolder - The run's own folder of the action.
 * @throws When its name finds another folder or a link.
 */
function assertRunFolderAtItsName(runFolder: RunFolder): void {
  // A link there leads elsewhere, and another folder is no folder of the run's
  if (identityAt(basename(runFolder.path)) !== runFolder.identity) {
    throw changedRunFolder(runFolder)
  }
}

/**
 * Runs an operation that names two paths (a second name, a move): both in the run's own folder, from inside it, by
 * their bare names; else from the folder of places, by the paths from there, the run's folder (where one path is in it)
 * looked at by its name last of all.
 *
 * {@link NODE_DISK}'s `link` and `rename` call it.
 *
 * @param from - The path of the file.
 * @param to - Where it goes, or the second name it gets.
 * @param operation - The operation, on the paths it is given.
 * @throws What {@link insideRunFolder}, {@link assertRunFolderAtItsName} or the operation throws.
 */
function betweenPaths(
  from: string,
  to: string,
  operation: (from: string, to: string) => void,
): void {
  const fromFolder = runFolderOf(from)
  const toFolder = runFolderOf(to)
  // Both in the run's own folder: from inside it, never through its name
  if (fromFolder !== null && fromFolder === toFolder) {
    insideRunFolder(fromFolder, () => {
      operation(basename(from), basename(to))
    })
    return
  }
  const fromPath = fromWorkingFolder(from)
  const toPath = fromWorkingFolder(to)
  const runFolder = fromFolder ?? toFolder
  // One path in the run's own folder: its name is looked at last of all, right before the operation
  if (runFolder !== null) {
    assertRunFolderAtItsName(runFolder)
  }
  operation(fromPath, toPath)
}

/**
 * Writes a new file, only where nothing is yet, and gives its device and inode, noted through its own descriptor: the
 * very file it made. A write that fails once the file is made takes the file away again, so that the run leaves the
 * whole file or nothing.
 *
 * {@link NODE_DISK}'s `write` calls it.
 *
 * @param name - The file's path, as Node's functions find it.
 * @param content - What the file holds.
 * @param flag - `wx`: a new file, or nothing.
 * @returns The new file's device and inode.
 * @throws When something is there already, or the file cannot be written.
 */
function writeNewFile(
  name: string,
  content: Uint8Array | string,
  flag: 'wx',
): string {
  // `wx` makes a new file or fails: nothing there is written through or replaced
  const descriptor = openSync(name, flag)
  try {
    writeFileSync(descriptor, content)
    return identityText(fstatSync(descriptor, { bigint: true }))
  } catch (error) {
    // The file it made is not whole: it goes again, by its name and right away, while it is the run's own
    unlinkSync(name)
    throw error
  } finally {
    closeSync(descriptor)
  }
}

/**
 * Opens a file to read it, a link not followed.
 *
 * {@link fingerprintAt} calls it.
 *
 * @param name - The file's path, as Node's functions find it.
 * @returns Its descriptor, or `null` where nothing or a link is there.
 * @throws When the file cannot be opened for another reason.
 */
function openToRead(name: string): number | null {
  try {
    return openSync(name, READ_FLAGS)
  } catch (error) {
    const code = errorCode(error)
    // Nothing there, or a link, which O_NOFOLLOW refuses: no file of the run's
    if (code === 'ENOENT' || code === 'ELOOP') {
      return null
    }
    throw error
  }
}

/**
 * Says which regular file is at a path, and what it holds, through one descriptor: its identity and its bytes are of
 * the very same file.
 *
 * {@link NODE_DISK}'s `fingerprintOf` calls it.
 *
 * @param name - The path, as Node's functions find it.
 * @returns Its identity and the hash of its bytes, or `null` where nothing, or anything but a regular file, is there.
 */
function fingerprintAt(name: string): FileFingerprint | null {
  const descriptor = openToRead(name)
  // Nothing there, or a link
  if (descriptor === null) {
    return null
  }
  try {
    const found = fstatSync(descriptor, { bigint: true })
    // Only a regular file holds bytes the run wrote: a folder, a pipe or a device is another writer's
    return found.isFile()
      ? {
          identity: identityText(found),
          hash: hashOf(readFileSync(descriptor)),
        }
      : null
  } finally {
    closeSync(descriptor)
  }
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
  identityOfNewFolder: (path) => {
    const folderIdentity = workplace?.folder.identity
    // From inside it, entered by its name: what it holds, and where it is, the way back by `..` included
    process.chdir(basename(path))
    const identity = identityAt('.')
    const names = readdirSync('.')
    const parentIdentity = identityAt('..')
    process.chdir('..')
    const changed = (why: string): ChangedFolderError =>
      new ChangedFolderError(
        `${path} is not the folder the run made: ${why}, and nothing goes into it.`,
      )
    // A link put there leads into a folder elsewhere, whose parent is another folder, and so does the way back
    if (
      parentIdentity !== folderIdentity ||
      identityAt('.') !== folderIdentity
    ) {
      throw changed(`it is not in ${dirname(path)}`)
    }
    // The folder the run has just made holds nothing: one that holds anything is another writer's
    if (names.length > 0) {
      throw changed(`it holds ${names.join(', ')}`)
    }
    return identity
  },
  write: (path, content, options) =>
    atPath(path, (name) => writeNewFile(name, content, options.flag)),
  link: (existing, secondName) => {
    betweenPaths(existing, secondName, linkSync)
  },
  rename: (from, to) => {
    betweenPaths(from, to, renameSync)
  },
  whatIsAt: (path) =>
    atPath(path, (name) =>
      whatIsThere(lstatSync(name, { throwIfNoEntry: false })),
    ),
  identityOf: (path) => atPath(path, identityAt),
  fingerprintOf: (path) => atPath(path, fingerprintAt),
  // unlink fails on a folder: it never removes one, let alone what is in it
  removeFile: (path) => {
    atPath(path, unlinkSync)
  },
  namesIn: (path) =>
    insideRunFolder(ownRunFolder(path), () => readdirSync('.')),
  removeFolder: (path) => {
    // Entered and left again: the very folder the run made, still in the folder of places
    insideRunFolder(ownRunFolder(path), () => undefined)
    // rmdir removes nothing but an empty folder, and never goes through a link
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
    const descriptor = atPath(path, (name) => openSync(name, READ_FLAGS))
    const { dev, ino } = fstatSync(descriptor, { bigint: true })
    return {
      identity: identityText({ dev, ino }),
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
 * Notes a name the run has made in its folder, which goes once the run is over.
 *
 * {@link writeBeside}, {@link moveAside}, {@link replaceOldFile} and {@link replaceInOneStep} call it.
 *
 * @param runFolder - The run's folder.
 * @param path - The path of what the run has made there.
 */
function noteMade(runFolder: RunFolder, path: string): void {
  runFolder.names.removable.add(basename(path))
}

/**
 * Notes that a name the run had made in its folder is gone from it: moved into a place, or removed.
 *
 * {@link putBack}, {@link replaceInOneStep} and {@link takePlaceBack} call it.
 *
 * @param runFolder - The run's folder.
 * @param path - The path that is gone.
 */
function noteGone(runFolder: RunFolder, path: string): void {
  runFolder.names.removable.delete(basename(path))
}

/**
 * Notes that what a name of the run's folder holds stays there once the run is over: the error names it.
 *
 * {@link moveFoundAside}, {@link takeOut} and {@link takeAllBack} call it.
 *
 * @param runFolder - The run's folder.
 * @param path - The path of what stays.
 */
function noteKept(runFolder: RunFolder, path: string): void {
  noteGone(runFolder, path)
  runFolder.names.kept.add(basename(path))
}

/**
 * Makes the run's own folder inside a folder of places, and notes its identity from inside it, once it is sure that it
 * is the folder it has just made (never one, or a link, another writer has put in its place meanwhile): the run works
 * in that very folder only.
 *
 * {@link putInPlace} calls it for the first file that goes to a folder of places.
 *
 * @param folder - The folder of places.
 * @param disk - What makes folders, looks at the one it has made and works from inside a folder.
 * @returns The run's folder, with nothing made in it yet.
 * @throws When the folder of places has changed since the run looked at it, the run's folder cannot be made, or what
 * stands at its name is not the folder the run made.
 */
function makeRunFolder(folder: FolderOfPlaces, disk: FileSystem): RunFolder {
  return disk.within(folder, () => {
    const path = disk.makeFolder(join(folder.path, RUN_FOLDER_PREFIX))
    return {
      path,
      identity: disk.identityOfNewFolder(path),
      folder,
      names: { removable: new Set<string>(), kept: new Set<string>() },
    }
  })
}

/**
 * Removes a name the run has made in its folder: one already gone (the second name the run moved into a place another
 * writer then saved over, or a name another writer removed) has nothing left to remove. It looks first rather than
 * catch the removal's error: an operation that fails inside the run's folder ends the action there.
 *
 * {@link removeRunFolder} calls it for each name the run has made.
 *
 * @param path - The name's path, in the run's folder.
 * @param disk - What looks at paths and removes files.
 * @throws What removing it throws.
 */
function removeUnlessGone(path: string, disk: FileSystem): void {
  // A name already gone has nothing left to remove
  if (disk.whatIsAt(path) !== 'nothing') {
    disk.removeFile(path)
  }
}

/**
 * Removes what the run has made in one of its folders, name by name, but what it keeps there, and then the folder, if
 * it holds nothing more. Anything else there is not the run's: it stays, and so does the folder, which the error names.
 *
 * {@link removeRunFolders} calls it from inside the folder of places the run's folder is in.
 *
 * @param runFolder - The run's folder.
 * @param disk - What removes files and folders, and lists the run's folder.
 * @throws When the run's folder holds what the run did not put there, naming it; what removing a file throws.
 */
function removeRunFolder(runFolder: RunFolder, disk: FileSystem): void {
  const { removable, kept } = runFolder.names
  // The run's own names, one by one
  for (const name of removable) {
    removeUnlessGone(join(runFolder.path, name), disk)
    removable.delete(name)
  }
  const others = disk.namesIn(runFolder.path).filter((name) => !kept.has(name))
  // What another writer has put there is not the run's to remove: it stays, and so does the folder
  if (others.length > 0) {
    throw new Error(
      `it holds ${others.join(', ')}, which the run did not put there: they stay, and so does the folder.`,
    )
  }
  // A folder that keeps what could not go back stays with it, which the error names
  if (kept.size === 0) {
    disk.removeFolder(runFolder.path)
  }
}

/**
 * Removes the run's folders, each from inside the folder of places it is in. One that cannot go keeps no other one from
 * going.
 *
 * {@link putInPlace} calls it once every new file is in its place, or once a file could not be written;
 * {@link takePlaces} once it has given back every place it could.
 *
 * @param runFolders - The run's folders.
 * @param disk - What removes files and folders, lists the run's folders and works from inside a folder.
 * @returns For each run's folder that could not go, an error naming it and why; empty when every one has gone, or stays
 * only with what the run keeps there.
 */
function removeRunFolders(
  runFolders: Iterable<RunFolder>,
  disk: FileSystem,
): unknown[] {
  const failures: unknown[] = []
  // One by one: each is a folder the run made for itself
  for (const runFolder of runFolders) {
    try {
      disk.within(
        runFolder.folder,
        () => {
          removeRunFolder(runFolder, disk)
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

/**
 * A recorded file on its way: where it goes, what it holds, and the run's folder beside that place, where it waits
 * until then.
 */
interface FileOnItsWay {
  readonly place: string
  readonly content: Uint8Array | string
  readonly runFolder: RunFolder
  /**
   * The new file, in the run's folder, where it stays until the run is over: once it is in its place too, this second
   * name keeps its identity, so that no other file is given it meanwhile (a disk gives a freed inode to the next file
   * it makes, Linux at once).
   */
  readonly waiting: string
  /** The new file's device and inode, noted as the run wrote it. */
  readonly identity: string
  /** The hash of what it holds: a place holds the run's file only while its bytes are these. */
  readonly hash: string
  /** Where the new file gets a second name of its own, which moves into a place that has a file. */
  readonly mover: string
  /** Where the run's folder keeps what the place had until every new file is in its place. */
  readonly backup: string
  /** Where the run's folder takes what is in the place, to look at it again, while it gives the place back. */
  readonly aside: string
}

/** A place a recorded file has taken. */
interface TakenPlace {
  readonly file: FileOnItsWay
  /** Whether the place had a file (or a link), which waits in the file's backup; else it had nothing. */
  readonly hadOne: boolean
  /**
   * The device and inode of the run's new file in the place, once it is there (`null` until then): set as it comes, on
   * a place counted as taken from the moment it lost what it had.
   */
  placed: string | null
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
  const code = errorCode(error)
  return code !== null && LINK_REFUSALS.has(code)
}

/**
 * Gives a file a second name, unless the disk gives none here.
 *
 * {@link replaceOldFile} calls it for an old file, {@link putIntoEmptyPlace} for a new one, {@link putBack} for what
 * the run keeps.
 *
 * @param existing - The file.
 * @param secondName - Its second name, where nothing may be.
 * @param disk - What links files.
 * @returns Whether the file has its second name; `false` where the disk refused it.
 * @throws What the link throws for any other reason: among others where something is at the second name.
 */
function linkUnlessRefused(
  existing: string,
  secondName: string,
  disk: FileSystem,
): boolean {
  try {
    disk.link(existing, secondName)
    return true
  } catch (error) {
    // Anything but a disk that gives no second names: the error says why
    if (!isLinkRefused(error)) {
      throw error
    }
    return false
  }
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
 * Moves what is in a place into the run's folder, the place then having nothing. The move goes over a file the run
 * first writes there: a move replaces a file with a file or a link, never with a folder, so that a folder another
 * writer may have put in the place meanwhile stays where it is, and never goes with the run's folder.
 *
 * {@link moveFoundAside} calls it for what the run found in a place, {@link takeOut} for its own file in a place it
 * gives back.
 *
 * @param place - The place.
 * @param backup - Where in the run's folder what the place has goes.
 * @param runFolder - The run's folder, which notes the name.
 * @param disk - What writes and renames files.
 * @throws When the move fails: among others where a folder is in the place, which stays there.
 */
function moveAside(
  place: string,
  backup: string,
  runFolder: RunFolder,
  disk: FileSystem,
): void {
  disk.write(backup, '', { flag: 'wx' })
  noteMade(runFolder, backup)
  disk.rename(place, backup)
}

/**
 * Puts what the run keeps in its folder back into a place that has nothing, never over what has come into it since: as
 * a second name, which fails where anything is (the name in the run's folder goes with the rest of the run's names); a
 * link, whose second name is, on some systems, one of the file it points to, or a file on a disk that gives none, by a
 * move once the place is seen to have nothing still.
 *
 * {@link moveFoundAside} and {@link takeOut} call it for another writer's file the run moved aside,
 * {@link takePlaceBack} for the old file of a place.
 *
 * @param kept - What the run keeps, in its folder.
 * @param place - The place.
 * @param runFolder - The run's folder, which notes a name moved out of it.
 * @param disk - What looks at paths, links and renames files.
 * @returns Whether it is back in the place; `false` where the place has something, which stays, and so does what the
 * run keeps.
 * @throws When the second name or the move fails for another reason.
 */
function putBack(
  kept: string,
  place: string,
  runFolder: RunFolder,
  disk: FileSystem,
): boolean {
  // Anything in the place stays as it is
  if (disk.whatIsAt(place) !== 'nothing') {
    return false
  }
  // A second name fails where anything has come into the place since the look
  if (disk.whatIsAt(kept) !== 'link' && linkUnlessRefused(kept, place, disk)) {
    return true
  }
  // POSIX has no move into only nothing (Linux's RENAME_NOREPLACE, macOS's RENAME_EXCL: Node exposes neither), which
  // leaves another writer the moment between the look and the move: what it puts in the place then is replaced
  disk.rename(kept, place)
  noteGone(runFolder, kept)
  return true
}

/**
 * Moves what the run found in a place into the place's backup in the run's folder, and makes sure it moved what it
 * found: a move takes what is in the place at that moment (POSIX has no move of only a given file), so what another
 * writer has put there since the look goes back where it was, and the run stops.
 *
 * {@link takePlace} calls it for a link in a place, {@link replaceOldFile} for an old file on a disk without second
 * names.
 *
 * @param file - The file on its way.
 * @param isFound - Says whether what is at a path is what the run found in the place.
 * @param disk - What looks at paths, writes, links and renames files.
 * @throws When the move fails; when another writer's file came into the place since the look, which goes back, or,
 * where something has come into the place since too, waits in the backup, naming it.
 */
function moveFoundAside(
  file: FileOnItsWay,
  isFound: (path: string) => boolean,
  disk: FileSystem,
): void {
  moveAside(file.place, file.backup, file.runFolder, disk)
  // What the run found waits in its folder until every new file is in its place
  if (isFound(file.backup)) {
    return
  }
  // Another writer's file goes back, never over what has come into the place since
  if (!putBack(file.backup, file.place, file.runFolder, disk)) {
    noteKept(file.runFolder, file.backup)
    throw new Error(
      `${file.place} no longer holds the file the run found there: what another writer put there waits in ${file.backup}, and what has come into it since stays.`,
    )
  }
  throw changedOldFile(file.place)
}

/**
 * Makes sure a place holds the run's new file once the run has put it there. A move or a second name between the run's
 * folder and the place finds that folder by its name ({@link assertRunFolderAtItsName}), so one that another writer has
 * swapped for a link in the moment before brings something else: that stays, and the run stops.
 *
 * {@link fillEmptyPlace} and {@link replaceInOneStep} call it.
 *
 * @param file - The file on its way.
 * @param identity - The device and inode of the run's new file in the place.
 * @param disk - What tells files apart.
 * @throws When the place holds anything else.
 */
function assertRunFileCame(
  file: FileOnItsWay,
  identity: string,
  disk: FileSystem,
): void {
  // Something else than the run's new file: it stays, and the error names the place
  if (disk.identityOf(file.place) !== identity) {
    throw new Error(
      `${file.place} holds something else than the run's new file once the run has put it there: it stays as it is.`,
    )
  }
}

/**
 * Writes the new file into a place that has nothing, as a new file, on a disk that gives no file a second name: only
 * where nothing is (`wx`), so that what another writer has put there since the look stays as it is.
 *
 * {@link putIntoEmptyPlace} calls it.
 *
 * @param file - The file on its way.
 * @param disk - What writes files.
 * @returns The device and inode of the new file in the place.
 * @throws When something has come into the place since the look, or the file cannot be written.
 */
function writeIntoEmptyPlace(file: FileOnItsWay, disk: FileSystem): string {
  try {
    return disk.write(file.place, file.content, { flag: 'wx' })
  } catch (error) {
    // Something has come into the place since the look: it stays
    if (errorCode(error) === 'EEXIST') {
      throw new Error(
        `${file.place} has had something put in it since the run found it empty: it stays as it is.`,
        { cause: error },
      )
    }
    throw error
  }
}

/**
 * Puts a new file into a place that had nothing a moment ago, never over what has come into it since: as a second name
 * of the waiting file, which fails where anything is; or, on a disk that gives no file a second name, written there as
 * a new file, only where nothing is, which the run then holds until it is over, and only while it holds fewer than
 * {@link MAX_HELD_FILES}.
 *
 * {@link fillEmptyPlace} calls it.
 *
 * @param file - The file on its way.
 * @param held - The new files the run holds.
 * @param disk - What links and writes files.
 * @returns The device and inode of the new file in the place, and whether the waiting file's name keeps it.
 * @throws When something has come into the place since the look, which stays as it is; when the run would hold more
 * files than it allows; when the link or the write fails.
 */
function putIntoEmptyPlace(
  file: FileOnItsWay,
  held: readonly HeldFile[],
  disk: FileSystem,
): { readonly identity: string; readonly isKeptByName: boolean } {
  // A second name of the waiting file, which fails where anything has come into the place since the look
  if (linkUnlessRefused(file.waiting, file.place, disk)) {
    return { identity: file.identity, isKeptByName: true }
  }
  // Each new file written into its place is held until the run is over: the run stops before it holds too many
  if (held.length >= MAX_HELD_FILES) {
    throw new Error(
      `${file.place} cannot take its place: on a disk that gives no file a second name the run holds each new file open until it is over, and it holds at most ${String(MAX_HELD_FILES)} at once.`,
    )
  }
  return { identity: writeIntoEmptyPlace(file, disk), isKeptByName: false }
}

/**
 * Holds the new file the run has written into its place, on a disk that gives no file a second name, until the run is
 * over: the descriptor keeps its identity, as a second name would.
 *
 * {@link fillEmptyPlace} calls it.
 *
 * @param file - The file on its way.
 * @param identity - The device and inode of the file the run wrote there.
 * @param held - The new files the run holds, to which this one is added.
 * @param disk - What holds files.
 * @throws When the place holds another file than the one the run wrote there, which stays as it is.
 */
function holdPlacedFile(
  file: FileOnItsWay,
  identity: string,
  held: HeldFile[],
  disk: FileSystem,
): void {
  const placed = disk.hold(file.place)
  held.push(placed)
  // The very file the run wrote there, never another one put in its place since
  if (placed.identity !== identity) {
    throw new Error(
      `${file.place} holds something else than the run's new file once the run has put it there: it stays as it is.`,
    )
  }
}

/**
 * Puts a new file into a place that has nothing, and counts the place as taken: one that had something from the moment
 * it lost it, one that had nothing from the moment the new file is in it.
 *
 * {@link takePlace} calls it for a place that has nothing, or once it has moved a link aside; {@link replaceOldFile}
 * once it has moved an old file aside.
 *
 * @param file - The file on its way.
 * @param hadOne - Whether the place had something, which waits in the file's backup.
 * @param taken - The places taken so far, to which this one is added.
 * @param held - The new files the run holds.
 * @param disk - What looks at paths, tells files apart, links, writes and holds files.
 * @throws What {@link putIntoEmptyPlace}, {@link holdPlacedFile} or {@link assertRunFileCame} throws.
 */
function fillEmptyPlace(
  file: FileOnItsWay,
  hadOne: boolean,
  taken: TakenPlace[],
  held: HeldFile[],
  disk: FileSystem,
): void {
  const takenPlace: TakenPlace = { file, hadOne, placed: null }
  // A place that had something is taken from the moment it lost it
  if (hadOne) {
    taken.push(takenPlace)
  }
  const placement = putIntoEmptyPlace(file, held, disk)
  takenPlace.placed = placement.identity
  // A place that had nothing is taken from the moment the new file is in it
  if (!hadOne) {
    taken.push(takenPlace)
  }
  // Where no second name keeps the new file's identity, a held descriptor does, once it is sure to be that file
  if (placement.isKeptByName) {
    assertRunFileCame(file, placement.identity, disk)
  } else {
    holdPlacedFile(file, placement.identity, held, disk)
  }
}

/**
 * Replaces the old file in a place with the new one in one step, once the old one has a second name in the run's
 * folder: a second name of the new file moves over it, so that the place never has nothing and a run cut off at any
 * moment leaves it the old file or the new one, and only while the place still holds the very file the run found there.
 *
 * {@link replaceOldFile} calls it.
 *
 * @param file - The file on its way.
 * @param oldFile - The old file, which the run holds.
 * @param taken - The places taken so far, to which this one is added once its new file is there.
 * @param disk - What links and renames files, and tells them apart.
 * @throws When the place, or the old file's second name, no longer holds the file the run found there; when the link or
 * the move fails; what {@link assertRunFileCame} throws.
 */
function replaceInOneStep(
  file: FileOnItsWay,
  oldFile: HeldFile,
  taken: TakenPlace[],
  disk: FileSystem,
): void {
  // A second name of the new file moves into the place: its first one stays in the run's folder, keeping its identity
  disk.link(file.waiting, file.mover)
  noteMade(file.runFolder, file.mover)
  // The place must still hold the very file its second name keeps: another writer may have saved over it since the
  // look. POSIX has no move over only a given file (Linux's RENAME_EXCHANGE could swap and look again; Node has no
  // such call), which leaves another writer the moment between the last look, at the place, and the move
  if (!oldFile.isAt(file.backup) || !oldFile.isAt(file.place)) {
    throw changedOldFile(file.place)
  }
  disk.rename(file.mover, file.place)
  // Taken once the new file is there: until then the place still has its old file
  taken.push({ file, hadOne: true, placed: file.identity })
  assertRunFileCame(file, file.identity, disk)
  // The second name has moved into the place: a move that brought something else leaves it the run's, to remove
  noteGone(file.runFolder, file.mover)
}

/**
 * Replaces the old file in a place with the new one, and keeps the old one in the run's folder beside it: as a second
 * name there, the new file then replacing it in one step ({@link replaceInOneStep}); or, on a disk that gives no file a
 * second name, moved there, the place having nothing until the new file comes. Either way only the very file the run
 * found there is replaced, never one another writer has saved there since.
 *
 * {@link takePlace} calls it for a place that has a file.
 *
 * @param file - The file on its way.
 * @param taken - The places taken so far, to which this one is added once it has lost its old file.
 * @param held - The new files the run holds.
 * @param disk - What looks at paths, tells files apart, holds, writes, links and renames them.
 * @throws When the place no longer holds the file the run found there, which stays; when a link, a move or a write
 * fails.
 */
function replaceOldFile(
  file: FileOnItsWay,
  taken: TakenPlace[],
  held: HeldFile[],
  disk: FileSystem,
): void {
  // Held from the look on: the run knows the file it found there again, also once it has a second name
  const oldFile = disk.hold(file.place)
  try {
    // The old file keeps a second name in the run's folder, and the new one replaces it in one step
    if (linkUnlessRefused(file.place, file.backup, disk)) {
      noteMade(file.runFolder, file.backup)
      replaceInOneStep(file, oldFile, taken, disk)
      return
    }
    // No second names here: the old file moves aside, and only the file the run found there
    if (!oldFile.isAt(file.place)) {
      throw changedOldFile(file.place)
    }
    moveFoundAside(file, oldFile.isAt, disk)
    fillEmptyPlace(file, true, taken, held, disk)
  } finally {
    oldFile.release()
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
 * @param held - The new files the run holds.
 * @param disk - What looks at paths, tells files apart, holds, writes, links and renames them.
 * @throws When a folder is in the place, when something has come into the place since the look, or a link, a move or a
 * write fails.
 */
function takePlace(
  file: FileOnItsWay,
  taken: TakenPlace[],
  held: HeldFile[],
  disk: FileSystem,
): void {
  const found = disk.whatIsAt(file.place)
  // A folder where a file goes is nothing the script recorded: it stays as it is
  if (found === 'folder') {
    throw new Error(`${file.place} is a folder: a recorded file goes there.`)
  }
  // The first recording of a variant: taken back, the new file goes again, and only that very file
  if (found === 'nothing') {
    fillEmptyPlace(file, false, taken, held, disk)
    return
  }
  // A link in the place is no file of the project (content files are never links, so this is an anomaly): it is moved
  // away as it is, and the place has nothing until the new file comes. A second name of a link is, on some systems,
  // one of the file it points to, which taking the place back would put there instead of the link.
  if (found === 'link') {
    const linkIdentity = disk.identityOf(file.place)
    moveFoundAside(file, (path) => disk.identityOf(path) === linkIdentity, disk)
    fillEmptyPlace(file, true, taken, held, disk)
    return
  }
  replaceOldFile(file, taken, held, disk)
}

/**
 * Says whether a path holds the run's new file of a place as the run wrote it: the very file the run put there (its
 * identity, which its second name or a held descriptor keeps), with the very bytes it wrote. A file the run put there
 * whose bytes another writer has changed since, in place, is that writer's.
 *
 * {@link holdsRunFile} calls it for a place, {@link isTakenOutRunFile} for what the run took out of one.
 *
 * @param path - The place, or where the run has taken what was in it.
 * @param takenPlace - The place and the run's new file in it.
 * @param disk - What reads files.
 * @returns Whether it is the run's file, as the run wrote it.
 * @throws What reading the path throws for another reason than nothing or a link being there (a file the run may not
 * read, say): such a file is never taken for nothing, nor for another writer's.
 */
function isRunFile(
  path: string,
  { file, placed }: TakenPlace,
  disk: FileSystem,
): boolean {
  const found = disk.fingerprintOf(path)
  return found !== null && found.identity === placed && found.hash === file.hash
}

/**
 * Says whether a place the run gives back holds the run's file as the run wrote it ({@link isRunFile}). A place the run
 * cannot read is never taken for an empty one, nor for another writer's: the run stops there, the place stays as it is,
 * and the error names it and why.
 *
 * {@link takePlaceBack} calls it first.
 *
 * @param takenPlace - The place and the run's new file in it.
 * @param disk - What reads files.
 * @returns Whether the place holds the run's file, as the run wrote it.
 * @throws When the place cannot be read, naming it and the error.
 */
function holdsRunFile(takenPlace: TakenPlace, disk: FileSystem): boolean {
  const { place } = takenPlace.file
  try {
    return isRunFile(place, takenPlace, disk)
  } catch (error) {
    // Whether the place holds the run's file cannot be told: it stays as it is, and the error says why
    throw new Error(
      `${place} cannot be read, so the run cannot tell whether it holds the file the run put there: it stays as it is (${String(error)}).`,
      { cause: error },
    )
  }
}

/**
 * Says whether what the run has taken out of a place it gives back is the run's file as the run wrote it
 * ({@link isRunFile}). What the run cannot read is never removed with the run's own names: it waits in the run's
 * folder, which keeps it, and the error names the place, where it waits, and why.
 *
 * {@link takeOut} calls it once it has moved what was in the place into the run's folder.
 *
 * @param takenPlace - The place and the run's new file in it.
 * @param disk - What reads files.
 * @returns Whether what the run took out is the run's file, as the run wrote it.
 * @throws When what the run took out cannot be read, which stays in the run's folder, naming it and the error.
 */
function isTakenOutRunFile(takenPlace: TakenPlace, disk: FileSystem): boolean {
  const { file } = takenPlace
  try {
    return isRunFile(file.aside, takenPlace, disk)
  } catch (error) {
    // Nothing the run cannot read goes: it waits in the run's folder, and the error says where and why
    noteKept(file.runFolder, file.aside)
    throw new Error(
      `${file.place} has nothing now: what the run took out of it cannot be read, and waits in ${file.aside} (${String(error)}).`,
      { cause: error },
    )
  }
}

/**
 * Says that a place holds what another writer has put there or made of the run's file, which stays as it is, with
 * where the place's old file waits, if it had one.
 *
 * {@link takePlaceBack} and {@link takeOut} call it.
 *
 * @param takenPlace - The place.
 * @returns The error.
 */
function notTheRunFile({ file, hadOne }: TakenPlace): Error {
  return new Error(
    hadOne
      ? `${file.place} holds what another writer has put there since the run's own file: it stays as it is, and the old one waits in ${file.backup}.`
      : `${file.place} is no longer the file the run put there: it stays as it is.`,
  )
}

/**
 * Takes the run's own file out of a place it gives back: moves what is in the place into the run's folder (the file's
 * `aside`), the place then having nothing, and looks at it again there, since a move takes what is in the place at that
 * moment. The run's file, as it wrote it, waits there until the place has what it had; anything else (what another
 * writer has saved there, or written into the run's file, since the last look) goes back where it was, and the run says
 * so.
 *
 * {@link takePlaceBack} calls it for a place that holds the run's file as it wrote it.
 *
 * @param takenPlace - The place and the run's new file in it.
 * @param disk - What looks at paths, reads, writes, links and renames files.
 * @throws When the move fails; when what it took out is not the run's file as it wrote it, which goes back, or, where
 * something has come into the place since, waits in the run's folder, naming it; when what it took out cannot be read,
 * which waits in the run's folder too ({@link isTakenOutRunFile}).
 */
function takeOut(takenPlace: TakenPlace, disk: FileSystem): void {
  const { file } = takenPlace
  moveAside(file.place, file.aside, file.runFolder, disk)
  // The run's file, as it wrote it: it waits in the run's folder
  if (isTakenOutRunFile(takenPlace, disk)) {
    return
  }
  // What another writer has put there or written into it since the look goes back, never over what has come in since
  if (!putBack(file.aside, file.place, file.runFolder, disk)) {
    noteKept(file.runFolder, file.aside)
    throw new Error(
      `${file.place} has had something put in it while the run took its own file out: that stays, and what the place held waits in ${file.aside}.`,
    )
  }
  throw notTheRunFile(takenPlace)
}

/**
 * Gives one place back what it had, but only where the place holds the very file the run put there with the very bytes
 * it wrote (or nothing): that file is taken out of the place and looked at again ({@link takeOut}), then the place gets
 * its old file back, never over what has come into it since, or keeps nothing where it had nothing, and only then does
 * the run's file go. What another writer has put there, or written into the run's file, since stays, and so does the
 * old file, in the run's folder.
 *
 * {@link takeAllBack} calls it for each place taken, from inside the folder of the place.
 *
 * @param takenPlace - The place, its file, and whether its old file waits in the run's folder.
 * @param disk - What looks at paths, reads, writes, links, renames and removes files.
 * @throws When the place holds what another writer has put there or made of the run's file since (a file, a folder or a
 * link), which stays as it is, naming it and where the old file waits; when the place, or what the run took out of it,
 * cannot be read, naming it; when the old file cannot go back.
 */
function takePlaceBack(takenPlace: TakenPlace, disk: FileSystem): void {
  const { file, hadOne } = takenPlace
  const isRunFileThere = holdsRunFile(takenPlace, disk)
  // The run's own file, as it wrote it: taken out of the place first, and looked at again
  if (isRunFileThere) {
    takeOut(takenPlace, disk)
  } else if (disk.whatIsAt(file.place) !== 'nothing') {
    // Anything else in the place is another writer's: it stays, and so does the old file
    throw notTheRunFile(takenPlace)
  }
  // The place has nothing now: it gets back what it had, never over what has come into it since
  if (hadOne && !putBack(file.backup, file.place, file.runFolder, disk)) {
    throw notTheRunFile(takenPlace)
  }
  // The run's file goes once the place has what it had: a write through a descriptor another writer still holds on it,
  // in the moment since the last look, goes with it, since POSIX has no removal of only unchanged bytes
  if (isRunFileThere) {
    disk.removeFile(file.aside)
    noteGone(file.runFolder, file.aside)
  }
}

/**
 * Takes back what {@link takePlaces} did, last first and each place on its own, so that a place that cannot be given
 * back what it had keeps no other one from it.
 *
 * @param taken - The places taken, in the order they were.
 * @param disk - What looks at paths, reads, writes, links, renames and removes files, and works from inside a folder.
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
    const { runFolder } = takenPlace.file
    try {
      disk.within(
        runFolder.folder,
        () => {
          takePlaceBack(takenPlace, disk)
        },
        runFolder,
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
        noteKept(runFolder, takenPlace.file.backup)
        foldersKept.add(runFolder.path)
      }
    }
  }
  return { failures, foldersKept }
}

/**
 * Puts each recorded file in its place, one right after the other. When one cannot take its place, every place taken so
 * far is given back what it had (its old file, or nothing where it had none), but one that holds what another writer
 * has put there, or made of the run's file, since, which stays, its old file staying in the run's folder.
 *
 * {@link putInPlace} calls it once every file is written.
 *
 * @param files - The files, each written in the run's folder beside its place.
 * @param runFolders - The run's folders, which go once the places are given back, but for what they keep.
 * @param held - The new files the run holds, to which it adds those it writes into their places.
 * @param disk - What looks at paths, tells files apart, reads, holds, writes, links, renames and removes them, and
 * works from inside a folder.
 * @throws What a link, a move or a write throws, once every place is given back what it had and every run's folder has
 * gone; else an error that names what kept the files from their places, each place that could not be given back what it
 * had and why, the run's folders that keep an old file still away, and each run's folder that could not go and why.
 */
function takePlaces(
  files: readonly FileOnItsWay[],
  runFolders: readonly RunFolder[],
  held: HeldFile[],
  disk: FileSystem,
): void {
  const taken: TakenPlace[] = []
  try {
    // One right after the other, in the order the files come, each from inside the folder of its place
    for (const file of files) {
      disk.within(
        file.runFolder.folder,
        () => {
          takePlace(file, taken, held, disk)
        },
        file.runFolder,
      )
    }
  } catch (error) {
    const { failures, foldersKept } = takeAllBack(taken, disk)
    const leftBehind = removeRunFolders(runFolders, disk)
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
 * Writes one recorded file as a new file in the run's folder beside its place, and notes its identity and the hash of
 * what it holds.
 *
 * {@link putInPlace} calls it for each file in turn, from inside the folder of its place, with the run's folder there.
 *
 * @param file - The file and its place.
 * @param index - Its number among the recorded files: two files of one name never meet in a run's folder.
 * @param runFolder - The run's folder beside the place.
 * @param disk - What writes files.
 * @returns The file on its way, waiting in the run's folder.
 * @throws When the file cannot be written.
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
  const identity = disk.write(waiting, content, { flag: 'wx' })
  noteMade(runFolder, waiting)
  // The run's other names for this file in its folder: each made only when it is needed
  const nameFor = (role: string): string =>
    join(runFolder.path, `${role}-${String(index)}-${basename(place)}`)
  return {
    place,
    content,
    runFolder,
    waiting,
    identity,
    hash: hashOf(content),
    mover: nameFor('move'),
    backup: nameFor('old'),
    aside: nameFor('out'),
  }
}

/**
 * Puts the recorded files in their places. Each is written first as a new file in a folder the run makes for itself
 * inside the folder of the file's place, on the same disk as the place (also where that folder is a volume of its own),
 * and only when the last one is there do they take their places, one right after the other: each old file keeps its
 * place, with a second name in the run's folder, until a second name of its new one replaces it in one step, so that a
 * run cut off at any moment leaves every place its old file or its new one; a place that had nothing gets the new file
 * as a second name, which fails where anything has come into it since. On a disk that gives no file a second name
 * (exFAT, say) the old file moves into the run's folder instead (and goes back where it was, the run stopping, when the
 * move took another writer's file), and the new file is written into its emptied place as a new file, only where
 * nothing is; the place has nothing until it comes.
 *
 * A disk that is full leaves the old files as they were, and so does a file that cannot take its place: every place
 * taken by then is given back what it had, but only where it still holds the very file the run put there with the very
 * bytes the run wrote (or nothing). That file is taken out of the place into the run's folder and looked at again
 * before it goes, and the old file comes back as a second name (by a move, where it is a link or the disk gives none),
 * never over what has come into the place since. What another writer has put there, or written into the run's file in
 * place, since stays, and so does the old file, in the run's folder, both named in the error; a place whose old file
 * cannot go back for another reason keeps nothing, its old file waiting in the run's folder, named too. A place the run
 * cannot read stays as it is, never taken for an empty one, and what the run took out of a place and cannot read waits
 * in the run's folder, never removed; the error names either. While a place is given back it has nothing for a moment.
 *
 * The run knows each new file by its identity and its bytes. Its name in the run's folder keeps its identity, as a
 * second name, so that no other file is given it meanwhile; on a disk that gives no second names, a descriptor the run
 * holds until it is over does, and the run stops, giving every place back, before it would hold more than
 * {@link MAX_HELD_FILES}. Its own folders hold only what it puts there: each is looked at from inside as the run makes
 * it (in the folder of places, and empty), and when the run is over it removes the names it made there, one by one,
 * and the folder once nothing more is in it. Anything else in it is not the run's: it stays, with the folder, and the
 * error names it.
 *
 * Before anything is made or written, every path must stay inside the project (from its folder, with no `..` part, to a
 * place below it), and every folder on the way to each place must be a real folder of the project, never a link, which
 * could lead out of it. Then the run works only from inside the very folders it looked at: for each step there it walks
 * down to the folder again through real folders only, makes sure it is the one it looked at, and finds every path from
 * the folder itself, so that a folder that has become a link since, or another folder put in its place, stops the run
 * before it does anything there. Its own folders likewise: each is known by the identity it had when the run made it, a
 * file of it is written, held, looked at and removed from inside it by its bare name, and a move or a second name
 * between it and its place goes through its name only while it is still that folder, which the run looks at right
 * before; one swapped for a link, or another folder, gets nothing, nor is anything of it removed. A link in a file's
 * place is replaced, never written through, and nothing the run did not make is written or removed, but the old files
 * it replaces.
 *
 * POSIX, as Node gives it, leaves four moments to another writer, each as short as the run can make it: between the
 * last look at a place and the move of the new file over the old one (no move over only a given file); between the look
 * at an emptied place and the move that gives a link, or a file on a disk without second names, back to it (no move
 * into only nothing); between the last look at the run's file taken out of a place and its removal (a write into it
 * through a descriptor held since); and between the look at the run's own folder by its name and a move or second name
 * through that name (no linkat or renameat).
 *
 * The recording script calls it with what {@link recordJobs} gave.
 *
 * @param files - The files.
 * @param projectRoot - The project's folder; every place must be below it, and every folder on the way a real one.
 * @param disk - What looks at paths, tells files apart, reads, makes folders, writes, links, renames and removes files,
 * works from inside a folder and holds files.
 * @throws When a path does not stay inside the project, or a folder on the way to a place is a link, a file or not
 * there, naming it; nothing is made or written then. When a folder of places, one on the way to it or a folder of the
 * run has changed since, naming it; nothing more is done in it then. What writing a file or moving it throws; every
 * place has what it had then. When a place cannot be given back what it had either, an error that names what kept the
 * files from their places, each place that could not be given back and why, and where each old file still away waits.
 * A folder of the run that cannot be removed, or holds what the run did not put there, is named inside that error (or
 * inside the error of a file that could not be written, or in an error saying that the files are in their places),
 * never instead of it.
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
  // The new files the run holds, on a disk that gives no file a second name
  const held: HeldFile[] = []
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
    takePlaces(onTheirWay, [...runFolders.values()], held, disk)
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
    // The run lets go of the files it holds only once it is over
    for (const heldFile of held) {
      heldFile.release()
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
