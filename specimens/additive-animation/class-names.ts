/**
 * The Tailwind classes of the additive animation specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why). The look of a control comes from
 * `../shared/transport-class-names.ts`, which the specimens that have a row of controls share.
 */

/** The column the specimen stands in. */
export const PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/** The two lanes: one under the other on a phone, side by side from 768 px. */
export const LANES_CLASS = 'grid gap-3 md:grid-cols-2'

/** One lane: a card with its name, its field and its readout. */
export const LANE_CLASS =
  'flex min-w-0 flex-col gap-2 rounded-xl border border-white/10 bg-neutral-900/60 p-3'

/** The name of a lane. */
export const LANE_TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The option a lane runs with, in code type. */
export const LANE_CODE_CLASS = 'font-mono text-xs text-neutral-300'

/** The field the box moves in: a fixed drawing of 232 by 132 pixels with a dotted floor. */
export const FIELD_CLASS =
  'relative h-[132px] w-[232px] shrink-0 overflow-hidden rounded-lg border border-white/15 bg-neutral-950 bg-[radial-gradient(circle,rgba(255,255,255,0.14)_1px,transparent_1px)] bg-[length:12px_12px]'

/** The box that moves: 32 pixels, placed by its transform. */
export const BOX_CLASS = 'absolute top-0 left-0 block size-8 rounded-md'

/** The colour of each lane's box and path: rose for Replace, green for Add, and a words-and-shape key beside it. */
export const TONE_BOX_CLASS = {
  replace: 'bg-rose-400',
  add: 'bg-emerald-400',
} as const

/** The fill of a box drawn in a picture of the state key, in the colour of its lane. */
export const TONE_FILL_CLASS = {
  replace: 'fill-rose-400',
  add: 'fill-emerald-400',
} as const

/** The classes of the path drawn for each lane. */
export const TONE_PATH_CLASS = {
  replace: 'stroke-rose-300',
  add: 'stroke-emerald-300',
} as const

/** The readout under a field: its place and its count of jumps change in place, so its figures are tabular. */
export const READOUT_CLASS = 'text-xs text-neutral-200 tabular-nums'

/** The sentence under a readout. */
export const LANE_NOTE_CLASS = 'text-sm text-neutral-300'

/** The row of settings and controls under the lanes. */
export const CONTROL_GROUP_CLASS = 'flex flex-col gap-2'

/** The label above a row of buttons. */
export const CONTROL_LABEL_CLASS = 'text-sm font-medium text-neutral-300'

/**
 * The four direction buttons: two by two below the width of one row, and four in a row from 30rem on
 * (`DESIGN.md`, "Specimens: feedback, motion and states").
 */
export const DIRECTION_PAD_CLASS =
  'grid grid-cols-2 gap-2 min-[30rem]:flex min-[30rem]:flex-wrap min-[30rem]:items-center'

/** A drawing of a field in the state key: it takes the width of its cell. */
export const SAMPLE_PLOT_CLASS =
  'block h-auto w-full rounded-md border border-white/15 bg-neutral-950'

/**
 * The status panel: the shared panel's look, with the room of its tallest state. Under 34rem the panel's longest
 * sentence takes one more line than the shared panel's 96px hold, so the panel holds 114px there: a press that wrote a
 * shorter sentence after a longer one moved the direction buttons under it 2 to 18px (#657).
 */
export const STATUS_PANEL_ROOM_CLASS =
  'min-h-[7.125rem] min-[34rem]:min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 tabular-nums'
