/**
 * The Tailwind classes of the membership table form specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why). The text control, error line and
 * buttons it shares with the other form specimens are in `../shared/form-class-names.ts`.
 */

/** The card that holds the form: one surface, one column. */
export const CARD_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-2xl border border-white/10 bg-neutral-900/60 p-4 sm:p-6'

/** The card's heading. */
export const CARD_HEADING_CLASS = 'text-xl font-semibold text-neutral-50'

/** The table: one bordered block whose rows are a grey label cell and a cell for the boxes. */
export const TABLE_CLASS =
  'overflow-hidden rounded-xl border border-white/20 bg-neutral-950'

/** One row: the label cell above the boxes on a phone, beside them from 768 px. */
export const ROW_CLASS =
  'grid border-t border-white/20 first:border-t-0 md:grid-cols-[12rem_minmax(0,1fr)]'

/** The label cell of a row: its words, and the badge of a row that must be filled. */
export const LABEL_CELL_CLASS =
  'flex items-start justify-between gap-3 bg-white/[.06] px-4 py-3 text-sm font-semibold text-neutral-50 md:border-r md:border-white/20'

/** The badge in the label cell. It is text, so the word says it as well as the colour. */
export const REQUIRED_BADGE_CLASS =
  'inline-flex shrink-0 items-center rounded bg-rose-700 px-2 py-0.5 text-xs font-semibold text-white'

/** The cell that holds a row's boxes and the sentences under them. */
export const FIELD_CELL_CLASS = 'grid min-w-0 content-start gap-3 px-4 py-3'

/** The boxes of a row, side by side while they fit and one under another when they do not. */
export const BOXES_CLASS =
  'flex flex-wrap items-end gap-3 max-[30rem]:[&>*]:grow'

/** One box with its caption above it. */
export const PART_CLASS = 'grid min-w-0 gap-1'

/** The width of a box that holds a few digits, and of one that holds words. */
export const PART_WIDTH_CLASS = {
  digits: 'w-28',
  words: 'w-full min-w-40 flex-1',
} as const

/** The small caption above a box: its name, never smaller than 12 px. */
export const PART_CAPTION_CLASS = 'text-xs font-medium text-neutral-300'

/** What a box takes besides the shared control when its part is wrong: the pink tint, so that the box is found at once. */
export const TINT_CLASS = 'data-invalid:bg-rose-950'

/** The list of sentences under a row, one for each part that is wrong. */
export const MESSAGES_CLASS = 'grid gap-1.5'

/** The select: the shared control with the room for the chevron at the end. */
export const SELECT_CLASS = 'appearance-none pr-10'

/** The wrapper of the select, which holds the chevron that the select has none of once its own is turned off. */
export const SELECT_WRAPPER_CLASS = 'relative'

/** The chevron of the select: two short lines drawn as a rotated corner, outside the select's own press. */
export const CHEVRON_CLASS =
  'pointer-events-none absolute right-4 top-1/2 size-2 -translate-y-[70%] rotate-45 border-r-2 border-b-2 border-neutral-100'

/** The row under the table: the send and the clear buttons, each as wide as its row on a phone. */
export const ACTIONS_CLASS = 'flex flex-wrap items-center gap-2'

/** The look of a pinned box in the state key: the shape of the real one, a div that holds no focus. */
export const SAMPLE_BOX_CLASS =
  'flex min-h-11 w-full items-center rounded-lg border px-3 text-sm text-neutral-50'

/** A pinned box at rest and a pinned box with its part wrong. */
export const PINNED_BOX_CLASS = {
  rest: 'border-white/25 bg-neutral-950',
  wrong: 'border-rose-400 bg-rose-950',
} as const

/**
 * A pinned lookup button that is not lit: the shape of the real one, dimmed, with the dashed edge of a button that waits. Its
 * words are `neutral-200` under the dimming (`opacity-60`), 5.5:1 against the key's ground: the sample is a picture of a
 * disabled control, but axe reads a picture's words too, and `neutral-400` under that dimming was 3.13:1 (the iPad run of
 * the end-to-end suite, where this sample lies inside the window).
 */
export const SAMPLE_DISABLED_BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-dashed border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-200 opacity-60'

/** A pinned lookup button that is lit. */
export const SAMPLE_ENABLED_BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-100'
