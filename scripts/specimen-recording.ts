import {
  lstatSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, join } from 'node:path'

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
 * preview server takes the next free port without a word when its own is held, so a server left over from an earlier
 * run, or one of another checkout, would otherwise be recorded into this checkout's stills and trees.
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
 * checkouts that record at the same time both find the port free, the second server takes the next one without a word,
 * and both scripts would read the first. So the script puts a file with a text of its own into the build it serves, and
 * only a server that hands that text out is its own.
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
 * The beginning of the name of the folder a run of the recording script makes for itself in the project's folder, on
 * the same disk as every place a file goes, so that each file takes its place in one step. Its leading dot keeps Blume's
 * own search for pages out of it, and git ignores it.
 */
const RUN_FOLDER_PREFIX = '.recording-'

/** What is at a path, a link not followed: a link is a file of its own there, which a recorded file replaces. */
type FoundAtPath = 'nothing' | 'folder' | 'file'

/** What makes folders, writes, renames and removes files: Node's own functions ({@link NODE_DISK}), or a test's. */
interface FileSystem {
  /** Makes a folder of its own, whose name is the prefix and something no other folder has, and gives its path. */
  readonly makeFolder: (prefix: string) => string
  /** Writes a file; with `flag: 'wx'` only where nothing is yet, so that a link there is never written through. */
  readonly write: (
    path: string,
    content: Uint8Array | string,
    options: { readonly flag: 'wx' },
  ) => void
  readonly rename: (from: string, to: string) => void
  readonly whatIsAt: (path: string) => FoundAtPath
  /** Removes a file, or a folder with everything in it. */
  readonly remove: (path: string) => void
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
  rename: (from, to) => {
    renameSync(from, to)
  },
  whatIsAt: (path) => {
    const found = lstatSync(path, { throwIfNoEntry: false })
    // Nothing is there yet: the first recording of a variant
    if (found === undefined) {
      return 'nothing'
    }
    return found.isDirectory() ? 'folder' : 'file'
  },
  remove: (path) => {
    rmSync(path, { recursive: true, force: true })
  },
}

/** A recorded file on its way: where it goes, and where it waits in the run's folder until then. */
interface FileOnItsWay {
  readonly place: string
  readonly waiting: string
}

/**
 * Takes back what {@link takePlaces} did, last first and each place on its own, so that an old file that cannot go back
 * keeps no other one away.
 *
 * @param takeBack - What takes each place back, in the order the places were taken.
 * @returns What kept an old file away; empty when every place has its old file again.
 */
function takeAllBack(takeBack: readonly (() => void)[]): unknown[] {
  return takeBack.toReversed().flatMap((takePlaceBack) => {
    try {
      takePlaceBack()
      return []
    } catch (failure) {
      return [failure]
    }
  })
}

/**
 * Moves each recorded file from the run's folder into its place, the old file there first into the run's folder, where
 * it waits until every new file is in place. When one move fails, every place taken so far is taken back, so that each
 * has its old file again, or nothing where it had none.
 *
 * {@link putInPlace} calls it once every file is written.
 *
 * @param files - The files, each written in the run's folder.
 * @param folder - The run's folder.
 * @param disk - What renames and removes files.
 * @throws What a move throws, once every place is taken back; when an old file cannot go back, an error that says
 * where it waits, and the run's folder stays.
 */
function takePlaces(
  files: readonly FileOnItsWay[],
  folder: string,
  disk: FileSystem,
): void {
  const takeBack: (() => void)[] = []
  try {
    for (const [index, { place, waiting }] of files.entries()) {
      const found = disk.whatIsAt(place)
      // A folder where a file goes is nothing the script recorded: it stays as it is
      if (found === 'folder') {
        throw new Error(`${place} is a folder: a recorded file goes there.`)
      }
      // The first recording of a variant: taken back, the new file goes again
      if (found === 'nothing') {
        disk.rename(waiting, place)
        takeBack.push(() => {
          disk.remove(place)
        })
        continue
      }
      // The old file waits in the run's folder until every new file is in its place; taken back, it goes back over
      // the new one
      const old = join(folder, `old-${String(index)}-${basename(place)}`)
      disk.rename(place, old)
      takeBack.push(() => {
        disk.rename(old, place)
      })
      disk.rename(waiting, place)
    }
  } catch (error) {
    const failures = takeAllBack(takeBack)
    // The old files still away wait in the run's folder, which stays
    if (failures.length > 0) {
      throw new Error(
        `The recorded files could not take their places (${String(error)}), and the old ones could not all go back: those still away are in ${folder}.`,
        { cause: new AggregateError(failures) },
      )
    }
    disk.remove(folder)
    throw error
  }
}

/**
 * Puts the recorded files in their places. Each is written first as a new file in a folder the run makes for itself,
 * and only when the last one is there do they take their places, one right after the other, each old file kept in that
 * folder until every new one is in place. A disk that is full leaves the old files as they were, and so does a file
 * that cannot take its place: every file that took its place by then gives it back. A link in a file's place is
 * replaced, never written through, and nothing the run did not make is written or removed, but the old files it
 * replaces.
 *
 * The recording script calls it with what {@link recordJobs} gave.
 *
 * @param files - The files.
 * @param projectRoot - The project's folder, where the run makes its own.
 * @param disk - What makes folders, writes, renames and removes files.
 * @throws What writing a file or moving it throws; the old files are all as they were then. When an old file cannot
 * go back either, an error that says where it waits.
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
  const folder = disk.makeFolder(join(projectRoot, RUN_FOLDER_PREFIX))
  const places = files.map(({ path, content }, index) => ({
    place: join(projectRoot, path),
    // Numbered: two files of one name never meet in the run's folder
    waiting: join(folder, `new-${String(index)}-${basename(path)}`),
    content,
  }))
  try {
    for (const { waiting, content } of places) {
      disk.write(waiting, content, { flag: 'wx' })
    }
  } catch (error) {
    // What was written so far goes with the run's folder: the old files are still all there
    disk.remove(folder)
    throw error
  }
  takePlaces(places, folder, disk)
  // Every new file is in its place: the old ones go with the run's folder
  disk.remove(folder)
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
