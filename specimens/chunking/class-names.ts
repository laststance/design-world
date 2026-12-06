/**
 * The Tailwind classes of the chunking specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string.
 */

/** The page: one column with room at the sides, which grows at 768 px. */
export const PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/** The panel that names the state and says what to do next. It keeps room for two or three lines. */
export const STATUS_PANEL_CLASS =
  'min-h-28 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The trial and the summary side by side from 1024 px up, one over the other below. */
export const LAYOUT_CLASS =
  'grid gap-5 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:items-start'

/** The cell of the trial's panel: the left column from 1024 px up. */
export const TRIAL_CELL_CLASS = 'min-w-0 lg:col-start-1'

/** The cell of the summary: the right column from 1024 px up, as tall as the trial and Reset together. */
export const SUMMARY_CELL_CLASS =
  'min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1'

/**
 * The cell of Reset: under the trial's panel from 1024 px up. It comes after the summary in the tab order, so that a
 * reader who finishes the test and tabs on reaches Reset next.
 */
export const RESET_CELL_CLASS = 'lg:col-start-1'

/** A panel of the page: the trial's and the summary's. */
export const PANEL_CLASS =
  'flex w-full min-w-0 flex-col gap-4 rounded-xl border border-white/15 bg-neutral-900 p-3 sm:p-4'

/** The box that holds what the reader studies, and the marks after it. It keeps its height from one state to the next. */
export const STAGE_CLASS =
  'flex min-h-24 w-full min-w-0 flex-col items-center justify-center gap-2 rounded-lg border border-white/10 bg-neutral-950 px-2 py-3'

/** The code: large monospace digits, sized so that twelve of them and two gaps fit in a 390 px window. */
export const CODE_CLASS =
  'flex max-w-full justify-center gap-x-4 font-mono text-3xl leading-none font-semibold tracking-widest text-neutral-50 tabular-nums sm:gap-x-6 sm:text-4xl'

/** The empty box that stands where the code was: dashed, about the size of the code. */
export const PLACEHOLDER_CLASS =
  'flex h-12 w-64 max-w-full items-center justify-center rounded-md border border-dashed border-white/30 text-sm text-neutral-300 sm:w-[22rem]'

/** The countdown text under the code. It is plain text, never part of the live line. */
export const COUNTDOWN_CLASS = 'text-sm text-neutral-300 tabular-nums'

/** The row of buttons under the stage. */
export const ACTIONS_CLASS = 'flex flex-wrap items-center gap-3'

/** The main button of a phase: white while it can be pressed, dashed and dim while it cannot, and always in the tab order. */
export const PRIMARY_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 touch-manipulation items-center justify-center rounded-md border border-white/30 bg-neutral-100 px-4 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 aria-disabled:border-dashed aria-disabled:border-white/25 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The quiet button under the panel: Reset. */
export const QUIET_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 touch-manipulation items-center justify-center rounded-md border border-white/25 bg-transparent px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The form of the answer: the label, the field, its hint and Check. */
export const FORM_CLASS = 'flex w-full flex-col gap-2'

/** The label of the field. */
export const FIELD_LABEL_CLASS = 'text-sm font-medium text-neutral-50'

/** The field the reader types the digits in: 44 px tall, 18 px type so that a phone does not zoom in. */
export const FIELD_CLASS =
  'h-11 w-full min-w-0 rounded-md border border-white/30 bg-neutral-950 px-3 font-mono text-lg tracking-widest text-neutral-50 tabular-nums placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The small line under the field. */
export const HINT_CLASS = 'text-xs text-neutral-300'

/** The sentence that scores a trial. */
export const SCORE_CLASS = 'text-base font-semibold text-neutral-50'

/** The name of a row of marks: You saw, You typed. */
export const MARK_LABEL_CLASS =
  'self-start text-xs font-medium text-neutral-300'

/** One row of marks: twelve cells side by side. */
export const MARK_ROW_CLASS = 'flex w-full gap-0.5'

/** A cell of the row that shows the code. */
export const MARK_SAW_CELL_CLASS =
  'flex min-w-0 flex-1 justify-center rounded-sm bg-white/10 py-1 font-mono text-lg tabular-nums text-neutral-50'

/** A cell of the row that shows what was typed: the digit, and the mark under it. */
export const MARK_TYPED_CELL_CLASS =
  'flex min-w-0 flex-1 flex-col items-center rounded-sm py-1 font-mono text-lg tabular-nums'

/** The paint of a typed cell: green when the digit is right in place, red when it is wrong or missing. */
export const MARK_VERDICT_CLASS = {
  right: 'bg-emerald-400/15 text-emerald-200',
  wrong: 'bg-rose-400/15 text-rose-200',
} as const

/** The glyph under a typed digit: a check or a cross. */
export const MARK_GLYPH_CLASS = 'flex size-4 items-center justify-center'

/** The gap that stands before the first cell of a group, so that the rows show the groups the reader studied. */
export const MARK_GROUP_GAP_CLASS = 'ml-2 sm:ml-3'

/** The sentence that says what the four tries show. It takes the focus when the test ends. */
export const COMPARISON_CLASS =
  'rounded-md border border-white/20 bg-white/5 p-3 text-sm leading-relaxed text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The table of the summary: full width, with fixed columns so that it never grows past its panel. */
export const TABLE_CLASS = 'w-full table-fixed border-collapse text-sm'

/** The caption of the table. */
export const TABLE_CAPTION_CLASS =
  'pb-2 text-left text-sm font-semibold text-neutral-50'

/** A column heading. */
export const TABLE_HEAD_CLASS =
  'border-b border-white/15 px-1.5 py-1 text-left align-bottom text-xs font-medium text-neutral-300'

/** A row heading, which names a form. */
export const TABLE_ROW_HEAD_CLASS =
  'border-b border-white/10 px-1.5 py-2 text-left align-top text-xs font-medium text-neutral-100'

/** One cell of a row. */
export const TABLE_CELL_CLASS =
  'border-b border-white/10 px-1.5 py-2 align-top tabular-nums text-neutral-100'

/** The width of each column of the table: the form's name takes a quarter, the counts share the rest. */
export const TABLE_COLUMN_WIDTH_CLASS = {
  form: 'w-[25%]',
  tries: 'w-[14%]',
  each: 'w-[27%]',
  total: 'w-[14%]',
  mean: 'w-[20%]',
} as const

/** The pinned look of a button in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  rest: 'border-white/30 bg-neutral-100 text-neutral-950',
  hover: 'border-white/30 bg-white text-neutral-950',
  focus:
    'border-white/30 bg-neutral-100 text-neutral-950 outline-2 outline-offset-2 outline-white',
  press: 'border-white/30 bg-neutral-300 text-neutral-950',
  disabled: 'border-dashed border-white/25 bg-transparent text-neutral-400',
} as const

/** The shape of a sample of a button: its shape without its paint, which a pinned state gives whole. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex h-9 items-center justify-center rounded-md border px-3 text-xs font-semibold'

/** The box of a sample that is a state of the page: a small stage with its words. */
export const SAMPLE_BOX_CLASS =
  'flex min-h-20 w-[9.5rem] max-w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-neutral-950 p-2 text-center text-xs text-neutral-200'

/** A code in a sample: small monospace digits in groups. */
export const SAMPLE_CODE_CLASS =
  'flex gap-x-1.5 font-mono text-xs font-semibold tracking-wide text-neutral-50 tabular-nums'

/** The empty box in a sample of the hidden code. */
export const SAMPLE_PLACEHOLDER_CLASS =
  'flex h-6 w-full items-center justify-center rounded border border-dashed border-white/30 text-xs text-neutral-300'

/** The field in a sample of the recall. */
export const SAMPLE_FIELD_CLASS =
  'flex h-7 w-full items-center rounded border border-white/30 px-2 font-mono text-xs text-neutral-300'

/** A row of cells in a sample of the marks. */
export const SAMPLE_MARK_ROW_CLASS = 'flex gap-0.5'

/** A cell in a sample of the marks: a digit, and a mark under it. */
export const SAMPLE_MARK_CELL_CLASS =
  'flex w-5 flex-col items-center rounded-sm py-0.5 font-mono text-xs leading-tight'
