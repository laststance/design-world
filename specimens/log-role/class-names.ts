/**
 * The Tailwind classes of the log role specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The panel that names the log's state and the last sentence. It keeps room for the longest line. */
export const STATUS_PANEL_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The row of buttons above the log. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-2'

/** A button: 44 px tall, with the ring of the site's controls on focus. */
export const CONTROL_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The box that holds the log and the words that stand in it while it is empty. */
export const LOG_BOX_CLASS = 'relative'

/**
 * The log itself: a fixed height, so that lines scroll inside it. It takes the focus (a Tab stop), so that a keyboard
 * reader can scroll it with the arrow keys, and shows the ring of the site's controls.
 */
export const LOG_CLASS =
  'h-44 overflow-y-auto rounded-lg border border-white/15 bg-neutral-950 p-2 font-mono text-[13px] leading-5 text-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** One line of the log: its number, then its words. A line the last press added has a bar at its left and a word. */
export const LINE_CLASS =
  'flex gap-2 border-l-4 border-transparent px-2 py-0.5 data-[new=true]:border-sky-300 data-[new=true]:bg-sky-950'

/** The number of a line. */
export const LINE_NUMBER_CLASS = 'w-8 shrink-0 text-right text-neutral-400'

/** The small word at the end of a line that the last press added. */
export const NEW_TAG_CLASS =
  'ml-auto shrink-0 self-start rounded-full border border-sky-300/60 px-2 text-xs text-sky-200'

/** The words that stand over the empty log. */
export const EMPTY_NOTE_CLASS =
  'pointer-events-none absolute inset-0 grid place-items-center px-4 text-center text-sm text-neutral-300'

/** The row under the log: the button that jumps to the newest line. */
export const JUMP_ROW_CLASS = 'mt-2 flex min-h-11 flex-wrap items-center gap-2'

/** The strip with the words a screen reader says: it keeps room for a few lines. */
export const ANNOUNCEMENT_CLASS =
  'grid min-h-24 content-start gap-1 rounded-md border border-sky-300/40 bg-sky-950/60 px-3 py-2 text-sm text-neutral-50'

/** The lines read aloud, as a numbered list. */
export const SPOKEN_LIST_CLASS =
  'list-decimal pl-6 font-mono text-[13px] leading-5 text-neutral-50'

/** The pairs of the report: a name and its value, wrapping where a long value needs it. */
export const REPORT_LIST_CLASS =
  'grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm'

/** The pinned samples of the state key: a small log, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/** One line of a sample. */
export const SAMPLE_LINE_CLASS =
  'flex h-6 items-center border-l-4 border-transparent bg-neutral-950 px-2 font-mono data-[new=true]:border-sky-300 data-[new=true]:bg-sky-950'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[0.6875rem] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
