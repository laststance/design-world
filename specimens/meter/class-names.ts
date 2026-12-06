/**
 * The Tailwind classes of the meter specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The card that holds the meter, its marks and the controls. */
export const CARD_CLASS =
  'grid gap-4 rounded-lg border border-white/10 bg-neutral-900 p-4'

/** The line above the track: the label on the left and the value on the right. */
export const HEAD_CLASS =
  'flex items-center justify-between gap-3 text-sm text-neutral-100'

/** The label of the meter. */
export const LABEL_CLASS = 'font-medium text-neutral-50'

/** The value beside the label. It does not jump when the digits change. */
export const VALUE_CLASS = 'font-mono text-neutral-50 tabular-nums'

/** The track the indicator fills. It is a picture of a range, so it never takes focus. */
export const TRACK_CLASS =
  'relative h-3 w-full overflow-hidden rounded-full bg-white/15'

/**
 * The filled part of the track. Its colour follows the region the value is in, at once, so that the fill, the chip and
 * the dot change together. Its width stands on the value while the slider is held; it eases (200 ms, under
 * `no-preference`) only to the jump of a button, which the specimen marks `data-eased`.
 */
export const INDICATOR_CLASS =
  'h-full rounded-full data-[region=even-less-good]:bg-rose-400 data-[region=optimum]:bg-emerald-400 data-[region=suboptimal]:bg-amber-300 data-eased:motion-safe:transition-[translate] data-eased:motion-safe:duration-200'

/** The thin lines on the track that mark where the low and the high part of the range end. */
export const TICK_CLASS = 'absolute inset-y-0 w-0.5 bg-neutral-950'

/** The row under the track that names the two limits. */
export const LIMITS_CLASS = 'relative h-5 text-xs text-neutral-300'

/** The chip that names the region, so that colour is never the only sign. */
export const REGION_CHIP_CLASS =
  'inline-flex w-fit items-center gap-2 rounded-full border border-white/20 px-3 py-1 text-sm text-neutral-50'

/** The coloured dot of the region chip. */
export const REGION_DOT_CLASS =
  'size-2.5 rounded-full data-[region=even-less-good]:bg-rose-400 data-[region=optimum]:bg-emerald-400 data-[region=suboptimal]:bg-amber-300'

/** The row of buttons and the slider that change the value. */
export const CONTROLS_CLASS = 'grid gap-3'

/** The label above the range input. */
export const RANGE_LABEL_CLASS = 'text-sm font-medium text-neutral-300'

/** The range input: as tall as a finger, with the ring of the site's controls on focus. */
export const RANGE_CLASS =
  'h-11 w-full cursor-pointer accent-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The row of step buttons. */
export const BUTTON_ROW_CLASS =
  'flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow'

/** A button: 44 px tall, with the ring of the site's controls on focus. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The pairs of the report: a name and its value, wrapping where a long value needs it. */
export const REPORT_LIST_CLASS =
  'grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg border border-white/10 bg-neutral-900 p-3 text-sm'

/** The value of a report line, in a monospaced face. */
export const REPORT_VALUE_CLASS =
  'font-mono text-neutral-50 [overflow-wrap:anywhere]'

/** A pinned sample of the state key: a small track with its fill. */
export const SAMPLE_TRACK_CLASS =
  'relative h-3 w-full overflow-hidden rounded-full bg-white/15'

/** The fill of a pinned sample, in the colour of its region. */
export const SAMPLE_FILL_CLASS =
  'h-full rounded-full data-[region=even-less-good]:bg-rose-400 data-[region=optimum]:bg-emerald-400 data-[region=suboptimal]:bg-amber-300'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[13px] text-neutral-300 [overflow-wrap:anywhere]'
