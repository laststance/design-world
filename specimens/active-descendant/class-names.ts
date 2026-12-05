/**
 * The Tailwind classes of the active descendant specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the list's state (the highlighted option, the chosen one, the closed one) is read from a `data-`
 * attribute, written once: the samples of the state key carry the same attributes.
 */

/** The label of the field. */
export const FIELD_LABEL_CLASS =
  'mb-1 block text-sm font-medium text-neutral-200'

/** The text field: 44 px tall, with the ring of the site's controls on focus. */
export const FIELD_INPUT_CLASS =
  'h-11 w-full rounded-md border border-white/25 bg-neutral-950 px-3 text-base text-neutral-50 placeholder:text-neutral-400 hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The box the list shows in. It keeps its height while the list is closed, so that nothing under it moves. */
export const LIST_BOX_CLASS =
  'mt-2 flex h-56 flex-col overflow-hidden rounded-md border border-white/15 bg-neutral-900'

/** The text that stands where the list is while it is closed, or has no options. */
export const LIST_NOTE_CLASS = 'p-3 text-sm text-neutral-300'

/** The list itself: it scrolls inside the box, so that the highlighted option has to be scrolled into view. */
export const LIST_CLASS = 'min-h-0 flex-1 overflow-y-auto py-1'

/**
 * One option: 44 px tall. The highlight is drawn by the page, since the browser draws none for an option that never has
 * the focus: a ring inside the row, a bar at its left and bold words. A closed option is dashed and dim, and a chosen
 * one carries a check mark.
 */
export const OPTION_CLASS =
  'relative flex min-h-11 cursor-pointer items-center gap-2 border-l-4 border-transparent px-3 py-2 text-sm text-neutral-100 select-none hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white data-[active=true]:border-sky-300 data-[active=true]:bg-sky-950 data-[active=true]:font-semibold data-[active=true]:outline-2 data-[active=true]:-outline-offset-2 data-[active=true]:outline-sky-300 data-[closed=true]:border-dashed data-[closed=true]:text-neutral-400 motion-safe:transition-colors motion-safe:duration-150'

/** The small word beside a closed option. */
export const CLOSED_BADGE_CLASS =
  'ml-auto rounded-full border border-dashed border-white/30 px-2 text-xs text-neutral-300'

/** The panel that names the list's state and the last sentence. It keeps room for the longest line. */
export const STATUS_PANEL_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The grid of the layout: the list beside the report from 1024 px. */
export const LAYOUT_CLASS = 'grid gap-5 lg:grid-cols-2'

/** The panel of the report: what the field holds and what a screen reader says. */
export const REPORT_CLASS =
  'grid gap-3 rounded-lg border border-white/10 bg-neutral-900/60 p-4'

/** The pairs of the report: a name and its value, wrapping where a long id needs it. */
export const REPORT_LIST_CLASS =
  'grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm'

/** A name of the report. */
export const REPORT_NAME_CLASS = 'text-neutral-300'

/** A value of the report: monospaced, so that an id reads as an id. */
export const REPORT_VALUE_CLASS =
  'font-mono text-neutral-50 [overflow-wrap:anywhere]'

/** The strip with the words a screen reader says: a quote that keeps room for a long sentence. */
export const ANNOUNCEMENT_CLASS =
  'min-h-14 rounded-md border border-sky-300/40 bg-sky-950/60 px-3 py-2 text-base text-neutral-50'

/** The pinned samples of the state key: a small field and a few rows, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/** The field of a sample. */
export const SAMPLE_FIELD_CLASS =
  'flex h-8 items-center justify-between rounded border border-white/25 bg-neutral-950 px-2'

/** A row of a sample: the look of an option, held in one state by its attributes. */
export const SAMPLE_ROW_CLASS =
  'flex h-7 items-center gap-1 border-l-4 border-transparent px-2 data-[active=true]:border-sky-300 data-[active=true]:bg-sky-950 data-[active=true]:font-semibold data-[active=true]:outline-2 data-[active=true]:-outline-offset-2 data-[active=true]:outline-sky-300 data-[closed=true]:border-dashed data-[closed=true]:text-neutral-400'

/** The line of an attribute under a sample. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[0.6875rem] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
