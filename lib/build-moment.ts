import { randomUUID } from 'node:crypto'
import {
  existsSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

/** The variable that carries a build's moment to every part of the build, an instant written the ISO way. */
const BUILD_MOMENT_VARIABLE = 'DESIGN_WORLD_BUILD_MOMENT'

/** The file in a build's runtime folder (Astro's root) that records the build's moment once the build is done. */
const BUILD_MOMENT_FILE = 'design-world-build-moment.txt'

/**
 * An instant as `Date.prototype.toISOString` writes it, the one form read: `Date.parse` would guess at any other. Its
 * day and its time of day are named, so that they can be read back from the instant they give.
 */
const ISO_INSTANT =
  /^(?<day>\d{4}-\d{2}-\d{2})T(?<time>\d{2}:\d{2}:\d{2})(?:\.\d{3})?Z$/u

/** The variables of a process as Node gives them: each a text, or missing. */
type Environment = Record<string, string | undefined>

/**
 * Reads an instant written the ISO way.
 *
 * @param text - The instant, `2026-11-30T12:00:00.000Z`.
 * @param where - Where it was written, for the error.
 * @returns The instant.
 * @throws When the text is no such instant, quoting it: also a day or a time the calendar does not have
 * (`2026-02-29`, `24:00:00`), which the clock would read as a later one.
 */
function instantFrom(text: string, where: string): Date {
  const { day, time } = ISO_INSTANT.exec(text)?.groups ?? {}
  const instant = new Date(text)
  // Only the ISO form is read, and only an instant whose day and time read back as they are written
  if (
    day === undefined ||
    time === undefined ||
    Number.isNaN(instant.getTime()) ||
    !instant.toISOString().startsWith(`${day}T${time}`)
  ) {
    throw new Error(
      `${where} holds "${text}", which is no instant written as 2026-11-30T12:00:00.000Z.`,
    )
  }
  return instant
}

/**
 * Reads the moment the environment gives, if any: a variable set to nothing gives none, as a script that clears it
 * (`DESIGN_WORLD_BUILD_MOMENT= pnpm build`) means.
 *
 * @param environment - The process's variables.
 * @returns The text of the moment, or `undefined` when the variable is missing or empty.
 */
function givenMoment(environment: Readonly<Environment>): string | undefined {
  const given = environment[BUILD_MOMENT_VARIABLE]
  return given === '' ? undefined : given
}

/**
 * Takes the moment a build judges its sources from (how long ago the owner last opened each), once for the whole
 * command: the moment the environment gives in `DESIGN_WORLD_BUILD_MOMENT`, or else `now`, which it then writes
 * there. Blume loads the site's configuration twice in one command and renders the pages and the Markdown copies in
 * the same process, so every load, page and copy reads the one moment the first load took; so does the check of the
 * content ({@link buildMomentOr}), which the configuration runs once it has taken the moment.
 *
 * `blume.config.ts` calls it each time Blume loads it, before it reads the content (in `pnpm dev`, the moment the
 * server starts holds until it stops).
 *
 * @param environment - The process's variables (`process.env`); the moment is written into them when they lack it,
 * or hold an empty one.
 * @param now - The moment to take when the environment gives none.
 * @returns The build's moment.
 * @throws When `DESIGN_WORLD_BUILD_MOMENT` holds no instant written the ISO way, or one the calendar does not have,
 * quoting it.
 *
 * @example
 * ```ts
 * const environment = {}
 * takeBuildMoment(environment, new Date('2026-11-30T23:59:59.000Z')) // => 2026-11-30T23:59:59.000Z
 * takeBuildMoment(environment, new Date('2026-12-01T00:00:01.000Z')) // => 2026-11-30T23:59:59.000Z, the first one
 * ```
 */
export function takeBuildMoment(environment: Environment, now: Date): Date {
  const given = givenMoment(environment)
  // A moment the environment gives, or an earlier load of the configuration took, holds
  if (given !== undefined) {
    return instantFrom(given, BUILD_MOMENT_VARIABLE)
  }
  environment[BUILD_MOMENT_VARIABLE] = now.toISOString()
  return now
}

/**
 * Reads the moment the build took ({@link takeBuildMoment}), so that a page and its Markdown copy judge their sources
 * from that one moment instead of a clock of their own.
 *
 * {@link EntryPage} calls it while the build renders an entry page, and {@link entryPageMarkdown} while it writes the
 * page's Markdown copy.
 *
 * @param environment - The process's variables (`process.env`).
 * @returns The build's moment.
 * @throws When the environment holds no moment, or an empty one (the configuration, which takes it, was not loaded in
 * this process), or one that is no instant written the ISO way.
 *
 * @example
 * ```ts
 * buildMomentOf({ DESIGN_WORLD_BUILD_MOMENT: '2026-11-30T23:59:59.000Z' }) // => 2026-11-30T23:59:59.000Z
 * ```
 */
export function buildMomentOf(environment: Readonly<Environment>): Date {
  const given = givenMoment(environment)
  // Blume loads the configuration, which takes the moment, before it renders anything
  if (given === undefined) {
    throw new Error(
      `${BUILD_MOMENT_VARIABLE} is not set: blume.config.ts sets it when Blume loads it, before anything is rendered.`,
    )
  }
  return instantFrom(given, BUILD_MOMENT_VARIABLE)
}

/**
 * Gives the moment a check of the content judges a `lastSeen` from: the build's moment when the environment carries
 * one, so that a build pinned at a moment gives the same verdict on any day its machine's clock says, and a build
 * checks a source from the moment its pages judge it from; else `now`, for a check outside a command of Blume's (a
 * test, a script).
 *
 * The `lastSeen` rule of {@link SOURCE} calls it each time it checks a day; `blume.config.ts` takes the build's moment
 * ({@link takeBuildMoment}) before it has the catalog check the content.
 *
 * @param environment - The process's variables (`process.env`).
 * @param now - The moment of the check when no build carries one.
 * @returns The build's moment, or `now`.
 * @throws When `DESIGN_WORLD_BUILD_MOMENT` holds no instant written the ISO way, quoting it.
 *
 * @example
 * ```ts
 * buildMomentOr({ DESIGN_WORLD_BUILD_MOMENT: '2026-12-10T12:00:00.000Z' }, new Date('2026-12-08T09:00:00.000Z')) // => 2026-12-10T12:00:00.000Z
 * buildMomentOr({}, new Date('2026-12-08T09:00:00.000Z')) // => 2026-12-08T09:00:00.000Z
 * ```
 */
export function buildMomentOr(
  environment: Readonly<Environment>,
  now: Date,
): Date {
  const given = givenMoment(environment)
  // Outside a command that took a moment, the check judges from the clock
  if (given === undefined) {
    return now
  }
  return instantFrom(given, BUILD_MOMENT_VARIABLE)
}

/**
 * Records a build's moment in its runtime folder (`.blume-review/` for the review build), out of what the build
 * publishes, so that a test can judge a source's state from the moment the build judged it from: a build made late in
 * the day and tested after midnight, or tested days later, still agrees with its test.
 *
 * The record is written first as a new file of a name nothing has (created only where nothing is), then moved over
 * the record's place in one step: a link standing there is replaced, and the file it points to, anywhere on the
 * machine, is never written through.
 *
 * The site's integration in `blume.config.ts` calls it once a build is done.
 *
 * @param runtimeFolder - Astro's root for the build, Blume's runtime folder.
 * @param moment - The build's moment.
 * @throws When the record cannot take its place (a folder stands there), with its new file taken away again.
 *
 * @example
 * ```ts
 * recordBuildMoment('/project/.blume-review', new Date('2026-11-30T23:59:59.000Z'))
 * // .blume-review/design-world-build-moment.txt now holds 2026-11-30T23:59:59.000Z
 * ```
 */
export function recordBuildMoment(runtimeFolder: string, moment: Date): void {
  // A name of its own beside the record, which nothing else has
  const newRecord = join(runtimeFolder, `.${BUILD_MOMENT_FILE}.${randomUUID()}`)
  // `wx` makes the file where nothing is yet, and fails on anything there, a link too, instead of writing through it
  writeFileSync(newRecord, `${moment.toISOString()}\n`, { flag: 'wx' })
  try {
    renameSync(newRecord, join(runtimeFolder, BUILD_MOMENT_FILE))
  } catch (error) {
    // The record could not take its place: its new file goes, and the build stops on why
    rmSync(newRecord, { force: true })
    throw error
  }
}

/**
 * Reads the moment a build recorded in its runtime folder ({@link recordBuildMoment}).
 *
 * The review tests call it for the review build, and judge each source's state from it rather than from their own
 * clock.
 *
 * @param runtimeFolder - Astro's root for the build, Blume's runtime folder.
 * @returns The build's moment.
 * @throws When the folder holds no record (no build was made there since builds record their moment), or a record
 * that is no instant written the ISO way.
 *
 * @example
 * ```ts
 * recordedBuildMoment('/project/.blume-review') // => 2026-11-30T23:59:59.000Z
 * ```
 */
export function recordedBuildMoment(runtimeFolder: string): Date {
  const record = join(runtimeFolder, BUILD_MOMENT_FILE)
  // A build of older code, or none, recorded nothing to judge from
  if (!existsSync(record)) {
    throw new Error(
      `${record} does not exist: build the site there again, and the build records its moment.`,
    )
  }
  return instantFrom(readFileSync(record, 'utf8').trim(), record)
}
