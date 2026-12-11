/**
 * The Tailwind classes of the cognitive load specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`) is written twice on purpose: once behind its own
 * selector on the real control, and once pinned as plain classes on the sample of the state key. A Tailwind class has to
 * appear whole in a source file, so the two cannot be built from one string.
 */

import type { ActionKey } from './parcel-desk.ts'

/**
 * The panel that names the state and says what happened. It keeps room for its longest sentence: four lines on a phone,
 * where a run's result takes four and a press on the next version took the buttons under it 6px up (#657).
 */
export const STATUS_PANEL_CLASS =
  'min-h-30 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-24'

/**
 * The row of the two Try buttons and Reset after them. The Try buttons stay during a run (dashed and dim), so nothing in
 * the row moves. The three stand in one row where it holds them all, and in one column below that (the basis is huge
 * under one row of them, 416px, and 2px): wrapped where they fell, they stood two and one on the phone's page and one
 * and two in its stage, Reset alone on a row or a Try button apart from the other (#580).
 */
export const TOOLBAR_CLASS =
  'flex flex-wrap items-center gap-2 [&>*]:basis-[calc((418px_-_100%)*999)] [&>*]:min-w-max [&>*]:shrink'

/** The side column and the Parcel desk side by side from 1024 px up, one over the other below. */
export const LAYOUT_CLASS =
  'grid gap-4 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:items-start'

/** The column of the task card and the counts, which stays in view beside a long form. */
export const SIDE_COLUMN_CLASS =
  'flex min-w-0 flex-col gap-4 lg:sticky lg:top-4'

/** What every quiet button shares: 44 px tall; dashed and dim when it has nothing to do. Where its words stand is up to the caller. */
const QUIET_BUTTON_BASE =
  'inline-flex h-11 min-w-11 items-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:brightness-[0.82] aria-disabled:border-dashed aria-disabled:border-white/25 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:border-white/25 aria-disabled:hover:bg-transparent aria-disabled:active:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A quiet button: Try, Reset, Back, Skip, with its words in the middle. */
export const QUIET_BUTTON_CLASS = `${QUIET_BUTTON_BASE} justify-center`

/** The main button of a screen: Next, or Place order. It is white, and it stands at the end of the row. */
const MAIN_BUTTON_CLASS =
  'ml-auto inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/30 bg-neutral-100 px-4 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The look of each button of a screen. */
export const ACTION_BUTTON_CLASS: Readonly<Record<ActionKey, string>> = {
  back: QUIET_BUTTON_CLASS,
  skip: QUIET_BUTTON_CLASS,
  next: MAIN_BUTTON_CLASS,
  placeOrder: MAIN_BUTTON_CLASS,
}

/** The task card: the button and, under it, the panel. */
export const TASK_CARD_CLASS =
  'rounded-lg border border-white/10 bg-neutral-900 p-3'

/** The button that opens and closes the task panel: the whole width, the words at one end and the mark at the other. */
export const DISCLOSURE_BUTTON_CLASS = `${QUIET_BUTTON_BASE} w-full justify-between gap-3`

/** The task panel. */
export const TASK_PANEL_CLASS =
  'mt-3 rounded-md border border-white/10 bg-neutral-950 px-3 py-2 text-sm text-neutral-100'

/** The list of the task's four requirements. */
export const TASK_LIST_CLASS = 'flex list-decimal flex-col gap-1 pl-5'

/** The panel of counts: "On screen now". */
export const COUNTER_PANEL_CLASS =
  'rounded-lg border border-white/10 bg-neutral-900 p-3'

/** The four counts, two by two. */
export const COUNTER_LIST_CLASS = 'mt-2 grid grid-cols-2 gap-2'

/** One count: its number over its name. */
export const COUNTER_ITEM_CLASS =
  'flex min-w-0 flex-col-reverse rounded-md border border-white/10 bg-neutral-950 px-2 py-1.5'

/** A count's number. */
export const COUNTER_NUMBER_CLASS =
  'text-xl font-semibold text-neutral-50 tabular-nums'

/** A count's name. */
export const COUNTER_NAME_CLASS = 'text-xs text-neutral-300'

/** The Parcel desk's frame: the made-up app that the reader works in. */
export const FRAME_CLASS =
  'min-w-0 rounded-xl border border-white/15 bg-neutral-900 p-4 sm:p-5'

/** A screen of the Parcel desk: its parts one under another. */
export const SCREEN_CLASS = 'flex min-w-0 flex-col gap-4'

/** The step line of the staged flow. */
export const STEP_LINE_CLASS = 'text-xs font-medium text-neutral-300'

/** A screen's title. It takes the focus when a screen changes, so it shows a ring. */
export const SCREEN_TITLE_CLASS =
  'text-lg font-semibold text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The promo banner. */
export const BANNER_CLASS =
  'rounded-md bg-amber-300 px-3 py-2 text-sm font-semibold text-neutral-950'

/** The fine print. */
export const FINE_PRINT_CLASS = 'text-xs leading-relaxed text-neutral-300'

/** A group of radio buttons or of check boxes. */
export const FIELDSET_CLASS = 'min-w-0 rounded-lg border border-white/10 p-2'

/** A group's legend. */
export const LEGEND_CLASS = 'px-1 text-sm font-semibold text-neutral-50'

/** The small words that help with a question. */
export const HELP_CLASS = 'px-1 pb-1 text-xs text-neutral-300'

/** A single check box, or a text field: a box of its own. */
export const FIELD_BOX_CLASS =
  'flex min-w-0 flex-col gap-1 rounded-lg border border-white/10 p-1'

/** The label of a text field. */
export const FIELD_LABEL_CLASS =
  'px-1 pt-1 text-sm font-semibold text-neutral-50'

/**
 * One row of radio buttons or check boxes: the whole row is the target, 44 px tall at least. The real input is laid
 * over it, and the row shows the ring when the keyboard is on the input.
 */
export const CHOICE_ROW_CLASS =
  'relative flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-1 text-sm text-neutral-100 hover:bg-white/10 has-checked:bg-white/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The real input of a row: invisible, and as big as the row, so that the row is the target. */
export const NATIVE_INPUT_CLASS =
  'peer absolute inset-0 size-full cursor-pointer opacity-0'

/** The drawn circle of a radio button: it fills white, with a dark dot, when the input is checked. */
export const RADIO_MARK_CLASS =
  'pointer-events-none grid size-5 shrink-0 place-items-center rounded-full border border-white/50 bg-neutral-950 after:hidden after:size-2.5 after:rounded-full after:bg-neutral-950 peer-checked:border-white peer-checked:bg-white peer-checked:after:block'

/** The drawn box of a check box: it fills white, with a dark tick, when the input is checked. */
export const CHECK_MARK_CLASS =
  'pointer-events-none grid size-5 shrink-0 place-items-center rounded-sm border border-white/50 bg-neutral-950 after:mb-0.5 after:hidden after:h-2.5 after:w-1.5 after:rotate-45 after:border-r-2 after:border-b-2 after:border-neutral-950 peer-checked:border-white peer-checked:bg-white peer-checked:after:block'

/** The words of a row: the name, and beside it (or under it, in a narrow row) the detail. */
export const OPTION_TEXT_CLASS =
  'flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2'

/** The name of an option. */
export const OPTION_NAME_CLASS = 'font-medium'

/** The detail beside an option's name: a weight, a day and a price. */
export const OPTION_DETAIL_CLASS = 'text-neutral-300'

/** A one-line text field: 44 px tall. */
export const TEXT_INPUT_CLASS =
  'h-11 w-full min-w-0 rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** A text field of several lines. */
export const TEXT_AREA_CLASS =
  'min-h-24 w-full min-w-0 rounded-md border border-white/20 bg-neutral-950 px-3 py-2 text-sm text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The row of buttons at the foot of a screen. */
export const ACTIONS_CLASS =
  'flex flex-wrap items-center gap-2 border-t border-white/10 pt-4'

/** The review list: a row for each question. */
export const REVIEW_LIST_CLASS =
  'divide-y divide-white/10 rounded-lg border border-white/10'

/** One row of the review list: the question, and the answer beside it from 640 px up. */
export const REVIEW_ROW_CLASS =
  'grid gap-x-3 px-3 py-2 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]'

/** A question's name in the review list. */
export const REVIEW_TERM_CLASS = 'text-neutral-300'

/** An answer in the review list: a long note wraps. */
export const REVIEW_ANSWER_CLASS = 'min-w-0 break-words text-neutral-50'

/** The card of one run's result. */
export const RESULT_CARD_CLASS =
  'rounded-lg border border-white/15 bg-neutral-900 p-4'

/** A heading of a card, which takes the focus when the card appears. */
export const CARD_HEADING_CLASS =
  'text-base font-semibold text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The list of what a run measured. */
export const RESULT_LIST_CLASS = 'mt-3 flex flex-col text-sm'

/** One row of that list: the measure and its value, in two columns. */
export const RESULT_ROW_CLASS =
  'grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3 border-t border-white/10 py-1.5 first:border-t-0'

/** The measure of a row. */
export const RESULT_MEASURE_CLASS = 'text-neutral-300'

/** The value of a row. */
export const RESULT_VALUE_CLASS =
  'min-w-0 break-words text-neutral-50 tabular-nums'

/** The comparison: a table and its sentences. */
export const COMPARISON_CLASS =
  'rounded-lg border border-white/15 bg-neutral-900 p-4'

/** The table of the two runs: full width, with the measure in the first column. */
export const TABLE_CLASS = 'mt-3 w-full table-fixed border-collapse text-sm'

/** A column heading. */
export const TABLE_HEAD_CLASS =
  'border-b border-white/15 px-2 py-1 text-left text-xs font-medium text-neutral-300'

/** A row heading, which names a measure. */
export const TABLE_ROW_HEAD_CLASS =
  'border-b border-white/10 px-2 py-2 text-left text-xs font-medium text-neutral-300'

/** One cell: a value. */
export const TABLE_CELL_CLASS =
  'border-b border-white/10 px-2 py-2 align-top break-words text-neutral-100 tabular-nums'

/** The sentences under the table. */
export const COMPARISON_SENTENCE_CLASS = 'mt-3 text-sm text-neutral-100'

/** The pinned look of the main button in each state the pointer and the keyboard make, for the samples of the key. */
export const PINNED_BUTTON_CLASS = {
  hover: 'border-white/30 bg-white text-neutral-950',
  focus:
    'border-white/30 bg-neutral-100 text-neutral-950 outline-2 outline-offset-2 outline-white',
  press: 'border-white/30 bg-neutral-300 text-neutral-950',
  disabled: 'border-dashed border-white/25 bg-transparent text-neutral-400',
} as const

/** The shape of a button in a sample: its shape without its paint, which a pinned state gives whole. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex h-10 min-w-11 items-center justify-center rounded-md border px-4 text-sm font-semibold'

/** A quiet button in a sample, at rest: a small chip with its words. */
export const SAMPLE_CHIP_CLASS =
  'rounded-md border border-white/20 bg-white/5 px-2 py-1.5 text-center font-medium text-neutral-50'

/** A little panel of a sample: a card the size of a thumbnail. */
export const SAMPLE_PANEL_CLASS =
  'flex min-h-20 w-full max-w-[9.5rem] flex-col justify-center gap-1.5 rounded-lg border border-white/15 bg-neutral-900 p-2 text-xs leading-tight text-neutral-200'

/**
 * The panel of a sample whose words are wider than a thumbnail: the same card, in the whole width of its column. The
 * page's own Try buttons hold "Try the crowded form" on one line, so the sample of the Choosing state holds those
 * buttons in a panel that is as wide as they need, never one that breaks their words.
 */
export const SAMPLE_WIDE_PANEL_CLASS =
  'flex min-h-20 w-full flex-col justify-center gap-1.5 rounded-lg border border-white/15 bg-neutral-900 p-2 text-xs leading-tight text-neutral-200'

/** A bar of a sample, which stands for a value or a line of words. */
export const SAMPLE_BAR_CLASS = 'block h-1.5 rounded-full bg-white/25'

/** A line of a sample that is a heading. */
export const SAMPLE_HEADING_CLASS = 'font-semibold text-neutral-50'

/** The cells of a sample that sets two columns side by side. */
export const SAMPLE_COLUMNS_CLASS = 'grid grid-cols-2 gap-1.5'
