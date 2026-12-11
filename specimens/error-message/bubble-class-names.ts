/**
 * The Tailwind classes of the browser validation bubble specimen. Only that specimen loads this file, so a build that
 * shows none of it holds no rule of these classes (`../shared/class-names.ts` says why). The text control, label, error
 * line and buttons it shares with the other form specimens are in `../shared/form-class-names.ts`.
 */

/** The card that holds the sign-in form. */
export const CARD_CLASS =
  'mx-auto flex w-full max-w-xl flex-col gap-4 rounded-2xl border border-white/10 bg-neutral-900/60 p-4 sm:p-6'

/** The card's heading. */
export const CARD_HEADING_CLASS = 'text-xl font-semibold text-neutral-50'

/** The sentence under the heading that says what to try. */
export const CARD_LEAD_CLASS = 'text-sm text-neutral-300 text-pretty'

/**
 * The email box. It is the shared text control with one more look: the browser's own `:user-invalid`, which the browser
 * sets once the reader has tried to send, takes the rose edge too, so the page needs no script to colour the box.
 */
export const EMAIL_BOX_CLASS =
  'user-invalid:border-rose-400 user-invalid:hover:border-rose-300'

/** The line that says the browser's finding again in the page's words. */
export const PAGE_LINE_CLASS =
  'flex items-start gap-1.5 text-sm text-rose-300 [overflow-wrap:anywhere]'

/** The hint under the box while nothing is wrong: a quiet mark and words, in the place an error takes. */
export const HINT_LINE_CLASS =
  'flex items-start gap-1.5 text-sm text-neutral-300 [overflow-wrap:anywhere]'

/** The line that says the value is fixed: an icon and words in green, so that colour is not the only sign. */
export const FIXED_LINE_CLASS =
  'flex items-start gap-1.5 text-sm text-emerald-300 [overflow-wrap:anywhere]'

/** The row of buttons that fill the box with an address, for a reader who would rather not type. */
export const FILL_ROW_CLASS = 'flex flex-wrap items-center gap-2'

/** The sample of the state key that holds a box and what stands under it. */
export const SAMPLE_CLASS = 'grid gap-2'

/** The bubble the browser draws, pinned as a picture: a white card with a warning mark, pointing up at the box. */
export const SAMPLE_BUBBLE_CLASS =
  'relative flex items-start gap-3 rounded-md bg-white p-3 text-sm leading-snug text-neutral-950 shadow-lg shadow-black/60'

/** The little point of the bubble that stands on the box's edge. */
export const SAMPLE_BUBBLE_POINT_CLASS =
  'absolute -top-1.5 left-6 size-3 rotate-45 bg-white'

/** The warning mark of the bubble: an orange square with an exclamation drawn from two shapes. */
export const SAMPLE_BUBBLE_MARK_CLASS =
  'relative mt-0.5 size-5 shrink-0 rounded-sm bg-orange-500'

/** A pinned box of the state key: the shape of the real one, a div that holds no focus. */
export const SAMPLE_BOX_CLASS =
  'flex min-h-11 w-full items-center rounded-lg border bg-neutral-950 px-3 text-sm text-neutral-50'

/** A pinned box in each look the key shows. */
export const PINNED_BOX_CLASS = {
  rest: 'border-white/25',
  focus: 'border-white/25 outline-2 outline-offset-2 outline-white',
  invalid: 'border-rose-400',
} as const
