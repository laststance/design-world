/**
 * The Tailwind classes every specimen uses, so that every variant's fake application looks and responds alike and a
 * sibling never repeats another's styles.
 *
 * Every specimen loads this file, so it holds only lists that every specimen uses: a build's style sheets read each file
 * a shown specimen loads for classes, and a list only some specimens use would put a rule into the build of another,
 * which asks for none of it. A list some of them share lives in a file only those load (`modal-class-names.ts`,
 * `drawer/class-names.ts`), and a list of one specimen in its own file; `specimen-styles.test.ts` fails otherwise.
 */

/**
 * A quiet button of the fake application (Close, Cancel, a row's action): 44px tall on a device with a touch screen. A
 * shade lighter under the pointer and a stronger one while pressed, so that a press never looks like a hover; both
 * ease over 150 ms where motion is welcome, and the press stays a shade, not a movement, for a reader who asked for
 * less.
 */
export const QUIET_BUTTON_CLASS =
  'relative inline-flex h-10 shrink-0 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The heading of a drawer, a panel or a dialog. */
export const PANEL_TITLE_CLASS = 'text-lg font-semibold text-neutral-50'

/** The surface of a drawer, a panel or a dialog. */
export const PANEL_SURFACE_CLASS = 'bg-neutral-900 text-neutral-100'
