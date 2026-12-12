import { FOOT_FADE_ON_NEUTRAL_950_CLASS } from '../shared/foot-fade-class-names.ts'

/**
 * The Tailwind classes of the feed specimen. Only that specimen loads this file, so a build that shows none of it holds
 * no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The panel that names the feed's state and the last sentence. It keeps room for the longest line. */
export const STATUS_PANEL_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The strip with the words a screen reader says: it keeps room for a long sentence. */
export const ANNOUNCEMENT_CLASS =
  'min-h-20 rounded-md border border-sky-300/40 bg-sky-950/60 px-3 py-2 text-base text-neutral-50 sm:min-h-14'

/** The grid of the layout: the feed beside its report from 1024 px. */
export const LAYOUT_CLASS =
  'grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]'

/**
 * The box the feed scrolls in: a fixed height, so that the report and the buttons stay where they are, and excluded
 * from the outer main scroller's scroll anchoring so clamping the inner scroll position on reset never scrolls the page.
 */
export const SCROLLER_CLASS = `h-[26rem] overflow-y-auto [overflow-anchor:none] rounded-2xl border border-white/15 bg-neutral-900/40 p-2 ${FOOT_FADE_ON_NEUTRAL_950_CLASS}`

/** The feed itself: a column of articles. */
export const FEED_CLASS = 'grid gap-2'

/**
 * One article: a card that takes the focus (a Tab stop, and the target of Page Down and Page Up), with the ring of the
 * site's controls. A focused article also gets a bar at its left, so the mark is not only a thin line.
 */
export const ARTICLE_CLASS =
  'grid gap-1 rounded-md border border-l-4 border-white/15 border-l-white/15 bg-neutral-950 p-3 hover:border-white/40 focus-visible:border-l-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The title of an article. */
export const ARTICLE_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The first lines of an article. */
export const ARTICLE_SUMMARY_CLASS = 'text-sm text-neutral-300'

/** The line under an article that shows the two attributes it carries, so that the reader sees them. */
export const ARTICLE_ATTRIBUTES_CLASS =
  'font-mono text-xs text-neutral-300 [overflow-wrap:anywhere]'

/** The placeholder rows that stand under the articles while more load. */
export const SKELETON_ROW_CLASS =
  'mt-2 h-16 rounded-md bg-white/10 motion-safe:animate-pulse'

/** The note at the end of the feed. */
export const END_NOTE_CLASS = 'p-3 text-center text-sm text-neutral-300'

/** The row of controls under the feed. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-2'

/**
 * A button under the feed: 44 px tall, and dashed and dim while it has nothing to do (it stays in the tab order).
 */
export const CONTROL_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:brightness-[0.82] aria-disabled:border-dashed aria-disabled:border-white/15 aria-disabled:text-neutral-400 aria-disabled:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The check box row above the feed: a label 44 px tall that holds the box. The label is what a reader sees light up
 * and sink under a mouse (the box itself is the browser's), so it takes a hover, a press and the ease, and a ticked
 * one (`has-checked`) a lighter pair of its own.
 */
export const CHECK_LABEL_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-white/20 bg-neutral-900 px-3 text-sm text-neutral-100 hover:bg-neutral-800 active:bg-neutral-950 active:brightness-[0.82] has-checked:border-sky-300 has-checked:bg-sky-950 has-checked:hover:bg-sky-900 has-checked:active:bg-sky-950 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The failure message beside Retry. */
export const ERROR_NOTE_CLASS = 'text-sm font-medium text-rose-200'

/** The panel of the report: what the feed holds. */
export const REPORT_CLASS =
  'grid gap-3 rounded-lg border border-white/10 bg-neutral-900/60 p-4 lg:sticky lg:top-4'

/** The pairs of the report: a name and its value, wrapping where a long value needs it. */
export const REPORT_LIST_CLASS =
  'grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm'

/** A name of the report. */
export const REPORT_NAME_CLASS = 'text-neutral-300'

/** A value of the report: monospaced, so that an attribute value reads as one. */
export const REPORT_VALUE_CLASS =
  'font-mono text-neutral-50 [overflow-wrap:anywhere]'

/** The pinned samples of the state key: a small feed, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/** One article row of a sample. */
export const SAMPLE_ROW_CLASS =
  'flex h-7 items-center border-l-4 border-l-white/15 border border-white/15 px-2 data-[focused=true]:border-l-sky-300 data-[focused=true]:outline-2 data-[focused=true]:-outline-offset-2 data-[focused=true]:outline-white'

/** A placeholder row of a sample: a loading row. */
export const SAMPLE_PLACEHOLDER_CLASS = 'h-5 rounded bg-white/10'

/** The line under a sample: the attribute that tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[13px] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
