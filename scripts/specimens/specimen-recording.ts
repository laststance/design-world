import {
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import type { Stats } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'

import {
  accessibilityTreeFile,
  shownVariants,
  specimenAddress,
  stillFile,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import {
  narrowStillContextOf,
  narrowWindowOf,
  ownStillContextOf,
  specimenWindowOf,
} from '../../lib/specimen-window.ts'
import type { SpecimenWindow, StillContext } from '../../lib/specimen-window.ts'

/** One recording of a specimen: where it runs, the window it runs in, and the files the recording writes. */
export interface RecordingJob {
  readonly variantId: string
  /** The specimen page's address in its still state, from the build's root. */
  readonly address: string
  /** The window the still is taken at. */
  readonly window: SpecimenWindow
  /**
   * What the browser is while the still is taken: a laptop's window with a mouse for a variant's own still, a phone with
   * a touch screen for the still of a phone's stage ({@link narrowStillContextOf}).
   */
  readonly context: StillContext
  /** Where the still goes, from the project root. */
  readonly stillPath: string
  /** Where the accessibility tree goes, from the project root; `null` for a narrow still, which has none of its own. */
  readonly treePath: string | null
}

/**
 * Lists what the recording script records: every variant, at its window size and, for a wide
 * one, at a phone's stage, in its still state (forced through `?state=`, so that the still never depends on a
 * default).
 *
 * The recording script (`record-specimens.ts`) calls it with the catalog.
 *
 * @param catalog - The catalog.
 * @returns One job per still of the shown variants.
 *
 * @example
 * ```ts
 * recordingJobs(catalog)[0]
 * // => { variantId: 'drawer--overlay', address: '/specimens/drawer--overlay?state=open', window: { widthPx: 1024, heightPx: 576 }, context: { viewport: { width: 1024, height: 576 } }, stillPath: 'variants/drawer/drawer--overlay.png', treePath: 'variants/drawer/drawer--overlay.aria.yml' }
 * ```
 */
export function recordingJobs(catalog: Catalog): RecordingJob[] {
  return shownVariants(catalog).flatMap(({ variant }) => {
    const job = {
      variantId: variant.id,
      address: `${specimenAddress(variant.id)}?${new URLSearchParams({ state: variant.stillState, framed: '1' }).toString()}`,
      window: specimenWindowOf(variant.platform),
      context: ownStillContextOf(variant.platform),
      stillPath: stillFile(variant),
      treePath: accessibilityTreeFile(variant),
    }
    // Every variant has its own window's still and the still of a phone's stage, which a phone takes with its touch screen
    return [
      job,
      {
        ...job,
        window: narrowWindowOf(variant.platform),
        context: narrowStillContextOf(variant.platform),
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
 * Makes sure nothing answers yet at the address the recording script is about to serve the build on. The
 * preview server refuses a port that is held (`strictPort`, which `blume.config.ts` sets), so a server left over from an
 * earlier run, or one of another checkout, would stop the script's own server from starting, and would answer in its
 * place: this says so before the script starts its server, with the address.
 *
 * The recording script calls it before it starts its server.
 *
 * Whatever takes the connection holds the port, also when it never answers.
 *
 * @param origin - The address the script serves the build on.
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
    // Only a server that hands out the text this script put in its build is the script's own
    if (answer === input.text) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, input.pauseMs))
  }
  throw new Error(
    `This checkout's build did not answer at ${new URL(input.address).origin} in time: its server is slow, or another server has taken the port.`,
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
const LOOKS_FILE = 'tests/site/still-looks.json'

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
 * files.at(-1)?.path // => 'tests/site/still-looks.json'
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
 * What is at a path, a link not followed: a link is neither the file nor the folder it may point to, and a pipe, a
 * socket or a device is something else again.
 */
type FoundAtPath = 'nothing' | 'folder' | 'file' | 'link' | 'other'

/**
 * What a run of the recording script does on the disk, and all it does: looks at paths, makes its own folders, writes
 * new files, moves them over their places and removes its folders once they are empty. It has no means to remove a
 * file, nor a folder that holds anything. Node's own functions ({@link NODE_DISK}), or a test's.
 */
interface FileSystem {
  /** Says what is at a path, a link not followed. */
  readonly whatIsAt: (path: string) => FoundAtPath
  /**
   * Makes a folder whose name is the prefix and a random part that no other folder there has, only where nothing is,
   * and gives its path.
   */
  readonly makeFolder: (prefix: string) => string
  /** Writes a new file only where nothing is yet (`wx`, so that nothing there is ever written through or replaced). */
  readonly write: (
    path: string,
    content: Uint8Array | string,
    options: { readonly flag: 'wx' },
  ) => void
  /** Moves a file, replacing in one step what is where it goes. */
  readonly rename: (from: string, to: string) => void
  /** Removes a folder only while it is empty, and throws otherwise: one that holds anything stays as it is. */
  readonly removeFolder: (path: string) => void
}

/** How {@link assertRealFoldersOnTheWay} names what stands where a project folder belongs. */
const NOT_A_FOLDER: Readonly<Record<Exclude<FoundAtPath, 'folder'>, string>> = {
  link: 'is a link, not a folder of the project',
  file: 'is a file, not a folder',
  other: 'is a pipe, a socket or a device, not a folder',
  nothing: 'is not there',
}

/** How {@link placesWithFiles} names what stands in a file's place, where the run writes nothing. */
const NOT_A_FILE: Readonly<
  Record<Exclude<FoundAtPath, 'nothing' | 'file'>, string>
> = {
  folder: 'is a folder: a recorded file goes there.',
  link: 'is a link, not a file of the project: the run replaces no link. Remove it, then record again.',
  other:
    'is no regular file but a pipe, a socket or a device: the run replaces only a file. Remove it, then record again.',
}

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
  // A folder is a folder on the way, and never a file's place
  if (found.isDirectory()) {
    return 'folder'
  }
  return found.isFile() ? 'file' : 'other'
}

/**
 * Node's own functions for {@link putInPlace}, which the recording script passes. Each finds a path as it is given.
 *
 * @example
 * ```ts
 * putInPlace(files, process.cwd(), NODE_DISK)
 * ```
 */
export const NODE_DISK: FileSystem = {
  whatIsAt: (path) => whatIsThere(lstatSync(path, { throwIfNoEntry: false })),
  // mkdtemp adds six random characters, and makes the folder only where nothing is
  makeFolder: (prefix) => mkdtempSync(prefix),
  write: (path, content, options) => {
    writeFileSync(path, content, options)
  },
  rename: (from, to) => {
    renameSync(from, to)
  },
  // rmdir removes nothing but an empty folder, and never goes through a link
  removeFolder: (path) => {
    rmdirSync(path)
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
 * on the way is looked at on its own, from the top down. What it finds holds for the moment it looks: the run does not
 * look again between its steps.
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
 * Looks at each place before anything is written: it must hold nothing (a variant's first recording) or a regular
 * file, which the run replaces. A folder, a link (content files are never links, and a link could lead out of the
 * project), or a pipe, a socket or a device in a place is nothing the run recorded, and stays as it is.
 *
 * {@link putInPlace} calls it once every folder on the way has proven real, before it makes or writes anything.
 *
 * @param places - The places.
 * @param disk - What looks at paths.
 * @returns The places that hold a file: their old files are those git may give back after a failed run.
 * @throws When a place holds a folder, a link or anything else that is no regular file, naming it; nothing is written
 * then.
 */
function placesWithFiles(
  places: readonly string[],
  disk: FileSystem,
): ReadonlySet<string> {
  const withFiles = new Set<string>()
  // Every place, before anything is made
  for (const place of places) {
    const found = disk.whatIsAt(place)
    // Nothing, or a file of the project: anything else stays as it is, and nothing is written
    if (found !== 'nothing' && found !== 'file') {
      throw new Error(`${place} ${NOT_A_FILE[found]}`)
    }
    // A file the run replaces, which a failed run names to give back
    if (found === 'file') {
      withFiles.add(place)
    }
  }
  return withFiles
}

/**
 * Gives what a map has under a key, and makes it for the first call with that key: the run makes its own folder in
 * each folder of places once.
 *
 * {@link stageFiles} calls it for the folder of each file's place.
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

/** A recorded file written into the run's folder beside its place, which it moves over in one step. */
interface StagedFile {
  /** Its place. */
  readonly place: string
  /** Where the run wrote it, in its folder beside the place. */
  readonly staged: string
}

/** A folder of the run that could not be removed, with what its removal threw: it stays, with what it holds. */
interface FolderThatStays {
  readonly folder: string
  readonly error: unknown
}

/**
 * Tidy, the run's last step: removes each of its folders while it is empty (`rmdir`), each on its own, so that one
 * that holds anything (what was not placed, or what another writer put there) stays with it, and keeps no other from
 * going. The run never removes a file, nor a folder that holds anything.
 *
 * {@link putInPlace} calls it once every file is in its place, {@link stageFiles} and {@link placeFiles} once their
 * step has failed.
 *
 * @param runFolders - The run's folders.
 * @param disk - What removes empty folders.
 * @returns Each folder that stays, with what its removal threw; empty when every one has gone.
 */
function tidyRunFolders(
  runFolders: Iterable<string>,
  disk: FileSystem,
): FolderThatStays[] {
  const stay: FolderThatStays[] = []
  // One by one: a folder that stays keeps no other from going
  for (const folder of runFolders) {
    try {
      disk.removeFolder(folder)
    } catch (error) {
      // A folder that is not empty, or cannot be removed for another reason, stays with what it holds
      stay.push({ folder, error })
    }
  }
  return stay
}

/**
 * Names the run's folders that stay, and why, for the end of an error, then what they hold where the step that failed
 * knows it.
 *
 * {@link stageFiles}, {@link placeFiles} and {@link putInPlace} call it with what {@link tidyRunFolders} gave.
 *
 * @param stay - The folders that stay.
 * @param whatTheyHold - A sentence that says what they hold, put after their names; none unless the caller gives one.
 * @returns A sentence that names each, then what they hold, or nothing when every one has gone.
 */
function foldersThatStay(
  stay: readonly FolderThatStays[],
  whatTheyHold = '',
): string {
  // Every folder of the run has gone: nothing to name, and nothing held
  if (stay.length === 0) {
    return ''
  }
  return ` These folders of the run stay: ${stay.map(({ folder, error }) => `${folder} (${String(error)})`).join('; ')}.${whatTheyHold}`
}

/**
 * Stage, the run's second step: writes each recorded file as a new file, only where nothing is yet (`wx`), into a
 * folder the run makes for itself inside the folder of the file's place (`.recording-` and a random part, made only
 * where nothing is), on the same disk as the place, so that the move into the place is one step. No place is touched.
 *
 * {@link putInPlace} calls it once the paths and the places have passed its looks.
 *
 * @param files - The files.
 * @param projectRoot - The project's folder.
 * @param runFolders - The run's folders, by the folder of places each is in; each one it makes is added.
 * @param disk - What makes folders, writes files and removes empty folders.
 * @returns Each file, written in the run's folder beside its place.
 * @throws When a folder or a file cannot be made, once the empty folders of the run have gone: saying that no place was
 * touched, and naming the folders that stay, which hold nothing but the files the run wrote so far and may be deleted
 * (the run itself removes no file).
 */
function stageFiles(
  files: readonly RecordedFile[],
  projectRoot: string,
  runFolders: Map<string, string>,
  disk: FileSystem,
): StagedFile[] {
  const staged: StagedFile[] = []
  try {
    // One after the other, each into the run's folder beside its place
    for (const { path, content } of files) {
      const place = join(projectRoot, path)
      const runFolder = onceFor(runFolders, dirname(place), () =>
        disk.makeFolder(join(dirname(place), RUN_FOLDER_PREFIX)),
      )
      const stagedPath = join(runFolder, basename(place))
      disk.write(stagedPath, content, { flag: 'wx' })
      staged.push({ place, staged: stagedPath })
    }
  } catch (error) {
    // Nothing has moved yet: what was written stays in the run's folders, which the error names for the author to
    // delete, since the run itself removes no file
    throw new Error(
      `The recorded files could not be written (${String(error)}): no place was touched.${foldersThatStay(tidyRunFolders(runFolders.values(), disk), ' They hold nothing but the files written so far, and may be deleted.')}`,
      { cause: error },
    )
  }
  return staged
}

/**
 * Says what a failed move left: no place touched where the first move failed; else a mixed set, place by place, with
 * how to get a whole one back, in words rather than in one git command. The run does not know which places git tracks,
 * and git refuses a whole command over one path it does not track. So, where a place whose old file the run replaced
 * already holds its new one (a first recording had nothing there for git to give back), the words say that
 * `git restore -- <path>` gives a place listed as already new back the file git has for it, one such place at a time
 * and no other path (git takes back whatever was changed at any path it is given, an edit of the author's too); and
 * they always say that a new run records a whole new set.
 *
 * {@link placeFiles} calls it.
 *
 * @param staged - The staged files, in the order they take their places.
 * @param placed - How many of them have taken their places.
 * @param withFiles - The places that held a file before the run.
 * @param error - What the failed move threw.
 * @returns The beginning of the error.
 */
function whatPlacingLeft(
  staged: readonly StagedFile[],
  placed: number,
  withFiles: ReadonlySet<string>,
  error: unknown,
): string {
  // Not one place has changed: every place still holds what it had
  if (placed === 0) {
    return `The recorded files could not take their places (${String(error)}): no place was touched.`
  }
  const isNew = staged.slice(0, placed)
  const isAsItWas = staged.slice(placed)
  // Only a place whose old file the run replaced has one that git may give back, and only where git tracks it, which
  // the run does not know: so the words name no path, and git is asked for one place listed as already new at a time,
  // never for another path, whose changes it would take back
  const gitRestore = isNew.some(({ place }) => withFiles.has(place))
    ? " Where git tracks a place listed above as already new, `git restore -- <path>`, in the project's folder, gives it back the file git has for it, committed or staged: one such place at a time and no other path, since git refuses the whole command over one path it does not track and takes back whatever was changed at any other path it is given."
    : ''
  return `The recorded files could not all take their places (${String(error)}), so the set is mixed. Already new: ${isNew.map(({ place }) => place).join(', ')}. Still as they were: ${isAsItWas.map(({ place }) => place).join(', ')}.${gitRestore} \`pnpm specimens:record\` records a whole new set.`
}

/**
 * Place, the run's third step: moves each staged file over its place in one step (`rename`), one place after the
 * other: each place holds its old file or its new one, never nothing, but the places do not change all at once.
 *
 * {@link putInPlace} calls it once every file is staged.
 *
 * @param staged - The staged files.
 * @param withFiles - The places that held a file before the run.
 * @param runFolders - The run's folders, which a failed move leaves with what it did not place.
 * @param disk - What moves files and removes empty folders.
 * @throws When a file cannot take its place, once the empty folders of the run have gone: naming the places that
 * already hold their new files and those that still hold what they had, how to get a whole set back, and the folders
 * that stay.
 */
function placeFiles(
  staged: readonly StagedFile[],
  withFiles: ReadonlySet<string>,
  runFolders: ReadonlyMap<string, string>,
  disk: FileSystem,
): void {
  let placed = 0
  try {
    // One after the other, in the order the files come
    for (const file of staged) {
      disk.rename(file.staged, file.place)
      placed += 1
    }
  } catch (error) {
    // The places moved so far keep their new files: the error names the set, and the folders with what was not placed
    throw new Error(
      `${whatPlacingLeft(staged, placed, withFiles, error)}${foldersThatStay(tidyRunFolders(runFolders.values(), disk))}`,
      { cause: error },
    )
  }
}

/**
 * Puts the recorded files in their places. Each one is made from the code (a still, its phone's still, its
 * accessibility tree, the fingerprints of the looks), so every file the run writes can be made again from the code,
 * and the run has no way back of its own: git gives back what was committed or staged, and a recording git never had
 * is made again only by recording, from the code as it is then. It takes four steps.
 *
 * 1. It looks at the paths: each must stay inside the project (from its folder, with no `..` part, to a place below
 * it), each folder on the way must be a real folder of the project, never a link, which could lead out of it, and each
 * place must hold nothing (a first recording) or a regular file. Anything else stops the run before it writes
 * anything.
 * 2. It stages: in each folder a file goes to it makes one folder of its own (`.recording-` and a random part, made
 * only where nothing is), and writes each new file into it, only where nothing is yet. A failure stops the run with
 * every place untouched, naming its folders that stay, which hold nothing but the files written so far and may be
 * deleted.
 * 3. It places: each staged file moves over its place in one step, so that a place holds its old file or its new one,
 * never nothing; but the places change one after the other, not all at once. A failure stops the run with a mixed set,
 * which the error names place by place, with how to get a whole set back.
 * 4. It tidies: it removes each of its folders that is empty; one that is not stays, with what it holds, and is named.
 * It never removes a file, nor a folder that holds anything.
 *
 * It assumes that no other writer changes the project's folders while it runs, its own among them: it looks at the
 * paths and the folders on the way once, before it writes, so a folder on the way that is swapped for a link after that
 * look is not seen, and it looks for no other writer in its folders, nor at a place between its steps. After a failed
 * run the tests fail on a mixed set only where an old file differs from the specimen as it runs now in what they
 * compare (`tests/site/stills.spec.ts` a look its fingerprint reads and a still's picture beyond its tolerance, the
 * lens test a tree), and any other difference is not seen: such a set is made whole (git, or a new run), not judged by
 * a green suite.
 *
 * The recording script calls it with what {@link recordJobs} gave.
 *
 * @param files - The files.
 * @param projectRoot - The project's folder; every place must be below it, and every folder on the way a real one.
 * @param disk - What looks at paths, makes the run's folders, writes new files, moves them and removes empty folders.
 * @throws When a path does not stay inside the project, a folder on the way to a place is not a real folder, or a place
 * holds a folder, a link or anything else that is no regular file, naming it; nothing is written then. When a file
 * cannot be written, saying that no place was touched, and that the run's folders that stay hold nothing but the files
 * written so far and may be deleted. When a file cannot take its place, naming the places that hold their new files and
 * those that still hold what they had, and how to get a whole set back. These two name the run's folders that stay,
 * and so does the error thrown once every file is in its place, when a folder of the run could not be removed.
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
  const withFiles = placesWithFiles(
    paths.map((path) => join(projectRoot, path)),
    disk,
  )
  const runFolders = new Map<string, string>()
  const staged = stageFiles(files, projectRoot, runFolders, disk)
  placeFiles(staged, withFiles, runFolders, disk)
  const stay = tidyRunFolders(runFolders.values(), disk)
  // A folder of the run that holds anything stays with it, and the run names it
  if (stay.length > 0) {
    throw new Error(
      `The recorded files are in their places.${foldersThatStay(stay)}`,
    )
  }
}

/**
 * The signals that end a script from outside: an interrupt from the keyboard, a request to stop, and the loss of its
 * terminal (a window closed while the script runs).
 */
const STOP_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const

/**
 * Stops the script's preview server when the script itself is interrupted, told to stop or left without its terminal. The server runs in a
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
  // Each of the signals stops the server, then ends the script as failed
  for (const signal of STOP_SIGNALS) {
    input.runner.once(signal, () => {
      input.stop()
      input.exit(1)
    })
  }
}

/**
 * Tells whether a process id is currently alive on this host (`process.kill(pid, 0)`).
 *
 * @param pid - The process id to probe.
 * @returns `true` if the process exists (including when permission is denied), `false` if `ESRCH`.
 */
function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // EPERM means the process exists under another user; only ESRCH means no such process
    return !(
      error instanceof Error &&
      'code' in error &&
      error.code === 'ESRCH'
    )
  }
}

/**
 * Claims an exclusive lock file (`wx`) for a specimen recording run so two concurrent runs cannot both pass the
 * free-port probe and share one preview server. If an existing lock belongs to a dead PID (after a hard crash), it is
 * cleared once and re-acquired atomically.
 *
 * `scripts/specimens/own-build-server.ts` calls it before probing the port and releases the lock in its `leave` handler.
 *
 * @param lockPath - Where to write the lock file.
 * @param options - Optional overrides for the owner PID and PID-liveness check (used by unit tests).
 * @returns A function that releases the lock file.
 * @throws When another live recording already holds the lock.
 *
 * @example
 * ```ts
 * const release = acquireRecordingLock('/project/dist/.recording-server.lock')
 * try { /* record *\/ } finally { release() }
 * ```
 */
export function acquireRecordingLock(
  lockPath: string,
  options: {
    readonly pid?: number
    readonly isAlive?: (pid: number) => boolean
  } = {},
): () => void {
  const { pid = process.pid, isAlive = isPidAlive } = options
  const claim = (): void => {
    writeFileSync(lockPath, `${String(pid)}\n`, { flag: 'wx' })
  }
  try {
    claim()
  } catch (error) {
    const isExists =
      error instanceof Error && 'code' in error && error.code === 'EEXIST'
    // Re-throw any error other than an already-present lock file
    if (!isExists) {
      throw error
    }
    const existingPid = Number.parseInt(
      readFileSync(lockPath, 'utf8').trim(),
      10,
    )
    // A lock held by a live process (or an unreadable lock) blocks this recording
    if (
      !Number.isInteger(existingPid) ||
      existingPid <= 0 ||
      isAlive(existingPid)
    ) {
      throw new Error(
        `Another specimen recording (PID ${Number.isInteger(existingPid) ? existingPid : 'unknown'}) already holds ${lockPath}. Wait for it to finish before recording again.`,
      )
    }
    // Stale lock from a terminated process: remove it and race once for atomic creation
    rmSync(lockPath, { force: true })
    claim()
  }
  return (): void => {
    rmSync(lockPath, { force: true })
  }
}

/**
 * Runs a cleanup step and always runs the server-stop step afterwards, even when cleanup (such as removing the proof
 * file) throws, so the detached preview server is never leaked.
 *
 * `scripts/specimens/own-build-server.ts` calls it inside `leave`.
 *
 * @param cleanUp - Removes temporary artifacts such as the proof file.
 * @param stop - Stops the preview server and releases its lock.
 *
 * @example
 * ```ts
 * stopAndCleanUp(() => rmSync(proofPath, { force: true }), () => server.stop())
 * ```
 */
export function stopAndCleanUp(cleanUp: () => void, stop: () => void): void {
  try {
    cleanUp()
  } finally {
    stop()
  }
}
