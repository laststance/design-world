import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** The variable that carries a build's moment to every part of the build, an instant written the ISO way. */
const BUILD_MOMENT_VARIABLE = 'DESIGN_WORLD_BUILD_MOMENT'

/** The file in a build's runtime folder (Astro's root) that records the build's moment once the build is done. */
const BUILD_MOMENT_FILE = 'design-world-build-moment.txt'

/** An instant as `Date.prototype.toISOString` writes it, the one form read: `Date.parse` would guess at any other. */
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u

/** The variables of a process as Node gives them: each a text, or missing. */
type Environment = Record<string, string | undefined>

/**
 * Reads an instant written the ISO way.
 *
 * @param text - The instant, `2026-11-30T12:00:00.000Z`.
 * @param where - Where it was written, for the error.
 * @returns The instant.
 * @throws When the text is no such instant, quoting it.
 */
function instantFrom(text: string, where: string): Date {
  const instant = new Date(text)
  // Only the ISO form is read, and only a real instant in it
  if (!ISO_INSTANT.test(text) || Number.isNaN(instant.getTime())) {
    throw new Error(
      `${where} holds "${text}", which is no instant written as 2026-11-30T12:00:00.000Z.`,
    )
  }
  return instant
}

/**
 * Takes the moment a build judges its sources from (how long ago the owner last opened each), once for the whole
 * command: the moment the environment gives in `DESIGN_WORLD_BUILD_MOMENT`, or else `now`, which it then writes
 * there. Blume loads the site's configuration twice in one command and renders the pages and the Markdown copies in
 * the same process, so every load, page and copy reads the one moment the first load took.
 *
 * `blume.config.ts` calls it each time Blume loads it (in `pnpm dev`, the moment the server starts holds until it
 * stops).
 *
 * @param environment - The process's variables (`process.env`); the moment is written into them when they lack it.
 * @param now - The moment to take when the environment gives none.
 * @returns The build's moment.
 * @throws When `DESIGN_WORLD_BUILD_MOMENT` holds no instant written the ISO way, quoting it.
 *
 * @example
 * ```ts
 * const environment = {}
 * takeBuildMoment(environment, new Date('2026-11-30T23:59:59.000Z')) // => 2026-11-30T23:59:59.000Z
 * takeBuildMoment(environment, new Date('2026-12-01T00:00:01.000Z')) // => 2026-11-30T23:59:59.000Z, the first one
 * ```
 */
export function takeBuildMoment(environment: Environment, now: Date): Date {
  const given = environment[BUILD_MOMENT_VARIABLE]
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
 * @throws When the environment holds no moment (the configuration, which takes it, was not loaded in this process),
 * or one that is no instant written the ISO way.
 *
 * @example
 * ```ts
 * buildMomentOf({ DESIGN_WORLD_BUILD_MOMENT: '2026-11-30T23:59:59.000Z' }) // => 2026-11-30T23:59:59.000Z
 * ```
 */
export function buildMomentOf(environment: Readonly<Environment>): Date {
  const given = environment[BUILD_MOMENT_VARIABLE]
  // Blume loads the configuration, which takes the moment, before it renders anything
  if (given === undefined) {
    throw new Error(
      `${BUILD_MOMENT_VARIABLE} is not set: blume.config.ts sets it when Blume loads it, before anything is rendered.`,
    )
  }
  return instantFrom(given, BUILD_MOMENT_VARIABLE)
}

/**
 * Records a build's moment in its runtime folder (`.blume-review/` for the review build), out of what the build
 * publishes, so that a test can judge a source's state from the moment the build judged it from: a build made late in
 * the day and tested after midnight, or tested days later, still agrees with its test.
 *
 * The site's integration in `blume.config.ts` calls it once a build is done.
 *
 * @param runtimeFolder - Astro's root for the build, Blume's runtime folder.
 * @param moment - The build's moment.
 *
 * @example
 * ```ts
 * recordBuildMoment('/project/.blume-review', new Date('2026-11-30T23:59:59.000Z'))
 * // .blume-review/design-world-build-moment.txt now holds 2026-11-30T23:59:59.000Z
 * ```
 */
export function recordBuildMoment(runtimeFolder: string, moment: Date): void {
  writeFileSync(
    join(runtimeFolder, BUILD_MOMENT_FILE),
    `${moment.toISOString()}\n`,
  )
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
