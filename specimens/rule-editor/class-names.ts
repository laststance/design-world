/**
 * The Tailwind classes of the Rule editor specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string; the end-to-end spec
 * compares the colours of each sample with those of a real control in the same state. A look that a `data-` attribute
 * holds (`data-disabled`, `data-locked`, `data-invalid`) is written once.
 */

/** The panel the rows stand in: the editor itself, the results and the sentence each have one. */
export const PANEL_CLASS =
  'rounded-xl border border-white/10 bg-neutral-900/50 p-3 sm:p-4'

/** The heading of a panel. */
export const PANEL_HEADING_CLASS = 'text-base font-semibold text-neutral-50'

/**
 * A pop-up button (the criterion, the operator, a choice, the match of a group), 44 px tall: hover and press answer the
 * pointer and a white outline stands off it while it has the keyboard. A disabled one is dashed and dim and keeps that look under a pointer that rests on it.
 */
export const POPUP_TRIGGER_CLASS =
  'flex h-11 w-full min-w-0 cursor-default items-center justify-between gap-2 rounded-md border border-white/20 bg-neutral-900 px-3 text-left text-sm text-neutral-100 select-none hover:border-white/50 hover:bg-neutral-800 active:border-white/10 active:bg-neutral-950 active:brightness-[0.65] data-popup-open:active:border-white/10 data-popup-open:active:bg-neutral-950 data-popup-open:active:brightness-[0.65] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:border-dashed data-disabled:border-white/15 data-disabled:bg-transparent data-disabled:text-neutral-400 data-disabled:hover:border-white/15 data-disabled:hover:bg-transparent data-disabled:active:border-white/15 data-disabled:active:bg-transparent motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The pinned look of the pop-up button in each state the pointer and the keyboard make, for the key's samples. */
export const PINNED_POPUP_CLASS = {
  rest: 'border-white/20 bg-neutral-900',
  hover: 'border-white/50 bg-neutral-800',
  focus:
    'border-white/20 bg-neutral-900 outline-2 outline-offset-2 outline-white',
  press: 'border-white/10 bg-neutral-950 brightness-[0.65]',
} as const

/** The shape every sample of a pop-up button shares: the real button's, without its paint. */
export const SAMPLE_POPUP_BASE_CLASS =
  'flex h-9 w-full items-center justify-between gap-2 rounded-md border px-3 text-sm text-neutral-100'

/** The frame that carries the pop-up's list: above the page and above the other popups. */
export const POPUP_POSITIONER_CLASS = 'z-50 outline-none select-none'

/** The pop-up's list: a panel at least as wide as its button, with a soft edge in and out. */
export const POPUP_CLASS =
  'min-w-[var(--anchor-width)] overflow-hidden rounded-lg border border-white/20 bg-neutral-900 py-1 text-sm text-neutral-100 shadow-2xl shadow-black/60 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-100'

/** One choice of a pop-up's list, 44 px tall: the highlighted one is white on black, the chosen one carries a check. */
export const POPUP_ITEM_CLASS =
  'grid min-h-11 cursor-default grid-cols-[1.25rem_1fr] items-center gap-2 px-3 text-sm outline-none select-none data-highlighted:bg-white data-highlighted:text-neutral-950'

/**
 * A small button with an icon (remove, add a rule, add a group), 44 by 44 px: hover and press answer the pointer, a white
 * outline stands off it while it has the keyboard, and a disabled one is dashed and dim and stays so under a pointer.
 */
export const ICON_BUTTON_CLASS =
  'inline-flex size-11 shrink-0 cursor-default items-center justify-center rounded-md border border-white/20 bg-neutral-900 text-neutral-100 select-none hover:border-white/50 hover:bg-neutral-800 active:border-white/10 active:bg-neutral-950 active:brightness-[0.65] data-popup-open:active:border-white/10 data-popup-open:active:bg-neutral-950 data-popup-open:active:brightness-[0.65] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:border-dashed data-disabled:border-white/15 data-disabled:bg-transparent data-disabled:text-neutral-400 data-disabled:hover:border-white/15 data-disabled:hover:bg-transparent data-disabled:active:border-white/15 data-disabled:active:bg-transparent motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The pinned look of the icon button in each state the pointer and the keyboard make, for the key's samples. */
export const PINNED_ICON_BUTTON_CLASS = {
  rest: 'border-white/20 bg-neutral-900',
  hover: 'border-white/50 bg-neutral-800',
  focus:
    'border-white/20 bg-neutral-900 outline-2 outline-offset-2 outline-white',
  press: 'border-white/10 bg-neutral-950 brightness-[0.65]',
} as const

/** A button with words (Add a rule, an example's name), 44 px tall. */
export const TEXT_BUTTON_CLASS =
  'inline-flex min-h-11 shrink-0 cursor-default items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 px-3 text-sm font-medium text-neutral-100 select-none hover:border-white/50 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:border-dashed data-disabled:border-white/15 data-disabled:bg-transparent data-disabled:text-neutral-400 data-disabled:hover:border-white/15 data-disabled:hover:bg-transparent data-disabled:active:border-white/15 data-disabled:active:bg-transparent motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The row of buttons that load an example: they wrap onto more lines on a narrow screen. */
export const EXAMPLES_ROW_CLASS = 'flex flex-wrap gap-2 [&>*]:grow'

/** The list of rows and groups of one group. */
export const CHILDREN_CLASS = 'flex flex-col gap-2'

/** The empty room a removed row or group keeps until the pointer is done with the editor, so the next Remove button never slides under it. */
export const HELD_ROW_CLASS = 'rounded-lg border border-dashed border-white/15'

/**
 * One row: two pop-ups side by side and, under them on a phone and beside them from 1024 px up, the value and the
 * buttons. A locked row is dashed and dim, and a row whose value cannot be used has a rose border.
 */
export const ROW_CLASS =
  'grid grid-cols-2 gap-2 rounded-lg border border-white/10 bg-neutral-900 p-2 data-invalid:border-rose-400 data-locked:border-dashed data-locked:border-white/25 data-locked:bg-neutral-900/40 lg:grid-cols-[11rem_11rem_minmax(0,1fr)] motion-safe:transition-colors motion-safe:duration-150'

/** What stands under the two pop-ups of a row: the value and the buttons, side by side. */
export const ROW_TAIL_CLASS =
  'col-span-2 flex min-w-0 items-start gap-2 lg:col-span-1'

/** The value of a row, which takes the room the buttons leave. */
export const VALUE_CELL_CLASS = 'min-w-0 flex-1'

/** The buttons at the end of a row: remove, add a rule, add a group. */
export const ROW_ACTIONS_CLASS = 'flex shrink-0 gap-1'

/** A line of small print across the whole row (the locked note). */
export const ROW_NOTE_CLASS =
  'col-span-2 text-xs text-neutral-300 lg:col-span-3'

/** A typed value, 44 px tall; a value that cannot be used (`aria-invalid`) turns the border and the surface rose. */
export const VALUE_INPUT_CLASS =
  'h-11 w-full min-w-0 rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-invalid:border-rose-400 aria-invalid:bg-rose-950/40 data-disabled:border-dashed data-disabled:border-white/15 data-disabled:bg-transparent data-disabled:text-neutral-400 data-disabled:hover:border-white/15 motion-safe:transition-colors motion-safe:duration-150'

/** A number's field with its unit written after it. */
export const NUMBER_GROUP_CLASS = 'flex items-center gap-2'

/** The unit after a number: KB, days. */
export const UNIT_CLASS = 'shrink-0 text-sm text-neutral-300'

/** The sentence that says why a value cannot be used: in words, the colour only adds to them. */
export const ERROR_CLASS = 'mt-1 text-sm font-medium text-rose-300'

/** The small print that says a row has no value yet and so filters nothing. */
export const HINT_CLASS = 'mt-1 text-xs text-neutral-300'

/** The nested group: a rule down its left edge and a little room, so that the rows under it stand in. */
export const NESTED_GROUP_CLASS =
  'flex flex-col gap-2 rounded-[10px] border-l-2 border-white/40 bg-white/[0.04] py-2.5 pr-2.5 pl-3'

/** The compound row of a group: "Match [all] of the following" and, at the end, the group's buttons. */
export const GROUP_HEADER_CLASS =
  'flex flex-wrap items-center gap-x-2 gap-y-2 text-sm text-neutral-200'

/** The width of the Match pop-up in a group's row. */
export const MATCH_CELL_CLASS = 'w-28'

/** The buttons at the end of a group's row. */
export const GROUP_ACTIONS_CLASS = 'ml-auto flex gap-1'

/** The place of the list when it holds no rule: a dashed box with a sentence and the add button. */
export const EMPTY_RULES_CLASS =
  'flex flex-col items-start gap-3 rounded-lg border border-dashed border-white/25 px-3 py-4 text-sm text-neutral-300 sm:flex-row sm:items-center sm:justify-between'

/** The line under the rows that says how many of the most rows are used; the count changes in place, so its figures are tabular. */
export const CAPTION_CLASS = 'mt-3 text-xs text-neutral-300 tabular-nums'

/** The list of results: two columns from 640 px up, with an odd last result filling its row so none stands alone. */
export const RESULTS_LIST_CLASS =
  'mt-3 grid gap-2 sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2'

/** One result: the file's name and its facts. */
export const RESULT_CLASS =
  'flex flex-col gap-0.5 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The place of the results when no file passes: a dashed box with a sentence. */
export const NO_RESULTS_CLASS =
  'mt-3 rounded-lg border border-dashed border-white/25 px-3 py-6 text-center text-sm text-neutral-300'

/** The two panels under the rows (the results and the sentence): side by side from 1024 px up. */
export const OUTPUT_GRID_CLASS = 'grid items-start gap-5 lg:grid-cols-[3fr_2fr]'

/** The sentence of the rules. */
export const SENTENCE_CLASS = 'mt-3 text-sm leading-relaxed text-neutral-100'

/** A sample of an empty list on the state key. */
export const SAMPLE_EMPTY_CLASS =
  'flex min-h-20 w-full flex-col items-start justify-center gap-2 rounded-lg border border-dashed border-white/25 px-2 py-2 text-xs text-neutral-300'

/** A sample row on the state key: a small row of shapes that stand for the pop-ups, the value and the buttons. */
export const SAMPLE_ROW_BASE_CLASS =
  'flex w-full items-center gap-1 rounded-[10px] border p-1'

/** The pinned look of a sample row in each state a whole row can be in. */
export const SAMPLE_ROW_TONE_CLASS = {
  rest: 'border-white/10 bg-neutral-900',
  invalid: 'border-rose-400 bg-neutral-900',
  locked: 'border-dashed border-white/25 bg-neutral-900/40 opacity-70',
} as const

/** A shape that stands for a pop-up in a sample row. */
export const SAMPLE_SHAPE_CLASS =
  'h-5 w-6 shrink-0 rounded-sm border border-white/20 bg-neutral-800'

/** The pinned look of the shape that stands for the value in a sample row. */
export const SAMPLE_VALUE_CLASS = {
  rest: 'border-white/20 bg-neutral-950',
  invalid: 'border-rose-400 bg-rose-950/40',
  empty: 'border-dashed border-white/40 bg-neutral-950',
} as const

/** A shape that stands for a button in a sample row. */
export const SAMPLE_BUTTON_CLASS =
  'size-4 shrink-0 rounded-full border border-white/25'

/** A nested group in a sample: the rule down its left edge. */
export const SAMPLE_GROUP_CLASS =
  'flex w-full flex-col gap-1 rounded-[14px] border-l-2 border-white/40 bg-white/[0.04] py-1 pr-1 pl-2'

/** The pinned look of the line of small print under a sample row: the rose line of an error, the grey one of a hint. */
export const SAMPLE_NOTE_CLASS = {
  error: 'h-1 w-4/5 rounded-full bg-rose-300',
  hint: 'h-1 w-3/5 rounded-full bg-neutral-400',
} as const

/** The list a pop-up opens, as a sample: a narrow panel with three items, one of them highlighted. */
export const SAMPLE_LIST_CLASS =
  'w-full overflow-hidden rounded-lg border border-white/20 bg-neutral-900 py-1 text-xs text-neutral-100 shadow-lg shadow-black/40'

/** One item of the sample list; the highlighted one is white on black. */
export const SAMPLE_ITEM_CLASS = 'px-2 py-1'
