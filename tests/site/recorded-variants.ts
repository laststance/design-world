import { readdirSync, readFileSync } from 'node:fs'

import { VARIANT } from '../../lib/schemas.ts'
import type { VariantData } from '../../lib/schemas.ts'
import {
  narrowStillContextOf,
  narrowWindowOf,
  ownStillContextOf,
  specimenWindowOf,
} from '../../lib/specimen-window.ts'
import type { SpecimenWindow, StillContext } from '../../lib/specimen-window.ts'

/** The folder of the variants' files. */
const VARIANTS_ROOT = new URL('../../variants/', import.meta.url)

/** One committed recording of a variant: the page to open, the window to open it in, and the file beside the variant's. */
export interface CommittedRecording {
  /** The file's path from the project root, without its extension. */
  readonly path: string
  /** The specimen page's address in the state the recording shows. */
  readonly address: string
  readonly window: SpecimenWindow
  /** What the browser is when the recording is taken or read: a mouse for a variant's own window, a phone's touch screen for a phone's stage. */
  readonly context: StillContext
}

/**
 * Lists every variant that has a file, so that a test of the recordings covers a variant from the moment it is added.
 * It reads the files itself: the specs import nothing that imports Blume.
 *
 * The tests of the stills, of the accessibility trees and of the specimen pages take their cases from it.
 *
 * @returns The variants, by id.
 *
 * @example
 * ```ts
 * recordedVariants().map(({ id }) => id) // => ['drawer--inline', 'drawer--overlay', 'drawer--push', 'modal--confirm']
 * ```
 */
export function recordedVariants(): VariantData[] {
  return readdirSync(VARIANTS_ROOT, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.json'))
    .toSorted()
    .map((path) =>
      VARIANT.parse(
        JSON.parse(readFileSync(new URL(path, VARIANTS_ROOT), 'utf8')),
      ),
    )
}

/**
 * Gives the recording of a variant at its own window: where its tree and its still were taken.
 *
 * @param variant - The variant.
 * @returns The recording.
 *
 * @example
 * ```ts
 * recordingAtOwnWindow(push).path // => 'variants/drawer/drawer--push'
 * ```
 */
export function recordingAtOwnWindow(variant: VariantData): CommittedRecording {
  return {
    path: `variants/${variant.entry}/${variant.id}`,
    address: `/specimens/${variant.id}?state=${variant.stillState}&framed=1`,
    window: specimenWindowOf(variant.platform),
    context: ownStillContextOf(variant.platform),
  }
}

/**
 * Lists the recordings a variant's stills were taken at: its own window and a phone's stage.
 *
 * @param variant - The variant.
 * @returns The recordings, each with the still's path without `.png`.
 *
 * @example
 * ```ts
 * stillRecordings(push).map(({ path }) => path) // => ['variants/drawer/drawer--push', 'variants/drawer/drawer--push.narrow']
 * ```
 */
export function stillRecordings(variant: VariantData): CommittedRecording[] {
  const own = recordingAtOwnWindow(variant)
  return [
    own,
    {
      ...own,
      path: `${own.path}.narrow`,
      window: narrowWindowOf(variant.platform),
      context: narrowStillContextOf(variant.platform),
    },
  ]
}
