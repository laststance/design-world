/**
 * The Tailwind classes of the download demo specimen (Download with a demo loop). Only that specimen loads this file, so
 * a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real control, and once pinned as plain classes on a sample of the state key, because a Tailwind
 * class has to appear whole in a source file.
 */

/** The page: the words and the demo side by side from 1024 px, one above the other below it. */
export const PAGE_CLASS =
  'grid items-center gap-8 px-4 py-8 lg:grid-cols-2 lg:gap-12 lg:px-8 lg:py-10'

/** The column of words: the product's mark, the headline, the sentence and the manual link. */
export const WORDS_CLASS = 'flex min-w-0 flex-col items-start gap-3'

/** The headline of the page. */
export const HEADLINE_CLASS =
  'text-3xl font-semibold tracking-tight text-neutral-50 text-balance md:text-4xl'

/** The sentence that says what happens next. */
export const SENTENCE_CLASS = 'max-w-md text-base text-neutral-300 text-pretty'

/**
 * The manual link: a row 44 px high on a line of its own, never inside the sentence. The press darkens it and its words
 * give a little inside, which is why the words sit in a span of their own.
 */
export const LINK_CLASS =
  'group -mx-3 inline-flex min-h-11 items-center rounded-lg px-3 text-base font-medium text-neutral-50 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The words of the manual link: underlined, and giving a little under the press where motion is welcome. */
export const LINK_WORDS_CLASS =
  'underline decoration-1 underline-offset-4 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** The line that says the file starts again once the manual link is pressed. */
export const NOTE_CLASS = 'min-h-6 text-sm text-emerald-200'

/** The figure that holds the demo and what is written about it. */
export const FIGURE_CLASS = 'flex min-w-0 flex-col gap-3'

/** The demo's window: a drawn app, never the real one. */
export const WINDOW_CLASS =
  'overflow-hidden rounded-xl border border-white/10 bg-neutral-900 shadow-xl shadow-black/50'

/** The window's title bar. */
export const TITLE_BAR_CLASS =
  'flex items-center gap-1.5 border-b border-white/10 bg-neutral-800 px-3 py-2'

/** One dot of the title bar. */
export const BAR_DOT_CLASS = 'size-2 rounded-full bg-white/25'

/** The window's title. */
export const BAR_TITLE_CLASS = 'ml-2 text-xs text-neutral-300'

/** The body of the window: one height for every scene, so that nothing under the demo moves as the scenes change. */
export const BODY_CLASS =
  'flex h-60 flex-col gap-3 p-3 font-mono text-[0.8125rem] leading-6 text-neutral-100'

/** The box that holds the request being typed. */
export const ASK_BOX_CLASS =
  'rounded-lg border border-white/20 bg-neutral-950 px-3 py-2'

/** The small label above the request. */
export const ASK_LABEL_CLASS = 'text-xs text-neutral-400'

/** The caret that stands after the typed letters. */
export const CARET_CLASS =
  'ml-px inline-block h-4 w-0.5 translate-y-0.5 align-top bg-neutral-100'

/** One line of the agent's answer. */
export const ANSWER_LINE_CLASS = 'flex items-center gap-2 text-neutral-200'

/** The dot before a line of the answer. */
export const ANSWER_DOT_CLASS = 'size-1.5 shrink-0 rounded-full bg-emerald-300'

/** One line of the change. The sign stands in its own column, so that the colour is never the only mark. */
export const DIFF_LINE_CLASS = 'flex gap-2 rounded px-2'

/** A removed line of the change. */
export const DIFF_REMOVED_CLASS = 'bg-rose-400/10 text-rose-200'

/** An added line of the change. */
export const DIFF_ADDED_CLASS = 'bg-emerald-400/10 text-emerald-200'

/** The bar of the demo's last scene, where the change waits for an answer. */
export const APPROVAL_BAR_CLASS =
  'mt-auto flex items-center justify-between gap-2 rounded-lg bg-neutral-800 px-3 py-2'

/** The choice of the approval bar that the demo takes: a drawn button, never a control. */
export const DRAWN_APPLY_CLASS =
  'rounded-md bg-emerald-300 px-3 py-1 text-xs font-semibold text-emerald-950'

/** The same drawn button while the demo presses it. */
export const DRAWN_APPLY_PRESSED_CLASS = 'brightness-[.82]'

/** The choice of the approval bar that the demo leaves. */
export const DRAWN_SKIP_CLASS =
  'rounded-md border border-white/20 px-3 py-1 text-xs text-neutral-200'

/** The caption under the window: what the demo is, for a reader who does not see it. */
export const CAPTION_CLASS = 'text-sm text-neutral-300 text-pretty'

/** The row under the caption: the control beside the dots that show which scene is on. */
export const CONTROL_ROW_CLASS = 'flex flex-wrap items-center gap-4'

/**
 * The control that pauses and plays the loop: a button with a width of its own, so that it keeps its size while its
 * words change, 44 px tall.
 */
export const TOGGLE_CLASS =
  'group inline-flex h-11 min-w-44 cursor-pointer select-none items-center justify-center rounded-lg border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The words of the control: they give a little under the press where motion is welcome. */
export const TOGGLE_WORDS_CLASS =
  'motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** The row of dots that says which scene is on: a picture. */
export const DOTS_CLASS = 'flex items-center gap-1.5'

/** One dot of the row, for a scene that is not on. */
export const DOT_CLASS = 'size-2 rounded-full bg-white/25'

/** One dot of the row, for the scene that is on. */
export const DOT_ON_CLASS = 'size-2 rounded-full bg-neutral-100'

/** A control on a sample of the state key: the shape of the real one, as wide as the sample's column and wrapping its words, for looking at. */
export const SAMPLE_TOGGLE_CLASS =
  'inline-flex min-h-11 w-full select-none items-center justify-center rounded-lg border border-white/20 px-3 py-2 text-center text-sm font-medium text-neutral-100'

/** The pinned look of each state of the control, for the samples of the state key. */
export const PINNED_TOGGLE_CLASS = {
  rest: 'bg-white/5',
  hover: 'bg-white/10',
  focus: 'bg-white/5 outline-2 outline-offset-2 outline-white',
  press: 'bg-white/5 brightness-[.82]',
} as const
