/**
 * The Tailwind classes of the glyph status specimen (Status line with a breathing glyph). Only that specimen loads this
 * file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The block draws with Geist Mono, which the specimen page serves, and with line heights that are lengths: a row is
 * 20 px tall whatever the machine.
 */

/** The terminal block: a dark box set in the served mono face at a fixed line height. */
export const BLOCK_CLASS =
  "grid gap-0 rounded-xl border border-white/15 bg-neutral-950 p-3 text-[13px] leading-5 text-neutral-300 [font-family:'Geist_Mono',ui-monospace,monospace]"

/** A dim line of the block, such as the line that says what the terminal waits for. */
export const DIM_LINE_CLASS = 'text-neutral-400'

/** The row that holds the command the reader typed: a filled bar with a chevron, 28 px high with 4 px above and below it. */
export const COMMAND_ROW_CLASS =
  'my-2 flex h-7 items-center gap-2 rounded bg-neutral-800 px-2 text-neutral-100'

/** The row of the status line: the glyph, the label and the counters. The counters wrap under the label in a narrow block. */
export const STATUS_ROW_CLASS = 'flex flex-wrap items-start gap-x-2'

/** The glyph's cell: one character wide and one line high, so that the glyph breathes in place and nothing shifts. */
export const GLYPH_CELL_CLASS =
  'inline-flex h-5 w-3 shrink-0 items-center justify-center'

/** The counters after the label, kept whole so that a wrap never splits a number from its unit. */
export const COUNTERS_CLASS =
  'inline-flex h-5 items-center gap-1 whitespace-nowrap text-neutral-400'

/** The tip line: indented under the status, with the corner connector drawn in front of it. */
export const TIP_ROW_CLASS = 'flex gap-2 pl-5 text-neutral-400'

/** The corner connector in front of the tip: a vertical and a horizontal stroke, drawn with borders. */
export const CORNER_CLASS =
  'mt-0 inline-block h-2.5 w-2.5 shrink-0 rounded-bl-sm border-b border-l border-neutral-500'
