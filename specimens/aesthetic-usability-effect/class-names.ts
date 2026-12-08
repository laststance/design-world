/**
 * The Tailwind classes of the aesthetic-usability effect specimen. Only that specimen loads this file, so a build that
 * shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The two builds of the callback form are one component that picks one of two lists, {@link PLAIN_BUILD_CLASSES} or
 * {@link POLISHED_BUILD_CLASSES}: the markup, the words and the order of the fields are the same, and only these classes
 * differ. A look that follows the pointer or the keyboard (`hover:`, `active:`) is written twice on purpose: once behind
 * its own selector on the real control, and once pinned as plain classes on the sample of the state key. A Tailwind class
 * has to appear whole in a source file, so the two cannot be built from one string.
 */

/**
 * The panel that names the state and says what to do next. It keeps room for its longest sentence (three lines in a
 * 320 px window, 98 px), so that it is as tall in every state and nothing under it moves when the state changes.
 */
export const STATUS_PANEL_CLASS =
  'min-h-26 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The stage: the one place where the task, the form, the question, the result or the summary stands. */
export const STAGE_CLASS =
  'flex min-w-0 flex-col gap-4 rounded-xl border border-white/10 bg-neutral-900/60 p-4 md:p-5'

/**
 * The box of the task, written out above the buttons so that the reader never has to remember it. It is a grid with one
 * cell, in which the four tasks lie over each other ({@link TASK_LINE_CLASS}), so that the box is as tall as the tallest
 * of them in a window of any width and a press that changes the run moves nothing under it.
 */
export const TASK_CLASS =
  'grid rounded-lg border border-dashed border-white/25 px-3 py-2 text-sm text-neutral-100'

/** One task in the box of {@link TASK_CLASS}: every task takes the one cell. */
export const TASK_LINE_CLASS = 'col-start-1 row-start-1'

/** A task of another run: it holds its room in the box and is neither seen nor read. */
export const TASK_RESERVED_CLASS = `${TASK_LINE_CLASS} invisible`

/** The row of buttons under the stage. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-3'

/**
 * Start run: white while it can be pressed. While a run is on it is dashed and dim, and it stays in the tab order.
 */
export const START_RUN_CLASS =
  'inline-flex h-11 min-w-11 touch-manipulation items-center justify-center rounded-md border border-white/30 bg-neutral-100 px-5 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 aria-disabled:border-dashed aria-disabled:border-white/25 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** Next run and See the summary: the one white button of the result. */
export const NEXT_RUN_CLASS =
  'inline-flex h-11 min-w-11 touch-manipulation items-center justify-center self-start rounded-md border border-white/30 bg-neutral-100 px-5 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** Reset: a quiet button, 44 px tall. */
export const RESET_CLASS =
  'inline-flex h-11 min-w-11 touch-manipulation items-center justify-center rounded-md border border-white/20 bg-transparent px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The five numbers of the rating: one row that wraps rather than overflows. */
export const RATING_ROW_CLASS = 'flex flex-wrap gap-2'

/** One number of the rating: a button 48 px tall that shares the row with the others. */
export const RATING_BUTTON_CLASS =
  'inline-flex h-12 min-w-11 flex-1 touch-manipulation items-center justify-center rounded-md border border-white/25 bg-white/5 text-base font-semibold text-neutral-50 hover:bg-white/15 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The words under the ends of the rating row. */
export const RATING_ENDS_CLASS =
  'flex justify-between gap-3 text-xs text-neutral-300'

/** The result of a run: a name and its value, side by side. */
export const RESULT_LIST_CLASS =
  'grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm'

/** The name of a measure in the result. */
export const RESULT_TERM_CLASS = 'font-medium text-neutral-300'

/** The value of a measure in the result. It wraps, so that a long answer cannot push the page sideways. */
export const RESULT_VALUE_CLASS = 'min-w-0 text-neutral-50 break-words'

/** The list of slips under the count. */
export const SLIP_LIST_CLASS =
  'mt-1 flex list-disc flex-col gap-1 pl-5 text-neutral-100'

/** The table of the two builds: full width, with equal columns that wrap. */
export const TABLE_CLASS = 'w-full table-fixed border-collapse text-sm'

/** The caption of the table. */
export const TABLE_CAPTION_CLASS =
  'pb-2 text-left text-sm font-semibold text-neutral-50'

/** A column heading. */
export const TABLE_HEAD_CLASS =
  'border-b border-white/20 px-2 py-1 text-left text-xs font-medium break-words text-neutral-300'

/** A row heading, which names a build. */
export const TABLE_ROW_HEAD_CLASS =
  'border-b border-white/10 px-2 py-2 text-left text-sm font-semibold break-words text-neutral-50'

/** One cell of the table. */
export const TABLE_CELL_CLASS =
  'border-b border-white/10 px-2 py-2 tabular-nums text-neutral-100'

/** The sentence the numbers make, which stands out from the notes under it. */
export const GAP_CLASS =
  'rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-neutral-50'

/** A note under the summary. */
export const NOTE_CLASS = 'text-sm text-neutral-300'

/** The caption under a build of the form. */
export const CAPTION_CLASS = 'text-xs text-neutral-300'

/** The real radio button: it fills its row, so that the whole row is the hit area, and it draws nothing itself. */
const RADIO_INPUT_CLASS =
  'peer absolute inset-0 size-full cursor-pointer opacity-0'

/** What the classes of one build of the form are for. The two builds have the same members, so the markup is shared. */
export interface BuildClasses {
  /** The form's outer box. */
  readonly card: string
  /** The form's title. */
  readonly title: string
  /** The column of fields. */
  readonly fields: string
  /** One label and its control. */
  readonly field: string
  /** A label. */
  readonly label: string
  /** A text field. */
  readonly input: string
  /** The select. */
  readonly select: string
  /** The box round the Round options. */
  readonly fieldset: string
  /** The Round field's legend. */
  readonly legend: string
  /** The row of options. */
  readonly options: string
  /** One option's row, which is the label of its real radio button. */
  readonly option: string
  /** The real radio button inside the row. */
  readonly optionInput: string
  /** The mark that shows whether the option is on. */
  readonly optionMark: string
  /** The Send request button. */
  readonly submit: string
}

/**
 * The plain build: a light panel and a serif face, small and tight, thin black borders, square corners, no shadow and a
 * grey button that looks like a browser's own. It stays usable: every label is tied to its field, every control is 44 px
 * tall, the focus ring is black and the text is black on light grey.
 */
export const PLAIN_BUILD_CLASSES: BuildClasses = {
  card: 'w-full max-w-sm bg-neutral-200 p-3 font-serif text-black',
  title: 'mb-2 text-sm font-bold',
  fields: 'flex flex-col gap-2',
  field: 'flex flex-col gap-1',
  label: 'text-left text-xs text-black',
  input:
    'h-11 w-full min-w-0 rounded-none border border-black bg-white px-2 text-sm text-black focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-black',
  select:
    'h-11 w-full min-w-0 rounded-none border border-black bg-white px-1 text-sm text-black focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-black',
  fieldset: 'flex min-w-0 flex-col gap-1 border-0 p-0',
  legend: 'p-0 text-left text-xs text-black',
  options: 'flex flex-wrap gap-x-4',
  option:
    'relative inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-black has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-black',
  optionInput: RADIO_INPUT_CLASS,
  optionMark:
    'size-4 shrink-0 rounded-full border border-black bg-white peer-checked:bg-black',
  submit:
    'mt-1 inline-flex h-11 min-w-11 items-center justify-center self-start border-2 border-t-white border-r-neutral-600 border-b-neutral-600 border-l-white bg-neutral-300 px-4 text-sm text-black hover:bg-neutral-400 active:border-t-neutral-600 active:border-r-white active:border-b-white active:border-l-neutral-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-black',
}

/**
 * The polished build: a dark card with a soft gradient and a shadow, round corners, room between the fields, a clear step
 * between the title and the labels, an emerald accent, pill-shaped options and a full-width primary button, with crisp
 * rings on focus and a short transition (only for a reader who has not asked for less motion).
 */
export const POLISHED_BUILD_CLASSES: BuildClasses = {
  card: 'w-full max-w-sm rounded-2xl border border-white/10 bg-linear-to-b from-neutral-800 to-neutral-900 p-6 text-neutral-50 shadow-xl shadow-black/50',
  title: 'mb-5 text-xl font-semibold tracking-tight text-neutral-50',
  fields: 'flex flex-col gap-5',
  field: 'flex flex-col gap-2',
  label: 'text-sm font-medium text-neutral-200',
  input:
    'h-12 w-full min-w-0 rounded-xl border border-white/30 bg-neutral-950/60 px-4 text-base text-neutral-50 shadow-inner shadow-black/30 focus-visible:border-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200',
  select:
    'h-12 w-full min-w-0 scheme-dark rounded-xl border border-white/30 bg-neutral-950/60 px-3 text-base text-neutral-50 shadow-inner shadow-black/30 focus-visible:border-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200',
  fieldset: 'flex min-w-0 flex-col gap-2 border-0 p-0',
  legend: 'p-0 text-sm font-medium text-neutral-200',
  options: 'flex flex-wrap gap-3',
  option:
    'relative inline-flex min-h-12 cursor-pointer items-center gap-3 rounded-full border border-white/30 bg-neutral-950/60 px-5 text-sm font-medium text-neutral-100 hover:border-white/60 has-checked:border-emerald-400 has-checked:bg-emerald-400/15 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald-300 motion-safe:transition-colors motion-safe:duration-200',
  optionInput: RADIO_INPUT_CLASS,
  optionMark:
    'size-4 shrink-0 rounded-full border-2 border-neutral-400 peer-checked:border-emerald-400 peer-checked:bg-emerald-400 motion-safe:transition-colors motion-safe:duration-200',
  submit:
    'mt-1 inline-flex h-12 w-full min-w-11 items-center justify-center rounded-full bg-emerald-400 px-8 text-base font-semibold text-emerald-950 shadow-lg shadow-emerald-500/30 hover:bg-emerald-300 active:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,box-shadow,transform] motion-safe:duration-200 motion-safe:hover:-translate-y-px',
}

/** The pinned look of Start run in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  hover: 'border-white/30 bg-white text-neutral-950',
  focus:
    'border-white/30 bg-neutral-100 text-neutral-950 outline-2 outline-offset-2 outline-white',
  press: 'border-white/30 bg-neutral-300 text-neutral-950',
  disabled: 'border-dashed border-white/25 bg-transparent text-neutral-400',
} as const

/** The shape of a sample of Start run: its shape without its paint, which a pinned state gives whole. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex h-11 min-w-24 items-center justify-center rounded-md border px-5 text-sm font-semibold'

/** The little card of a sample: a thumbnail-sized box with a few words in it. */
export const SAMPLE_CARD_CLASS =
  'flex w-32 flex-col gap-1.5 rounded-lg border border-white/15 bg-neutral-900 p-2 text-xs leading-tight text-neutral-200'

/** A line of the little card that stands for a bar of text. */
export const SAMPLE_BAR_CLASS = 'h-2 rounded-sm bg-white/25'

/** A row of the little card: a name and a value that is not filled in. */
export const SAMPLE_ROW_CLASS = 'flex justify-between gap-1'

/** The two little forms of the Working sample, side by side. */
export const SAMPLE_FORMS_CLASS = 'flex w-36 gap-2'

/** One of the two little forms with its name under it. */
export const SAMPLE_FORM_COLUMN_CLASS =
  'flex min-w-0 flex-1 flex-col items-center gap-1 text-xs text-neutral-200'

/** The white chip that stands for Start run in a sample. */
export const SAMPLE_CHIP_CLASS =
  'self-start rounded bg-neutral-100 px-2 py-0.5 text-neutral-950'

/** The little plain form: a light panel with square bars and a grey button. */
export const SAMPLE_PLAIN_FORM_CLASS =
  'flex w-full flex-col gap-1 bg-neutral-200 p-1'

/** A bar of the little plain form. */
export const SAMPLE_PLAIN_BAR_CLASS = 'h-2 border border-black bg-white'

/** The button of the little plain form. */
export const SAMPLE_PLAIN_BUTTON_CLASS =
  'h-2.5 w-3/5 border border-black bg-neutral-400'

/** The little polished form: a dark rounded card with a shadow and rounded bars. */
export const SAMPLE_POLISHED_FORM_CLASS =
  'flex w-full flex-col gap-1.5 rounded-xl bg-linear-to-b from-neutral-700 to-neutral-800 p-1.5 shadow-md shadow-black/50'

/** A bar of the little polished form. */
export const SAMPLE_POLISHED_BAR_CLASS =
  'h-2 rounded-md border border-white/30 bg-neutral-950/60'

/** The button of the little polished form. */
export const SAMPLE_POLISHED_BUTTON_CLASS =
  'h-2.5 w-full rounded-full bg-emerald-400'

/** One number of the little rating row. */
export const SAMPLE_RATING_BOX_CLASS =
  'inline-flex size-5 items-center justify-center rounded border border-white/30 text-xs text-neutral-100'
