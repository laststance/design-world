/**
 * The Tailwind classes of the keyframe specimen. Only that specimen loads this file, so a build that shows none of it holds
 * no rule of these classes (`../shared/class-names.ts` says why). The look of a control comes from
 * `../shared/transport-class-names.ts`, which the specimens that have a row of controls share.
 */

/** The column the specimen stands in. */
export const PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/**
 * The status panel: the shared panel's look, with the room of its longest sentence. Below 48rem the first sentence and
 * the one Add writes take three lines, 98px, two more than the shared panel's 96px hold, so a press that wrote a
 * shorter one moved the controls under it 2px (#657); with less motion asked for, the first sentence takes 138px below
 * 30rem.
 */
export const STATUS_PANEL_ROOM_CLASS =
  'min-h-[6.125rem] rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 motion-reduce:max-[30rem]:min-h-[8.625rem] md:min-h-24'

/** A panel that holds the stage, the timeline or the values. */
export const PANEL_CLASS =
  'flex flex-col gap-3 rounded-xl border border-white/10 bg-neutral-900/60 p-3 sm:p-4'

/** The name of a panel. */
export const PANEL_TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The lane the box moves along. */
export const LANE_CLASS =
  'relative h-14 w-full overflow-hidden rounded-[11px] border border-white/15 bg-neutral-950'

/** The box that moves: its place and its opacity are set from the playhead, the opacity in the alpha of its fill so that its ring stays in sight. */
export const LIVE_BOX_CLASS =
  'absolute top-2 block size-10 rounded ring-2 ring-white'

/** An in-between frame drawn on the lane: a copy of the box with a dashed edge, its fill as solid as the box is at that time. */
export const GHOST_BOX_CLASS =
  'absolute top-3 block size-8 rounded-[2px] border border-dashed border-sky-200'

/** The marker of a keyframe on the lane: the pose the keyframe pins, outlined and numbered. */
export const POSE_MARK_CLASS =
  'absolute top-1 flex size-12 items-end justify-center rounded-md border-2 border-amber-300 bg-transparent pb-px text-[13px] font-semibold text-amber-200'

/** The timeline: a padded box that leaves room for the handles at both ends. */
export const TIMELINE_CLASS = 'relative px-[22px]'

/** The track the handles stand on: the box the pointer's place is measured against. */
export const TRACK_CLASS = 'relative h-[100px]'

/** The scrubber row: a full-width bar that takes the pointer and sets the playhead, and selects no text when it is dragged. */
export const SCRUBBER_CLASS =
  'absolute inset-x-[-22px] top-0 h-11 touch-none rounded-md select-none bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/**
 * The playhead's grip: a small white bar that sits on the scrubber at the playhead's time. It is a child of the track, as the
 * line is, so that both take their `left` from the track's width and stand on one line.
 */
export const PLAYHEAD_GRIP_CLASS =
  'pointer-events-none absolute top-1 block h-9 w-1.5 -translate-x-1/2 rounded-full bg-white'

/** The playhead's line, through both rows. */
export const PLAYHEAD_LINE_CLASS =
  'pointer-events-none absolute top-0 block h-[100px] w-px -translate-x-1/2 bg-white/70'

/** The row of keyframe handles under the scrubber. */
export const HANDLE_ROW_CLASS =
  'absolute inset-x-0 top-14 h-11 border-t border-white/10 select-none'

/**
 * A keyframe's handle: a diamond in a 44 px box, centred on its time. It shows a ring for the keyboard, a brighter
 * fill while it is selected and a fixed look while it is pinned to an end of the timeline.
 */
export const HANDLE_CLASS =
  'absolute top-0 flex size-11 -translate-x-1/2 touch-none items-center select-none justify-center rounded-md text-amber-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-[selected=true]:bg-white/15'

/** The diamond inside a handle. */
export const DIAMOND_CLASS =
  'pointer-events-none block size-4 rotate-45 border-2 border-amber-300 bg-neutral-950 data-[selected=true]:bg-amber-300'

/** The ruler under the track: the times at 0, 250, 500, 750 and 1000 ms. */
export const RULER_CLASS =
  'relative mt-1 h-4 text-xs text-neutral-300 tabular-nums'

/** One time of the ruler: centred under its place on the track. */
export const RULER_TIME_CLASS =
  'absolute top-0 -translate-x-1/2 whitespace-nowrap'

/** The words on the scrubber bar, which say what the bar is for. */
export const SCRUBBER_LABEL_CLASS =
  'pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-neutral-300 select-none'

/** The readout of the playhead. */
export const READOUT_CLASS = 'text-sm text-neutral-100 tabular-nums'

/** The row of sliders that set the selected keyframe's values. */
export const VALUES_CLASS = 'grid gap-3 sm:grid-cols-2'

/** One slider with its label and its number. */
export const VALUE_FIELD_CLASS = 'flex flex-col gap-1'

/** The label of a slider. */
export const VALUE_LABEL_CLASS =
  'flex items-baseline justify-between text-xs text-neutral-300'

/** The slider: 44 px tall, with the ring of the site's controls on focus. */
export const RANGE_CLASS =
  'h-11 w-full cursor-pointer accent-sky-400 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The text that says why the sliders are off. */
export const HINT_CLASS = 'text-xs text-neutral-300 tabular-nums'

/** The CSS the keyframes make, set in a code block that wraps instead of scrolling. */
export const CODE_CLASS =
  'rounded-lg border border-white/10 bg-neutral-950 p-3 font-mono text-xs break-words whitespace-pre-wrap text-neutral-200'

/** The note that says Play is off, under less motion. */
export const REDUCED_NOTE_CLASS =
  'rounded-lg border border-dashed border-white/25 p-3 text-sm text-neutral-200'

/** A small picture of the timeline for the state key: a track with its marks. */
export const MINI_TRACK_CLASS =
  'relative block h-10 w-36 rounded-md border border-white/15 bg-neutral-950'

/**
 * A keyframe's diamond in a picture of the key: the shape, with no fill. The fill is one of the two below, never both,
 * because two background classes on one element are settled by the order of the style sheet and the filled one lost
 * (the review of #220, `pr220-dr-101`).
 */
export const MINI_DIAMOND_CLASS =
  'absolute top-5 block size-3 -translate-x-1/2 rotate-45 border-2 border-amber-300'

/** The fill of a diamond that is not selected: the track's own dark, so that only its edge shows. */
export const MINI_DIAMOND_HOLLOW_CLASS = 'bg-neutral-950'

/** The fill of the selected diamond: filled amber, as the live keyframe is while it holds the selection. */
export const MINI_DIAMOND_FILLED_CLASS = 'bg-amber-300'

/** The playhead in a picture of the key. */
export const MINI_PLAYHEAD_CLASS =
  'absolute top-0 block h-full w-px -translate-x-1/2 bg-white'

/** The line under a picture in the key. */
export const MINI_CAPTION_CLASS = 'mt-1 block text-xs text-neutral-300'
