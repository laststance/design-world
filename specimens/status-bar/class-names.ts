/**
 * The Tailwind classes of the Engine and resource status bar specimen: the page, its controls, the table of services,
 * the bar and the pinned looks of the state key. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes. A Tailwind class has to appear whole in a source file, so each state's classes are
 * written out in full. Every movement sits behind `motion-safe:` and every hover behind `hover:`, which Tailwind answers
 * only for a pointer that hovers.
 */

/** The page above the bar: the title, the controls and the table. */
export const PAGE_CLASS = 'flex flex-1 flex-col gap-4 p-3 md:p-4'

/** The page's one headline. */
export const TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The row of the engine button and the filter. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-x-4 gap-y-2'

/** A button of the page: 40px with a mouse, 44px under a finger, pressed darker. */
export const BUTTON_CLASS =
  'group/button inline-flex h-10 any-pointer-coarse:h-11 min-w-20 items-center justify-center rounded-md border border-white/20 bg-neutral-800 px-3 text-sm font-medium text-neutral-50 hover:bg-neutral-700 active:brightness-[0.82] data-disabled:cursor-not-allowed data-disabled:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The words of a button, which give a little while it is pressed. */
export const BUTTON_WORDS_CLASS =
  'motion-safe:transition-transform group-active/button:scale-[0.96]'

/** The label of the filter switch: 44px high, so that a press anywhere on it lands. */
export const SWITCH_LABEL_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-neutral-50'

/** The switch's track: lit white while it is on, and ringed while the keyboard is on it. */
export const SWITCH_TRACK_CLASS =
  'relative inline-flex h-7 w-12 shrink-0 cursor-pointer after:absolute after:-inset-x-1 after:-inset-y-2.5 items-center rounded-full border border-white/30 bg-white/10 p-0.5 hover:border-white/60 hover:bg-white/20 active:brightness-[0.82] data-checked:border-white data-checked:bg-white data-checked:hover:bg-neutral-200 data-checked:active:bg-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The switch's thumb, which moves to the right while the switch is on. */
export const SWITCH_THUMB_CLASS =
  'block size-5 rounded-full bg-neutral-200 data-checked:translate-x-5 data-checked:bg-neutral-950 motion-safe:transition-transform motion-safe:duration-150'

/** The sentence that says why the buttons are off. */
export const NOTE_CLASS = 'text-sm text-neutral-300'

/** The table of services. */
export const TABLE_CLASS = 'w-full min-w-0 border-collapse text-sm'

/** A heading cell of the table. */
export const HEAD_CELL_CLASS =
  'px-2 py-2 text-left text-xs font-semibold text-neutral-300'

/** A row of the table, lit under the pointer. */
export const ROW_CLASS = 'border-t border-white/10 hover:bg-white/5'

/** A cell of the table. */
export const CELL_CLASS = 'px-2 py-1.5 text-left align-middle'

/** A column that a phone leaves out. */
export const WIDE_CELL_CLASS = 'max-sm:hidden'

/** A figure of the table, with every digit one width, and kept on one line: a reading never parts a figure from its unit ("40 / GB"). */
export const FIGURE_CLASS =
  'font-mono leading-none tabular-nums whitespace-nowrap'

/**
 * The room the page keeps at its foot for what a press takes away above it: the rows that Only show running leaves out,
 * each as tall as a row (a 40px button, 44px under a finger, its cell's 6px above and below and its top rule), less the
 * row that says no service is running when it stands in their place ({@link EMPTY_ROW_HEIGHT}). A page that got
 * shorter pulled a reader at its end up 36 to 73px under the pressed control (#657).
 */
export const HELD_ROWS_CLASS =
  '[--row-height:calc(2.5rem+0.75rem+1px)] any-pointer-coarse:[--row-height:calc(2.75rem+0.75rem+1px)]'

/** The height of the row that says no service is running: its 16px above and below and one line of small text. */
export const EMPTY_ROW_HEIGHT = 'calc(2rem + 1.25rem)'

/** The row that says no service is running. */
export const EMPTY_CLASS = 'px-2 py-4 text-sm text-neutral-300'

/** The status of a service: the dot and the word side by side. */
export const STATUS_CELL_CLASS = 'inline-flex items-center gap-2'

/** The dot of an engine that runs, or a service that does: filled. */
export const DOT_ON_CLASS = 'size-2.5 shrink-0 rounded-full bg-emerald-400'

/** The dot of an engine on its way up: a ring with a light centre. */
export const DOT_STARTING_CLASS =
  'size-2.5 shrink-0 rounded-full border-2 border-amber-300 bg-amber-300/30'

/** The dot of an engine or a service that is stopped: a plain ring. */
export const DOT_OFF_CLASS =
  'size-2.5 shrink-0 rounded-full border-2 border-neutral-400'

/** The bar under the table: it only reports, so it holds no control. It wraps onto a second line on a phone. */
export const BAR_CLASS =
  'sticky bottom-0 mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/15 bg-neutral-900 px-3 py-2 text-xs text-neutral-100'

/** The engine's words, with their dot. */
export const BAR_ENGINE_CLASS = 'flex items-center gap-2 font-semibold'

/** The figures of the bar. */
export const BAR_FIGURES_CLASS = 'flex flex-wrap gap-x-4 gap-y-1'

/** The name of a figure, before its value. */
export const FIGURE_NAME_CLASS = 'text-neutral-300'

/** The word that says the memory is high, with its mark, in the bar and in a sample of the key. */
export const HIGH_CLASS = 'font-semibold text-amber-300'

/** The small warning triangle before the word High, drawn with borders so that no character stands in for it. */
export const HIGH_MARK_CLASS =
  'relative top-1 mr-1 inline-block size-0 align-top border-x-4 border-b-8 border-x-transparent border-b-current'

/** The version at the bar's far end. */
export const BAR_VERSION_CLASS = 'ml-auto font-mono text-neutral-300'

/** A sample of the key: a bar held in a state, in its own box. */
export const SAMPLE_BAR_CLASS =
  'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-sm border border-white/15 bg-neutral-900 px-2 py-2 text-xs text-neutral-100'

/** A sample row of the table, lit as under the pointer. */
export const SAMPLE_ROW_CLASS =
  'flex items-center justify-between gap-2 rounded-sm bg-white/5 px-2 py-2 text-sm text-neutral-50'
