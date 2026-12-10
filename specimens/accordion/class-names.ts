/**
 * The Tailwind classes of the accordion specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The line under the heading that says which panels stand open. It keeps room for two lines. */
export const SUMMARY_CLASS =
  'flex min-h-12 items-center rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 text-sm text-neutral-100'

/** The accordion: a stack of items in one bordered box. */
export const ACCORDION_CLASS =
  'divide-y divide-white/10 overflow-hidden rounded-lg border border-white/15 bg-neutral-900'

/** The heading that wraps a header button, with no margin of its own. */
export const HEADER_CLASS = 'm-0 text-base'

/**
 * A header button: 44 px tall, the whole row is the target. It shows hover, press, the ring for the keyboard and a
 * switched-off look. The chevron turns when its panel is open.
 */
export const TRIGGER_CLASS =
  'group flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-4 py-2 text-left text-sm font-medium text-neutral-50 hover:bg-white/10 active:bg-neutral-950 data-disabled:cursor-not-allowed data-disabled:text-neutral-400 data-disabled:hover:bg-transparent data-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out'

/** The chevron on a header: it turns half a turn while its panel is open. */
export const CHEVRON_CLASS =
  'shrink-0 text-neutral-300 group-data-[panel-open]:rotate-180 group-data-disabled:text-neutral-600 motion-safe:transition-transform motion-safe:duration-200'

/** A panel: its height eases between closed and open only where motion is welcome. */
export const PANEL_CLASS =
  'h-(--accordion-panel-height) overflow-hidden text-sm text-neutral-300 data-ending-style:h-0 data-starting-style:h-0 motion-safe:transition-[height] motion-safe:duration-200'

/** What says that the panel's height is what the accordion shows (`DESIGN.md`, "Specimens: feedback, motion and states"). */
export const PANEL_SUBJECT = { 'data-layout-motion': 'height' } as const

/** The words inside a panel. */
export const PANEL_BODY_CLASS = 'px-4 pt-1 pb-4 leading-relaxed'

/**
 * The list under the accordion that says what each header's button reports. The names take the width of the longest
 * one and each value stands 24px after it, and the box is as wide as the two columns, so that a name and its value read
 * as one row at every width: with the names in a column of all the room left, the values stood at the far edge, about
 * 1000px from their names at 1280 (#588). Where the two do not fit (the stage's 342px), the names take two lines and a
 * value keeps its one.
 */
export const REPORT_LIST_CLASS =
  'grid w-fit max-w-full grid-cols-[minmax(0,max-content)_auto] gap-x-6 gap-y-1 rounded-lg border border-white/10 bg-neutral-900 p-3 text-sm'

/** The value of an `aria-expanded` line, in a monospaced face, on one line: `aria-expanded` never breaks at its hyphen. */
export const REPORT_VALUE_CLASS = 'font-mono whitespace-nowrap text-neutral-50'

/** The pinned samples of the state key: a header row held in one state. */
export const SAMPLE_CLASS =
  'flex h-11 items-center justify-between gap-2 rounded-md border border-white/15 bg-neutral-900 px-3 text-sm font-medium text-neutral-50 data-[state=disabled]:text-neutral-400 data-[state=focus]:outline-2 data-[state=focus]:-outline-offset-2 data-[state=focus]:outline-white data-[state=hover]:bg-white/10 data-[state=press]:bg-neutral-950'

/** The chevron of a sample: turned when the sample is open. */
export const SAMPLE_CHEVRON_CLASS =
  'shrink-0 text-neutral-300 data-[open=true]:rotate-180'

/** The line under a sample: the attribute that tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[13px] text-neutral-300 [overflow-wrap:anywhere]'
