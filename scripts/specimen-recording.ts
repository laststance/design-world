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

/**
 * Makes sure nothing answers yet at the address the recording script is about to serve the review build on. The
 * preview server takes the next free port without a word when its own is held, so a server left over from an earlier
 * run, or one of another checkout, would otherwise be recorded into this checkout's stills and trees.
 *
 * The recording script calls it before it starts its server.
 *
 * @param origin - The address the script serves the review build on.
 * @param request - Asks the address (the script passes `fetch`).
 * @throws When anything answers there.
 *
 * @example
 * ```ts
 * await assertNothingAnswers('http://127.0.0.1:8823', fetch)
 * ```
 */
export async function assertNothingAnswers(
  origin: string,
  request: (address: string) => Promise<unknown>,
): Promise<void> {
  const isHeld = await request(origin).then(
    () => true,
    () => false,
  )
  // Only the server the script starts itself may be recorded
  if (isHeld) {
    throw new Error(
      `Something already answers at ${origin}. Stop it first: the script records only the server it starts itself.`,
    )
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
