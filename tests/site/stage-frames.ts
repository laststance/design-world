/**
 * The widths of the window the stage gives a specimen, in one place for every spec that reads a specimen at them, so
 * that a change of the stage's layout moves each spec at once (#704: `menu-bar-extra.spec.ts` still read the key at a
 * width the stage had stopped giving after #596 changed the frame).
 *
 * `specimen-fit.spec.ts` holds each frame to the stage of a real entry page before it reads a set at it, and reads every
 * specimen at them; `menu-bar-extra.spec.ts` reads the key of each layout at them.
 */

/** The stage's window on a 390px phone: the page's sides and the stage's own padding leave a specimen 342px. */
export const PHONE_STAGE_WIDTH_PX = 342

/**
 * The window the stage gives a specimen of a 1024px window on its entry page, in each desktop window a reader opens the
 * page in: a tablet's (768px: 704px, unscaled), a narrow laptop's (1024px, with the page tree beside the page: 680px,
 * unscaled) and a laptop's (1280px: the stage scales the specimen's 1024px window to its 936px). A phone's stage is
 * {@link PHONE_STAGE_WIDTH_PX}.
 */
export const STAGE_FRAMES: readonly {
  readonly windowPx: number
  readonly specimenPx: number
}[] = [
  { windowPx: 768, specimenPx: 704 },
  { windowPx: 1024, specimenPx: 680 },
  { windowPx: 1280, specimenPx: 1024 },
]

/** The widths of the stage's frame in a desktop's window (704, 680 and 1024px), from {@link STAGE_FRAMES}. */
export const STAGE_FRAME_WIDTHS_PX: readonly number[] = STAGE_FRAMES.map(
  (frame) => frame.specimenPx,
)
