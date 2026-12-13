/**
 * The Tailwind classes of the Search field specimen whose field grows across the header: the header and its tabs, the
 * pill that becomes a bar, the results under it and the pinned looks of the key of states. Only that specimen loads
 * this file, so a build that shows none of it holds no rule of these classes. A Tailwind class has to appear whole in a
 * source file, so each state's classes are written out in full. Every movement sits behind `motion-safe:` and every hover
 * behind `hover:`, which Tailwind answers only for a pointer that hovers.
 */

/** The page: the header, the page under it and the key. */
export const PAGE_CLASS = 'flex flex-col gap-4 p-3 md:p-4'

/** The header: a strip as high as its pill and its padding, which the growing field covers. */
export const HEADER_CLASS =
  'relative flex h-16 items-center rounded-xl border border-white/10 bg-neutral-900 px-3'

/** The row of tabs. */
export const TAB_ROW_CLASS = 'flex items-center gap-1'

/** One tab: 40 px with a mouse, 44 px under a finger, with a bar under the current one. */
export const TAB_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 min-w-11 items-center justify-center gap-1 rounded-md px-3 text-sm font-medium text-neutral-300 hover:bg-white/10 hover:text-neutral-50 active:brightness-[0.82] aria-[current=page]:text-neutral-50 aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-sky-300 aria-[current=page]:after:content-[""] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/**
 * The box the pill and the bar share: it is anchored at the header's right and it is the one thing that grows, leftwards.
 * It is 44 px wide on a phone and 220 px from 640 px up while collapsed, and the header's width less its sides once
 * grown. The grow runs only where motion is welcome; otherwise it is at once.
 */
export const SEARCH_BOX_CLASS =
  'absolute inset-y-2 right-3 w-11 rounded-full bg-neutral-800 sm:w-55 data-open:w-[calc(100%-1.5rem)] data-open:bg-neutral-100 data-open:shadow-[0_8px_24px_rgb(0_0_0/0.5)] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-white motion-safe:transition-[width,background-color,box-shadow] motion-safe:duration-200 motion-safe:ease-out'

/**
 * The box's width is this specimen's subject (`DESIGN.md`, "Specimens: feedback, motion and states", "A movement is
 * drawn by the graphics processor"): a search field that grows is the thing shown, and the bar inside must be laid out
 * at each width so that its words and its close button stay in their places. The mark goes on the box, in this file,
 * where the transition is written.
 */
export const SEARCH_BOX_SUBJECT = { 'data-layout-motion': 'width' } as const

/** The collapsed pill: a button the whole size of its box. */
export const PILL_CLASS =
  'flex h-full w-full items-center justify-center gap-2 rounded-full px-3 text-sm text-neutral-200 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color] sm:justify-start'

/** The words on the pill: hidden from sight on a phone, where the pill is an icon. */
export const PILL_WORD_CLASS = 'max-sm:sr-only'

/** The grown bar: a form the whole size of its box. */
export const BAR_CLASS = 'flex h-full w-full items-center gap-1 pr-1 pl-3'

/** The magnifier at the bar's left, drawn in the bar's dark text. */
export const BAR_ICON_CLASS = 'size-5 shrink-0 text-neutral-700'

/** The field of the grown bar: no border of its own, since the bar is the surface. */
export const BAR_INPUT_CLASS =
  'h-full min-w-0 flex-1 bg-transparent px-2 text-base text-neutral-950 placeholder:text-neutral-600 focus-visible:outline-0 [&::-webkit-search-cancel-button]:appearance-none'

/** The Close button of the bar: a 44 px square that a phone, which has no Escape, needs. */
export const BAR_CLOSE_CLASS =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-neutral-800 hover:bg-neutral-950/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-950 motion-safe:transition-[filter,background-color]'

/** The panel of results that hangs under the bar. */
export const RESULTS_CLASS =
  'absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-neutral-300 bg-neutral-100 text-neutral-950 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/** One result: a button over the panel's whole width, with its section at the right, shaded when the arrows made it current. */
export const RESULT_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-[46px] w-full items-center justify-between gap-3 px-4 text-left text-sm text-neutral-950 hover:bg-neutral-950/10 data-current:bg-neutral-950/15 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 motion-safe:transition-[filter,background-color]'

/** The section of a result. */
export const RESULT_SECTION_CLASS = 'text-xs text-neutral-700'

/** The words of the panel when nothing matched. */
export const NO_RESULT_CLASS = 'px-4 py-3 text-sm text-neutral-800'

/** The page under the header: its heading and the made-up lines. */
export const BODY_CLASS = 'flex flex-col gap-3 px-1'

/** The line that says what the last press opened (a live region). */
export const STATUS_CLASS = 'min-h-5 text-sm text-neutral-200'

/** A made-up line of the page under the header: a bar, never words. */
export const BODY_LINE_CLASS = 'h-3 rounded-full bg-white/10'

/** A sample header strip of the key. */
export const SAMPLE_STRIP_CLASS =
  'relative flex h-16 items-center overflow-hidden rounded-xl border border-white/10 bg-neutral-900 px-3 text-sm text-neutral-300'

/** The sample pill, collapsed. */
export const SAMPLE_PILL_CLASS =
  'ml-auto flex h-11 w-36 items-center gap-2 rounded-full bg-neutral-800 px-3 text-sm text-neutral-200'

/** The sample bar, grown over the whole strip. */
export const SAMPLE_BAR_CLASS =
  'absolute inset-y-2 right-3 left-3 flex items-center gap-2 rounded-full bg-neutral-100 px-3 text-sm text-neutral-950 shadow-[0_8px_24px_rgb(0_0_0/0.5)]'

/** The sample bar's caret: a thin line where the reader types. */
export const SAMPLE_CARET_CLASS = 'inline-block h-4 w-px bg-neutral-950'

/** The sample result panel of the key. */
export const SAMPLE_RESULTS_CLASS =
  'mt-1 rounded-xl border border-neutral-300 bg-neutral-100 px-4 py-2 text-sm text-neutral-950'
