/**
 * The Tailwind classes of the task steps specimen (Task steps with live results). Only that specimen loads this file, so
 * a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The card is light on the dark page, as the product it stands for is, and every colour of its text is dark enough on
 * it: 4.5 to 1 at the least.
 */

import { CONTROL_ROW_CLASS } from '../shared/status-class-names.ts'

import type { RowKind } from './task-results-model.ts'

/**
 * The card: a light surface with the task in it. It is a container, so that a row lays itself out by the room the card
 * gives it and not by the window's width: the same rows stand in a pinned sample of the key as in the card.
 */
export const CARD_CLASS =
  '@container mx-auto w-full max-w-2xl rounded-2xl bg-stone-50 p-4 text-neutral-900 shadow-xl shadow-black/40 sm:p-5'

/** The card's header: the device, the name of the app, the task's name and the status pill. */
export const HEADER_CLASS =
  'flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-neutral-200 pb-3'

/** The task sentence under the header. */
export const TASK_SENTENCE_CLASS = 'mt-3 mb-1 text-lg leading-7 text-pretty'

/** The list of rows, a hairline between them. */
export const ROWS_CLASS = 'divide-y divide-neutral-200'

/**
 * One row: the glyph, the sentence with its chip, and the result figure. In a narrow card the figure drops under the
 * sentence; where the card (or the sample's panel) is 32rem wide it stands at the right. The row is at least 44 px high.
 * It is `relative` so that its hidden words (`sr-only` is absolute) lie against the row and not against the page, whose
 * height they would grow past the window.
 */
export const ROW_CLASS =
  'relative grid min-h-11 grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 py-3 @lg:grid-cols-[1.5rem_minmax(0,1fr)_auto]'

/** The result figure of a row, under the sentence in a narrow card and at the right where the card is 32rem wide. */
export const RESULT_CLASS =
  'col-start-2 text-sm leading-5 whitespace-nowrap tabular-nums @lg:col-start-3 @lg:row-start-1 @lg:text-right'

/**
 * The sentence of a row. It breaks where the line ends and no earlier (`text-wrap!`, which beats the document's `pretty`
 * for a paragraph). The sentence ends in a chip, a box that cannot break, and `pretty` takes a chip alone on the last
 * line for a short last line and pulls the word before it down ("Building the summary" over "in [Slides]"), so that the
 * same words took two lines in a sample's narrow column and one in the card. Where the line is full the chip goes down
 * alone, in the card and in each sample the same.
 */
export const SENTENCE_CLASS = 'text-[17px] leading-7 text-wrap!'

/**
 * The row of the card's controls ("Advance", "Fail this step", "Start over"): the shared row, with each button taking the
 * width of its own words (`flex-auto`, where the shared button shares the row in thirds) and keeping them on one line. In
 * thirds the longest label had 114px at 390px, 3px short of its words, and broke over two lines; now the three stand on
 * one row while they fit and the row wraps below that, each button growing to fill its line.
 */
export const CONTROLS_CLASS = `${CONTROL_ROW_CLASS} [&>button]:flex-auto [&>button]:whitespace-nowrap`

/** The colour of a row's sentence and figure by its kind. */
export const KIND_TONE: Readonly<
  Record<RowKind, { sentence: string; result: string }>
> = {
  done: { sentence: 'text-neutral-900', result: 'text-neutral-600' },
  running: {
    sentence: 'text-neutral-900',
    result: 'font-medium text-teal-700',
  },
  next: { sentence: 'text-neutral-600', result: 'text-neutral-600' },
  queued: { sentence: 'text-neutral-600', result: 'text-neutral-600' },
  failed: { sentence: 'text-neutral-900', result: 'font-medium text-rose-700' },
  skipped: { sentence: 'text-neutral-600', result: 'text-neutral-600' },
}

/**
 * The chip inside a sentence: the place a step works in, a drawn mark and its name. It is 26px tall in a line of 28px and
 * hangs from the top of the line (`align-top`), moved down a pixel to stand in the middle (`top-px`, which moves what is
 * drawn and no box). `align-middle` stood the chip on a line that each machine measured its own way, from the height of
 * the letters' x, and a line came out a pixel taller on one machine than on the other. Its corner is 10px, so that the
 * 4px corner of its mark, 5px in from the chip's edge, is concentric with it (4px + 5px is under 10px).
 */
export const CHIP_CLASS =
  'relative top-px mx-0.5 inline-flex items-center gap-1.5 rounded-[10px] border border-neutral-300 bg-white px-2 py-0.5 align-top text-sm leading-5 font-medium text-neutral-800'

/** The mark of a chip: a rounded square with a letter, in a colour of its own. */
export const CHIP_MARK_CLASS =
  'grid size-4 shrink-0 place-items-center rounded-[4px] text-xs leading-none font-bold text-white'

/** The colour of each chip mark, by the letter on it. */
export const CHIP_MARK_TONE: Readonly<Record<string, string>> = {
  W: 'bg-sky-700',
  S: 'bg-emerald-700',
  D: 'bg-violet-600',
  '#': 'bg-amber-700',
}

/** The status pill of the header, and its colours by tone. */
export const PILL_CLASS =
  'ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm leading-5 font-medium'

/** The colour of the header pill by its tone. */
export const PILL_TONE = {
  running: 'bg-emerald-100 text-emerald-900',
  done: 'bg-neutral-200 text-neutral-800',
  failed: 'bg-rose-100 text-rose-900',
} as const

/**
 * The panel of a sample in the state key: the card's own surface, so that the row looks as it does in the card. It is a
 * container like the card, so that its row takes the layout the room gives it: a column of 18rem holds the narrow row, in
 * which the sentence has the width the card's own narrow row gives it, and a wider column holds the wide one.
 */
export const SAMPLE_PANEL_CLASS =
  '@container rounded-xl bg-stone-50 px-4 py-1 text-neutral-900'
