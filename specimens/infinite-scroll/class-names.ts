/**
 * The Tailwind classes of the infinite scroll specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The ring the keyboard's focus draws on every control: a white outline that stands off its edge. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** A button: 44 px tall, answered by hover, press and the keyboard's ring. */
export const BUTTON_CLASS = `inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/50 hover:bg-white/10 active:brightness-[0.82] ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The shape of a sample of a button, which a pinned state gives its paint. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-medium text-neutral-50'

/** The page of the fake application: the list's column, then the state key at the page's whole width. */
export const PAGE_CLASS =
  'flex w-full flex-col gap-5 px-4 py-5 text-neutral-100 md:px-6'

/** The column the list stands in, at the reading width. */
export const COLUMN_CLASS = 'flex w-full max-w-2xl flex-col gap-4'

/** The search field: 44 px tall. */
export const FIELD_CLASS = `h-11 w-full rounded-md border border-white/30 bg-neutral-900 px-3 text-base text-neutral-50 placeholder:text-neutral-400 ${FOCUS_RING_CLASS}`

/** The box of the demo controls, which are no part of the pattern: they make the states happen on request. */
export const DEMO_BOX_CLASS =
  'flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-white/25 p-3'

/** A switch of the demo controls: a label around a native check box, 44 px tall. */
export const SWITCH_LABEL_CLASS = `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white`

/** The check box inside a switch label: large enough to press. */
export const SWITCH_BOX_CLASS = 'size-5 accent-amber-400'

/** The status panel: the state's name and the live region. It keeps room for the longest sentence. */
export const STATUS_PANEL_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 text-sm'

/** The scroller that holds the list: a focusable, named region of fixed height. */
export const SCROLLER_CLASS = `h-[24rem] overflow-y-auto overscroll-contain rounded-lg border border-white/15 bg-neutral-900/50 ${FOCUS_RING_CLASS}`

/** The list of notes. */
export const LIST_CLASS = 'flex flex-col'

/**
 * One note: a row of 56 px at least, with a hairline between rows, and the white ring when the keyboard's focus is on it.
 * It carries no `outline-none`: in Tailwind 4 that utility sets `--tw-outline-style: none`, which `outline-2` reads for its
 * style, so the first new note after a keyboard's Load more drew no ring at all (issue #627).
 */
export const ROW_CLASS =
  'flex min-h-14 items-center justify-between gap-3 border-b border-white/10 px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white'

/** The title of a note. */
export const ROW_TITLE_CLASS = 'min-w-0 break-words text-base text-neutral-50'

/** The kind of a note: a small tag, with its word, so colour is never the only mark. */
export const KIND_TAG_CLASS =
  'shrink-0 rounded border border-white/20 px-2 py-0.5 text-xs text-neutral-200'

/** The row that stands for the list's current end: a loading row, an error, a Load more button, the end line. */
export const TAIL_CLASS =
  'flex min-h-16 flex-col items-center justify-center gap-2 px-3 py-3 text-center text-sm text-neutral-200'

/** A pulsing placeholder row, which keeps the room that the next notes will take. */
export const SKELETON_ROW_CLASS =
  'mx-3 my-2 h-10 rounded-md bg-white/10 motion-safe:animate-pulse'

/** The error panel at the end of the list. */
export const ERROR_CLASS =
  'flex min-h-16 flex-col items-center justify-center gap-2 border-t border-red-400/40 bg-red-950/30 px-3 py-3 text-center text-sm text-red-100'

/** The page's footer, which stays outside the scroller so that a reader always reaches it. */
export const FOOTER_CLASS = `flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-neutral-900 px-3 py-3 text-sm text-neutral-200 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`

/** A link of the footer: 44 px tall. */
export const FOOTER_LINK_CLASS = `inline-flex min-h-11 min-w-11 items-center rounded-md px-2 text-neutral-50 underline underline-offset-4 hover:bg-white/10 active:brightness-[0.82] ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`
