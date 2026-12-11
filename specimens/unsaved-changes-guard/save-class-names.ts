/**
 * The Tailwind classes of the save bar specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real button, and once pinned as plain classes on a sample of the state key, because a Tailwind
 * class has to appear whole in a source file.
 */

/** The page: a column for the application's summary and a column of cards, with room at its end for the bar. */
export const PAGE_CLASS =
  'mx-auto grid w-full max-w-4xl items-start gap-6 px-4 pt-6 pb-44 text-neutral-100 md:grid-cols-[11rem_minmax(0,1fr)] md:px-6'

/** The summary of the application: its icon, its name and a made-up day. */
export const SUMMARY_CLASS = 'grid justify-items-start gap-2'

/** The application's drawn icon. */
export const ICON_CLASS = 'size-14 shrink-0'

/** The application's name, which changes when a save keeps a new one. */
export const APP_NAME_CLASS =
  'text-lg font-semibold text-neutral-50 [overflow-wrap:anywhere]'

/** The column of cards. */
export const CARDS_CLASS = 'grid gap-4'

/** One card of the page. */
export const CARD_CLASS =
  'grid gap-2 rounded-xl border border-white/10 bg-neutral-900 p-4'

/** The title of a card. */
export const CARD_TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The sentence under a card's title. */
export const CARD_TEXT_CLASS = 'text-sm text-neutral-300'

/** The box of a card: 44 px tall, with the ring of the site's controls on focus. */
export const BOX_CLASS =
  'block min-h-11 w-full rounded-lg border border-white/25 bg-neutral-950 px-3 text-base text-neutral-50 placeholder:text-neutral-400 hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-invalid:border-rose-400 disabled:cursor-not-allowed disabled:opacity-60 motion-safe:transition-colors motion-safe:duration-150'

/** The label that holds the test mode's switch: a row 44 px high, lighting under a pointer and darkening under a press. */
export const SWITCH_ROW_CLASS =
  'group/row -mx-2 flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-lg px-2 text-sm font-semibold text-neutral-50 hover:bg-white/5 active:bg-black/30 data-disabled:cursor-not-allowed data-disabled:opacity-60 data-disabled:hover:bg-transparent data-disabled:active:bg-transparent motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out'

/** The switch's track: it turns light when test mode is on, and a stretched `::after` makes its hit area 66 by 46 px. */
export const SWITCH_CLASS =
  'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full after:absolute after:-inset-2.5 border border-white/25 bg-neutral-800 p-0.5 hover:bg-neutral-700 group-hover/row:bg-neutral-700 data-checked:bg-neutral-100 data-checked:hover:bg-white data-checked:group-hover/row:bg-white active:brightness-[.82] group-active/row:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150 motion-safe:ease-out'

/** The switch's thumb: it slides, which moves a transform and not a margin. */
export const THUMB_CLASS =
  'block size-5 rounded-full bg-neutral-100 data-checked:translate-x-5 data-checked:bg-neutral-900 motion-safe:transition-transform motion-safe:duration-150'

/**
 * The strip over the content at the bottom of the window, which blurs what is behind the bar. It is as wide as the bar
 * and a little more (32rem, the bar's 28rem and 1rem on each side), and fades out at both of its ends as well as at its
 * top: a strip that ran the window's whole width turned the samples of the page's key, which lie under its right end,
 * into two smudges (the review of #245, `pr245-dr-103`).
 */
export const BLUR_CLASS =
  'pointer-events-none fixed inset-x-0 bottom-0 z-10 mx-auto h-32 w-full max-w-lg bg-gradient-to-t from-neutral-950/90 to-transparent backdrop-blur-sm [mask-composite:intersect] [mask-image:linear-gradient(to_top,black_45%,transparent),linear-gradient(to_right,transparent,black_20%,black_80%,transparent)] data-hidden:invisible data-hidden:opacity-0 motion-safe:transition-[opacity,visibility] motion-safe:duration-300'

/** The room the bar stands in, at the bottom of the window. It takes no press itself. */
export const BAR_ROOM_CLASS =
  'pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-3'

/**
 * The bar: a dark pill. It rises into place and fades where motion is welcome, and while it is not up it is
 * invisible, so that no keyboard and no screen reader reaches it.
 */
export const BAR_CLASS =
  'pointer-events-auto grid w-full max-w-md rounded-full border border-white/15 bg-neutral-900/95 text-sm text-neutral-50 shadow-[0_12px_32px_rgb(0_0_0/0.55)] data-hidden:pointer-events-none data-hidden:invisible data-hidden:translate-y-4 data-hidden:opacity-0 motion-safe:transition-[opacity,translate,visibility] motion-safe:duration-300 motion-safe:ease-out'

/** One face of the bar: the unsaved face and the saved face stand on one another, and the one that is not shown fades. */
export const BAR_FACE_CLASS =
  'col-start-1 row-start-1 flex min-h-14 items-center gap-2 py-1.5 pr-1.5 pl-4 data-hidden:invisible data-hidden:opacity-0 motion-safe:transition-[opacity,visibility] motion-safe:duration-300'

/** The words on the unsaved face: they take the room that the buttons leave. */
export const BAR_WORDS_CLASS = 'flex min-w-0 flex-1 items-center gap-2'

/** The shape every button of the bar shares: 44 px tall, as wide as its words need and no less than 4rem. */
const BAR_BUTTON_SHAPE_CLASS =
  'inline-flex h-11 min-w-16 shrink-0 cursor-pointer select-none items-center justify-center rounded-full px-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/**
 * Reset: red, the answer that throws the edits away. While a save runs it is dimmed and takes no press: the ground is
 * half as strong and the words stay light (8 to 1), where `opacity-50` dimmed the words too (3 to 1, and a sample of it
 * is no disabled control, so axe reads it). A press darkens its own red, not the lighter red of the hover, which 0.82
 * turned back into rest's (#769).
 */
export const RESET_BUTTON_CLASS = `${BAR_BUTTON_SHAPE_CLASS} bg-red-700 hover:bg-red-600 active:bg-red-700 active:brightness-[.82] data-disabled:cursor-not-allowed data-disabled:bg-red-700/50 data-disabled:text-neutral-200 data-disabled:hover:bg-red-700/50 data-disabled:active:bg-red-700/50 data-disabled:active:brightness-100`

/**
 * Save: green, the answer that keeps them. While a save runs, or the name is empty, it is dimmed and takes no press. A
 * press darkens its own green, as Reset's does its red (#769).
 */
export const SAVE_BUTTON_CLASS = `${BAR_BUTTON_SHAPE_CLASS} bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-700 active:brightness-[.82] data-disabled:cursor-not-allowed data-disabled:bg-emerald-700/50 data-disabled:text-neutral-200 data-disabled:hover:bg-emerald-700/50 data-disabled:active:bg-emerald-700/50 data-disabled:active:brightness-100`

/** The mark in front of the words: a dot for unsaved, a tick for saved. */
export const BAR_MARK_CLASS = 'size-4 shrink-0'

/** A bar as a picture on a sample of the state key: the bar in the flow, as wide as its column. */
export const SAMPLE_BAR_CLASS =
  'grid w-full rounded-full border border-white/15 bg-neutral-900 text-sm text-neutral-50'

/** The face of a sample bar. */
export const SAMPLE_FACE_CLASS =
  'flex min-h-14 items-center gap-2 py-1.5 pr-1.5 pl-4'

/** The pinned look of each button of the bar in each state, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  reset:
    'inline-flex h-11 min-w-16 shrink-0 items-center justify-center rounded-full bg-red-700 px-3 text-sm font-semibold text-white',
  resetFocus:
    'inline-flex h-11 min-w-16 shrink-0 items-center justify-center rounded-full bg-red-700 px-3 text-sm font-semibold text-white outline-2 outline-offset-2 outline-white',
  resetPress:
    'inline-flex h-11 min-w-16 shrink-0 items-center justify-center rounded-full bg-red-700 px-3 text-sm font-semibold text-white brightness-[.82]',
  save: 'inline-flex h-11 min-w-16 shrink-0 items-center justify-center rounded-full bg-emerald-700 px-3 text-sm font-semibold text-white',
  dimmed:
    'inline-flex h-11 min-w-16 shrink-0 items-center justify-center rounded-full bg-emerald-700/50 px-3 text-sm font-semibold text-neutral-200',
  resetDimmed:
    'inline-flex h-11 min-w-16 shrink-0 items-center justify-center rounded-full bg-red-700/50 px-3 text-sm font-semibold text-neutral-200',
} as const

/** The error under the name box. */
export const NAME_ERROR_CLASS = 'flex items-start gap-1.5 text-sm text-rose-300'
