import { decodePng } from '../../lib/png-pixels.ts'
import type { VariantData } from '../../lib/schemas.ts'

import { cropBoxOf, crossedEdgesOf } from './cover-crop.ts'

/**
 * The scan of `area-cover-crops.test.ts`: it decodes the still of each cover and names the crops that reach past their
 * still or whose edges cross a word, a shape or a border. It is a module of its own so that the test can run it in a
 * worker thread, where V8's coverage does not run (`lib/findings-without-coverage.ts`): under the coverage of CI the
 * reading of the stills' rows took 40 % of the test's time, which reached 1.8 s (#567). Its own lines are covered by
 * the proof beside the test, which calls it in the test's thread.
 */

/** A cover as the scan reads it: the variant's id, its still and its crop. */
interface CoverToScan {
  /** The variant's id, which each finding names. */
  readonly id: string
  /** The bytes of the variant's still, a PNG file, which the test reads: the scan opens no file. */
  readonly still: Uint8Array
  /** The box of the still that the Atlas tile shows; none for a cover with no crop. */
  readonly areaCrop: VariantData['areaCrop']
}

/**
 * Names the crops of some covers that a tile would show wrong: a cover with no crop, a crop that reaches past its
 * still, and each edge of a crop that crosses something of the still ({@link crossedEdgesOf}).
 *
 * Called in a worker thread by the test of every cover, and in the test's own thread by its proof.
 *
 * @param covers - Each cover's id, still and crop.
 * @returns One line for each problem, in the order of the covers.
 *
 * @example
 * ```ts
 * coverCropProblems([{ id: 'drawer--overlay', still: readFileSync('variants/drawer/drawer--overlay.png'), areaCrop: undefined }])
 * // => ['drawer--overlay has no areaCrop']
 * ```
 */
export function coverCropProblems(covers: readonly CoverToScan[]): string[] {
  return covers.flatMap((cover) => {
    // A cover with no crop would be shown whole, which a marked cover never is
    if (cover.areaCrop === undefined) {
      return [`${cover.id} has no areaCrop`]
    }
    const still = decodePng(cover.still)
    const box = cropBoxOf(cover.areaCrop)
    // A box that reaches past the still has nothing to show there
    if (box.x + box.width > still.width || box.y + box.height > still.height) {
      return [`${cover.id}: the crop reaches past its still`]
    }
    return crossedEdgesOf(still, cover.areaCrop).map(
      (edge) => `${cover.id}: the crop's ${edge} edge crosses something`,
    )
  })
}
