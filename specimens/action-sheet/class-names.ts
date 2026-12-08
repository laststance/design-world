/**
 * The Tailwind classes of the action sheet specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real row, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that an
 * attribute holds (`aria-disabled`) is written once: the sample carries the same attribute.
 */

/**
 * The popup: fixed to the bottom edge, as wide as a phone and no wider, so that on a wide window it stays a narrow card
 * near the bottom instead of stretching across the screen. It slides up where motion is welcome.
 */
export const SHEET_POPUP_CLASS =
  'fixed inset-x-0 bottom-0 mx-auto flex max-h-dvh w-[min(24rem,100vw)] flex-col gap-2 overflow-y-auto p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] outline-none data-ending-style:translate-y-[calc(100%+3rem)] data-starting-style:translate-y-[calc(100%+3rem)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)] md:bottom-6 md:max-h-[calc(100dvh-3rem)]'

/** A group of rows: the choices, or the Cancel row, as a rounded card of their own. */
export const SHEET_GROUP_CLASS =
  'overflow-hidden rounded-2xl border border-white/10 bg-neutral-800 shadow-[0_16px_48px_rgb(0_0_0/0.5)]'

/** The title and the message above the choices, when the sheet has them. */
export const SHEET_HEADER_CLASS =
  'border-b border-white/10 px-4 py-3 text-center'

/** The visible title of the sheet. */
export const SHEET_TITLE_CLASS = 'text-sm font-semibold text-neutral-100'

/** The message under the title. */
export const SHEET_MESSAGE_CLASS = 'mt-0.5 text-xs text-neutral-300'

/** The list of choices, split by thin lines. */
export const SHEET_LIST_CLASS = 'divide-y divide-white/10'

/**
 * The shape every row shares: a full-width button at least 48 px tall, so a thumb lands on it, with its words in the
 * middle. The row the keyboard is on takes an inset white outline.
 */
const ROW_SHAPE_CLASS =
  'relative flex min-h-12 w-full select-none flex-col items-center justify-center px-4 py-2 text-center text-[17px] leading-snug focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A choice that does something: neutral words, a lighter surface under the pointer. */
export const ROW_CLASS = `${ROW_SHAPE_CLASS} text-neutral-50 hover:bg-white/10 active:brightness-[0.82] aria-disabled:cursor-default aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent`

/** A choice that destroys something: rose words and a rose surface under the pointer. */
export const DESTRUCTIVE_ROW_CLASS = `${ROW_SHAPE_CLASS} text-rose-300 hover:bg-rose-500/20 active:brightness-[0.82]`

/** The Cancel row: the same as a choice, in heavier type, in a card of its own. */
export const CANCEL_ROW_CLASS = `${ROW_CLASS} font-semibold`

/** The small line under the words of a row that is off: why it is off. */
export const ROW_REASON_CLASS = 'text-xs text-neutral-400'

/**
 * The pinned look of a row in each state the pointer and the keyboard make, for the samples of the state key. Each
 * holds the whole look beside the sample's own shape, so that no two classes of one property meet on a sample.
 */
export const PINNED_ROW_CLASS = {
  rest: 'text-neutral-50',
  hover: 'bg-white/10 text-neutral-50',
  focus: 'text-neutral-50 outline-2 -outline-offset-2 outline-white',
  press: 'bg-white/20 text-neutral-50',
  destructive: 'text-rose-300',
  disabled: 'text-neutral-400',
} as const

/** The opener as a sample holds it: the quiet button of the page, drawn small. */
export const SAMPLE_OPENER_CLASS =
  'inline-flex min-h-7 items-center rounded-md border border-white/15 bg-white/5 px-2 text-xs font-medium text-neutral-100'

/** The backdrop as a sample holds it: the dimmed page with a line that says what a press on it does. */
export const SAMPLE_BACKDROP_CLASS =
  'flex min-h-16 w-full max-w-60 flex-col items-center justify-center gap-1 rounded-lg border border-white/10 bg-black/60 p-2 text-center text-xs text-neutral-100'

/** The frame of the wide-window sample: a wide page with a narrow sheet near its bottom edge. */
export const SAMPLE_WIDE_FRAME_CLASS =
  'relative h-24 w-full max-w-60 overflow-hidden rounded-lg border border-white/10 bg-neutral-950'

/** The narrow sheet inside {@link SAMPLE_WIDE_FRAME_CLASS}. */
export const SAMPLE_WIDE_SHEET_CLASS =
  'absolute inset-x-0 bottom-2 mx-auto flex w-24 flex-col gap-0.5 rounded-md bg-neutral-800 p-1 text-center text-[13px] text-neutral-100'

/** The shape of a row in a sample: small, since the key's cell is narrow. */
export const SAMPLE_ROW_CLASS =
  'flex min-h-7 items-center justify-center px-2 py-1 text-center text-xs'

/** A group of rows in a sample. */
export const SAMPLE_GROUP_CLASS =
  'overflow-hidden rounded-lg border border-white/10 bg-neutral-800 divide-y divide-white/10'
