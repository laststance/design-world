/**
 * The Tailwind classes of the Choice cards specimen with a billing bar: the sheet with its scrolling feature lists, the
 * bar of two plan cards and the pay button that stays at the foot, and the pinned looks of the key of states. Only that
 * specimen loads this file, so a build that shows none of it holds no rule of these classes. A Tailwind class has to
 * appear whole in a source file, so each state's classes are written out in full. Every movement sits behind
 * `motion-safe:` and every hover behind `hover:`, which Tailwind answers only for a pointer that hovers.
 */

/**
 * The sheet: a phone's width at most, with the bar at its foot. It is at least the window's height and never shorter than
 * what it holds (`shrink-0`): the column round it is as tall as the window, and a sheet that shrank to that height let its
 * lists and its bar run on over the key of states under it, so that the pinned bar lay over the key's heading, its
 * sentence and its first samples at every scroll (#668).
 */
export const SHEET_CLASS =
  'mx-auto flex min-h-full w-full max-w-md shrink-0 flex-col'

/** The part of the sheet that scrolls: the title and the lists of what the plan holds. */
export const BENEFITS_CLASS = 'flex flex-col gap-4 px-3 pt-4 pb-6'

/** The sheet's headline. */
export const TITLE_CLASS = 'text-lg font-semibold text-neutral-50'

/** The line under the headline. */
export const LEAD_CLASS = 'text-sm text-neutral-300'

/** One group of features: a quiet panel with its heading. */
export const GROUP_CLASS = 'rounded-xl bg-neutral-900 px-4 py-3'

/** A group's heading. */
export const GROUP_TITLE_CLASS = 'mb-1 text-base font-semibold text-neutral-50'

/** One feature: its words at the left and its check at the right, 44 px tall. */
export const FEATURE_CLASS =
  'flex min-h-11 items-center justify-between gap-3 text-sm text-neutral-100'

/** The check at the right of a feature. */
export const FEATURE_CHECK_CLASS = 'size-4 shrink-0 text-emerald-300'

/** The bar at the foot: it sticks to the window's bottom while the lists scroll, with room for a phone's home bar. */
export const BAR_CLASS =
  'sticky bottom-0 z-10 border-t border-white/15 bg-neutral-950 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'

/** The two cards side by side, as tall as the taller one: they are two answers to one question, so they stand level whichever of their lines wraps. */
export const CARDS_CLASS = 'grid grid-cols-2 gap-2'

/** One plan card: its whole face is the target, and the chosen one has a sky border, a tint (one shade stronger under the pointer) and a drawn check. */
export const CARD_CLASS =
  'relative flex min-h-24 cursor-pointer flex-col gap-1 rounded-xl border border-white/20 bg-neutral-900 p-3 text-left text-neutral-100 hover:bg-neutral-800 active:brightness-[0.82] data-checked:border-sky-300 data-checked:bg-sky-300/10 data-checked:hover:bg-sky-300/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The card's top line: the period and, on the yearly card, the saving. */
export const CARD_TOP_CLASS = 'flex flex-wrap items-center gap-x-2 gap-y-1'

/** The period's word. */
export const PERIOD_CLASS = 'text-sm text-neutral-200'

/** The saving badge. */
export const BADGE_CLASS =
  'rounded-md bg-emerald-400/20 px-1.5 py-0.5 text-xs font-semibold text-emerald-200'

/** The price in large type: what is really charged each time. */
export const PRICE_CLASS = 'text-lg font-semibold text-neutral-50 tabular-nums'

/** The small line under the price. */
export const EQUIVALENT_CLASS = 'text-xs text-neutral-300'

/** The mark of the chosen card: a drawn check on a disc at its top right corner. */
export const MARKER_CLASS =
  'absolute -top-2 -right-2 inline-flex size-6 items-center justify-center rounded-full bg-sky-300 text-neutral-950 shadow-[0_0_0_2px_rgb(10_10_10)]'

/** The pay button: the bar's one light control, the whole width, 48 px tall, with a deliberate shape while it works. */
export const PAY_CLASS =
  'mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-neutral-50 px-4 text-base font-semibold text-neutral-950 hover:bg-neutral-200 active:brightness-[0.82] aria-busy:bg-neutral-300 aria-busy:hover:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The words of the pay button, which give a little when it is pressed. */
export const PAY_FACE_CLASS =
  'inline-flex items-center gap-2 motion-safe:group-active:scale-[0.96]'

/** The renewal terms, in plain text under the button: no link inside the sentence. */
export const TERMS_CLASS = 'mt-3 text-xs text-neutral-300'

/** The line that says what the payment did: a live region that only a screen reader reads, since the button's own words say it to everyone else. */
export const STATUS_CLASS = 'sr-only'

/** The shared shape of a sample card of the key, without its background colour. */
const SAMPLE_CARD_BASE_CLASS =
  'relative flex flex-col gap-1 rounded-xl border border-white/20 p-3 text-neutral-100'

/** A sample card of the key, in the width of its sample's column. */
const SAMPLE_CARD_CLASS = `${SAMPLE_CARD_BASE_CLASS} bg-neutral-900`

/** A sample card under the pointer. */
export const SAMPLE_CARD_HOVER_CLASS = `${SAMPLE_CARD_BASE_CLASS} bg-neutral-800`

/** A sample card that the keyboard is on. */
export const SAMPLE_CARD_FOCUS_CLASS = `${SAMPLE_CARD_CLASS} outline-2 outline-offset-2 outline-white`

/** A sample card that is chosen. */
export const SAMPLE_CARD_CHOSEN_CLASS =
  'relative flex flex-col gap-1 rounded-xl border border-sky-300 bg-sky-300/10 p-3 text-neutral-100'

/** A sample pay button at rest. */
export const SAMPLE_PAY_CLASS =
  'flex min-h-12 items-center justify-center rounded-full bg-neutral-50 px-4 text-base font-semibold text-neutral-950'

/** A sample pay button while the payment runs: dim, with its words changed. */
export const SAMPLE_PAY_BUSY_CLASS =
  'flex min-h-12 items-center justify-center gap-2 rounded-full bg-neutral-300 px-4 text-base font-semibold text-neutral-950'
