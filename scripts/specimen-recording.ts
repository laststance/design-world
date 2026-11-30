import {
  linkSync,
  lstatSync,
  mkdtempSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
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
 * What looks at paths, tells files apart, makes folders, writes, links, renames and removes files: Node's own
 * functions ({@link NODE_DISK}), or a test's.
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
  /** Removes a folder with everything in it: only a folder the run made for itself. */
  readonly removeFolder: (path: string) => void
}

/**
 * Node's own functions for {@link putInPlace}, which the recording script passes.
 *
 * @example
 * ```ts
 * putInPlace(files, process.cwd(), NODE_DISK)
 * ```
 */
export const NODE_DISK: FileSystem = {
  makeFolder: (prefix) => mkdtempSync(prefix),
  write: (path, content, options) => {
    writeFileSync(path, content, options)
  },
  link: (existing, secondName) => {
    linkSync(existing, secondName)
  },
  rename: (from, to) => {
    renameSync(from, to)
  },
  whatIsAt: (path) => {
    const found = lstatSync(path, { throwIfNoEntry: false })
    // Nothing is there yet: the first recording of a variant
    if (found === undefined) {
      return 'nothing'
    }
    // A link is told apart from what it points to, which may be outside the project
    if (found.isSymbolicLink()) {
      return 'link'
    }
    return found.isDirectory() ? 'folder' : 'file'
  },
  identityOf: (path) => {
    // In full: a number cannot hold every inode a disk gives
    const { dev, ino } = lstatSync(path, { bigint: true })
    return `${String(dev)}:${String(ino)}`
  },
  // unlink fails on a folder: it never removes one, let alone what is in it
  removeFile: (path) => {
    unlinkSync(path)
  },
  removeFolder: (path) => {
    rmSync(path, { recursive: true, force: true })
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

/** How {@link assertRealFoldersOnTheWay} names what stands where a folder of the project belongs. */
const NOT_A_FOLDER: Readonly<Record<Exclude<FoundAtPath, 'folder'>, string>> = {
  link: 'is a link, not a folder of the project',
  file: 'is a file, not a folder',
  nothing: 'is not there',
}

/**
 * Makes sure that every folder on the way from the project's folder to each place is a real folder, and no link: a
 * link there (to a folder shared with other checkouts, say) would take the new file, and the old one it replaces, to a
 * folder outside the project. lstat looks only at the last part of a path, through any link above it, so each folder
 * on the way is looked at on its own, from the top down.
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
 * Gives the run's folder inside the folder of a place, and makes it for the first file that goes to that folder: the
 * new file waits there, and the old one is kept there, on the same disk as the place.
 *
 * {@link putInPlace} calls it for each file before writing it.
 *
 * @param place - Where the file goes.
 * @param runFolders - The run's folders made so far, by the folder each is in; one it makes is added.
 * @param disk - What makes folders.
 * @returns The run's folder beside the place.
 */
function runFolderBeside(
  place: string,
  runFolders: Map<string, string>,
  disk: FileSystem,
): string {
  const folder = dirname(place)
  const made = runFolders.get(folder)
  // An earlier file of the same folder has made it
  if (made !== undefined) {
    return made
  }
  const runFolder = disk.makeFolder(join(folder, RUN_FOLDER_PREFIX))
  runFolders.set(folder, runFolder)
  return runFolder
}

/**
 * Removes the run's folders with everything in them, but those that keep an old file that could not go back.
 *
 * {@link putInPlace} calls it once every new file is in its place, or once a file could not be written;
 * {@link takePlaces} once it has given back every place it could.
 *
 * @param runFolders - The run's folders.
 * @param disk - What removes folders.
 * @param kept - The run's folders that stay, each with an old file still away.
 */
function removeRunFolders(
  runFolders: Iterable<string>,
  disk: FileSystem,
  kept: ReadonlySet<string> = new Set(),
): void {
  // One by one: each is a folder the run made for itself
  for (const runFolder of runFolders) {
    // An old file still away stays where the error says it waits
    if (!kept.has(runFolder)) {
      disk.removeFolder(runFolder)
    }
  }
}

/** A recorded file on its way: where it goes, and the run's folder beside that place, where it waits until then. */
interface FileOnItsWay {
  readonly place: string
  readonly runFolder: string
  /** The new file, in the run's folder. */
  readonly waiting: string
  /** Where the run's folder keeps the place's old file until every new file is in its place. */
  readonly backup: string
}

/** A place that had a file, taken by a recorded file: where the run's folder beside it keeps the old one. */
interface PlaceThatHadAFile {
  readonly place: string
  readonly backup: string
  readonly runFolder: string
}

/** A place that had no file, taken by a recorded file: which file that is, the only one that may go from it. */
interface PlaceThatHadNone {
  readonly place: string
  readonly backup: null
  /**
   * The run's own name of the very file it put there, in the run's folder beside the place. While the run keeps it,
   * the file's device and inode stay its own: a disk gives a freed inode to the next file or folder it makes (Linux
   * does at once), so the place alone could not tell the run's file from what another writer has put there since.
   */
  readonly secondName: string
}

/** A place a recorded file has taken. */
type TakenPlace = PlaceThatHadAFile | PlaceThatHadNone

/**
 * Puts one recorded file in its place, keeping what the place had in the run's folder beside it, and counts the place
 * as taken from the moment it has lost what it had.
 *
 * {@link takePlaces} calls it for each file in turn.
 *
 * @param file - The file on its way.
 * @param taken - The places taken so far, to which this one is added.
 * @param disk - What looks at paths, tells files apart, links and renames them.
 * @throws When a folder is in the place, or a link or a move fails.
 */
function takePlace(
  { place, runFolder, waiting, backup }: FileOnItsWay,
  taken: TakenPlace[],
  disk: FileSystem,
): void {
  const found = disk.whatIsAt(place)
  // A folder where a file goes is nothing the script recorded: it stays as it is
  if (found === 'folder') {
    throw new Error(`${place} is a folder: a recorded file goes there.`)
  }
  // The first recording of a variant: taken back, the new file goes again, and only that very file. It takes the place
  // as a second name of the waiting one, which the run keeps until it is over, and which fails where something has come
  // into the place since the look
  if (found === 'nothing') {
    disk.link(waiting, place)
    taken.push({ place, backup: null, secondName: waiting })
    return
  }
  // A link in the place is no file of the project (content files are never links, so this is an anomaly): it is moved
  // away as it is, and the place has nothing until the new file comes. A second name of a link is, on some systems,
  // one of the file it points to, which taking the place back would put there instead of the link.
  if (found === 'link') {
    disk.rename(place, backup)
    // Taken at once: the place has lost its link
    taken.push({ place, backup, runFolder })
    disk.rename(waiting, place)
    return
  }
  // The old file keeps its place, with a second name in the run's folder, until the new one replaces it in one step:
  // the place never has nothing, and a run cut off at any moment leaves it the old file or the new one
  disk.link(place, backup)
  disk.rename(waiting, place)
  // Taken once the new file is there: until then the place still has its old file
  taken.push({ place, backup, runFolder })
}

/**
 * Gives one place back what it had: its old file, which replaces the new one in one step, or nothing where it had none.
 *
 * {@link takeAllBack} calls it for each place taken.
 *
 * @param takenPlace - The place, and where its old file is kept or which file the run put there.
 * @param disk - What tells files apart, renames and removes them.
 * @throws When the old file cannot go back; when what is in a place that had no file is no longer the very file the
 * run put there (a file, a folder or a link another writer has put there since), which stays as it is.
 */
function takePlaceBack(takenPlace: TakenPlace, disk: FileSystem): void {
  // The place had a file: the old one goes back over the new one
  if (takenPlace.backup !== null) {
    disk.rename(takenPlace.backup, takenPlace.place)
    return
  }
  // The place had none: only the very file the run put there goes (the one of the run's second name), never what
  // another writer has put there since
  if (
    disk.identityOf(takenPlace.place) !== disk.identityOf(takenPlace.secondName)
  ) {
    throw new Error(
      `${takenPlace.place} is no longer the file the run put there: it stays as it is.`,
    )
  }
  disk.removeFile(takenPlace.place)
}

/**
 * Takes back what {@link takePlaces} did, last first and each place on its own, so that a place that cannot be given
 * back what it had keeps no other one from it.
 *
 * @param taken - The places taken, in the order they were.
 * @param disk - What tells files apart, renames and removes them.
 * @returns What kept a place from being given back what it had, and the run's folders that keep an old file still
 * away; both empty when every place has what it had again.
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
      takePlaceBack(takenPlace, disk)
    } catch (failure) {
      failures.push(failure)
      // An old file that could not go back waits in the run's folder beside its place, which stays with it
      if (takenPlace.backup !== null) {
        foldersKept.add(takenPlace.runFolder)
      }
    }
  }
  return { failures, foldersKept }
}

/**
 * Puts each recorded file in its place, one right after the other. When one cannot take its place, every place taken
 * so far is given back what it had: its old file, or nothing where it had none.
 *
 * {@link putInPlace} calls it once every file is written.
 *
 * @param files - The files, each written in the run's folder beside its place.
 * @param runFolders - The run's folders, which go once the places are given back, but one that keeps an old file that
 * could not go back.
 * @param disk - What looks at paths, tells files apart, links, renames and removes them.
 * @throws What a link or a move throws, once every place is given back what it had; when a place cannot be, an error
 * that names what kept it, and the run's folders that keep an old file still away, which stay.
 */
function takePlaces(
  files: readonly FileOnItsWay[],
  runFolders: readonly string[],
  disk: FileSystem,
): void {
  const taken: TakenPlace[] = []
  try {
    // One right after the other, in the order the files come
    for (const file of files) {
      takePlace(file, taken, disk)
    }
  } catch (error) {
    const { failures, foldersKept } = takeAllBack(taken, disk)
    removeRunFolders(runFolders, disk, foldersKept)
    // Every place has what it had again: the run ends with what kept the file from its place
    if (failures.length === 0) {
      throw error
    }
    // Only an old file that could not go back is still away, in a run's folder that stays
    const stillAway =
      foldersKept.size > 0
        ? ` The old files still away are in ${[...foldersKept].join(', ')}.`
        : ''
    throw new Error(
      `The recorded files could not take their places (${String(error)}), and not every place could be given back what it had (${failures.map(String).join('; ')}).${stillAway}`,
      { cause: new AggregateError(failures) },
    )
  }
}

/**
 * Puts the recorded files in their places. Each is written first as a new file in a folder the run makes for itself
 * inside the folder of the file's place, on the same disk as the place (also where that folder is a volume of its
 * own), and only when the last one is there do they take their places, one right after the other: each old file keeps
 * its place, with a second name in the run's folder, until its new one replaces it in one step, so that a run cut off
 * at any moment leaves every place its old file or its new one. A disk that is full leaves the old files as they were,
 * and so does a file that cannot take its place: every place taken by then is given back what it had. Before anything
 * is made or written, every path must stay inside the project (from its folder, with no `..` part, to a place below
 * it), and every folder on the way to each place must be a real folder of the project, never a link, which could lead
 * out of it. A link in a file's place is replaced, never written through, and nothing the run did not make is written
 * or removed, but the old files it replaces: where a place had no file, taking it back removes only the very file the
 * run put there (the same device and inode as the second name of it that the run keeps until it is over, so that no
 * other file can be given them meanwhile), never another writer's file or folder.
 *
 * The recording script calls it with what {@link recordJobs} gave.
 *
 * @param files - The files.
 * @param projectRoot - The project's folder; every place must be below it, and every folder on the way a real one.
 * @param disk - What looks at paths, tells files apart, makes folders, writes, links, renames and removes files.
 * @throws When a path does not stay inside the project, or a folder on the way to a place is a link, a file or not
 * there, naming it; nothing is made or written then. What writing a file or moving it throws; every place has what it
 * had then. When a place cannot be given back what it had either, an error that names what kept it, and where each
 * old file still away waits.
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
  const runFolders = new Map<string, string>()
  const onTheirWay: FileOnItsWay[] = []
  try {
    // Every file is written beside its place before any of them takes it
    for (const [index, { path, content }] of files.entries()) {
      const place = join(projectRoot, path)
      const runFolder = runFolderBeside(place, runFolders, disk)
      // Numbered: two files of one name never meet in a run's folder
      const waiting = join(runFolder, `new-${String(index)}-${basename(place)}`)
      disk.write(waiting, content, { flag: 'wx' })
      onTheirWay.push({
        place,
        runFolder,
        waiting,
        backup: join(runFolder, `old-${String(index)}-${basename(place)}`),
      })
    }
  } catch (error) {
    // What was written so far goes with the run's folders: the old files are still all there
    removeRunFolders(runFolders.values(), disk)
    throw error
  }
  takePlaces(onTheirWay, [...runFolders.values()], disk)
  // Every new file is in its place: the old ones go with the run's folders
  removeRunFolders(runFolders.values(), disk)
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
