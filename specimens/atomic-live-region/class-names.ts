/**
 * The Tailwind classes of the atomic live region specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The row of buttons above the regions. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-2'

/** A button: 44 px tall, with the ring of the site's controls on focus. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The two regions, side by side from the medium width. */
export const REGIONS_CLASS = 'grid gap-4 md:grid-cols-2'

/** One region's card: its setting, the live region itself and the strip of what a screen reader says. */
export const CARD_CLASS =
  'flex min-w-0 flex-col gap-3 rounded-lg border border-white/10 bg-neutral-900 p-3'

/** The name of the setting at the top of a card. */
export const SETTING_CLASS = 'font-mono text-[13px] leading-5 text-sky-200'

/** The live region itself: the words a screen reader watches. It keeps room for four chat lines. */
export const REGION_CLASS =
  'flex min-h-28 flex-col gap-1 rounded-md border border-white/15 bg-neutral-950 p-3 text-sm text-neutral-50'

/** One part of the region. */
export const PART_CLASS = 'flex flex-wrap gap-x-2'

/** The value of a part, which is the node that changes. */
export const VALUE_CLASS = 'font-semibold text-amber-200'

/** The strip of what a screen reader says. It keeps room for four lines. */
export const SPOKEN_CLASS =
  'min-h-28 rounded-md border border-sky-300/40 bg-sky-950/60 px-3 py-2 text-sm text-neutral-50'

/** The numbered list of announcements. */
export const SPOKEN_LIST_CLASS =
  'list-decimal pl-6 font-mono text-[13px] leading-5 text-neutral-50'

/** The words under a card that say what the setting does. */
export const NOTE_CLASS = 'text-sm text-neutral-300'

/** The pinned samples of the state key: a small region and what is said. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/** One line of a sample. */
export const SAMPLE_LINE_CLASS =
  'rounded border border-white/15 bg-neutral-950 px-2 py-1 font-mono'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[0.6875rem] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
