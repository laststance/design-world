/**
 * The Tailwind classes of the pinned bar specimen (Progress bar pinned under a scrolling log). Only that specimen loads
 * this file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The terminal draws with Geist Mono, which the specimen page serves, and with line heights that are lengths: a row is
 * 18 px tall whatever the machine, so that thirteen rows and the bar row always make the same box.
 */

/** The container the terminal's width is read from: the bar has more cells where the terminal is wide. */
export const TERMINAL_FRAME_CLASS = '@container'

/** The terminal: a dark box with a border, set in the served mono face at a fixed line height. */
export const TERMINAL_CLASS =
  "rounded-xl border border-white/15 bg-black p-3 text-[13px] leading-[18px] text-neutral-300 [font-family:'Geist_Mono',ui-monospace,monospace]"

/** The log: thirteen rows high, the newest at its foot, the oldest scrolled off its top. */
export const LOG_CLASS = 'flex h-[234px] flex-col justify-end overflow-hidden'

/** The log of a sample: as tall as the rows it holds, so that a sample of a few lines is not a box of thirteen. */
export const LOG_COMPACT_CLASS = 'flex flex-col justify-end overflow-hidden'

/** One row of the log or of the bar: 18 px high, its text kept as it is written and cut at the terminal's border. */
export const ROW_CLASS = 'h-[18px] overflow-hidden whitespace-pre'

/** The command row of the log, which the reader typed: brighter than the output. */
export const COMMAND_ROW_CLASS = `${ROW_CLASS} text-neutral-100`

/** The label of the bar row, drawn as a terminal draws a status: dark letters on a green block. */
export const BAR_LABEL_CLASS = 'bg-emerald-600 text-black'

/** The bar of the bar row: hash marks and dots in the terminal's bright text. */
export const BAR_TEXT_CLASS = 'text-neutral-100'

/** The block that stands where the next letter would be typed. */
export const CURSOR_CLASS =
  'pb-cursor inline-block h-4 w-2 translate-y-[3px] bg-neutral-200 align-top'

/** The wide bar: shown from a terminal of 496 px, where forty cells fit beside the label. */
export const WIDE_BAR_CLASS = 'hidden @min-[31rem]:inline'

/** The narrow bar: shown in a smaller terminal, where sixteen cells fit. */
export const NARROW_BAR_CLASS = '@min-[31rem]:hidden'
