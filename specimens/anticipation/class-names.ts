/**
 * The Tailwind classes of the anticipation specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why). The look of a control comes from
 * `../shared/transport-class-names.ts`, which the specimens that have a row of controls share.
 *
 * The icon's travel is the `translate` property, not `transform`: the move that runs (the Web Animations API, in
 * `use-run.ts`) animates `translate`, and the place the icon rests at is the same property, so the two never add up.
 */

import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
} from '../shared/transport-class-names.ts'

/** The column the specimen stands in: 46 rem at most, with room at the sides of a phone. */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-[46rem] min-w-0 flex-col gap-6 px-4 py-5 md:px-6'

/** The title of the page. */
export const TITLE_CLASS =
  'text-2xl leading-tight font-semibold text-neutral-50'

/** The sentence under the title: at most 37.75 rem wide. */
export const LEAD_CLASS = 'mt-3 max-w-[37.75rem] text-base text-neutral-300'

/** One cell of the page: a card that holds its heading and what it teaches. */
export const CELL_CLASS =
  'grid min-w-0 content-start gap-3 rounded-2xl border border-white/10 bg-neutral-900/60 p-4'

/** The two moves, side by side where the window is wide enough for two cells of 18 rem. */
export const MOVES_GRID_CLASS =
  'grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]'

/** The heading of a cell. */
export const CELL_HEADING_CLASS = 'text-sm font-semibold text-neutral-200'

/** A sentence of a cell. */
export const NOTE_CLASS = 'text-sm leading-snug text-neutral-300'

/** What a move is made of, in code type: it breaks anywhere, so that a narrow window never scrolls sideways. */
export const VALUE_CLASS =
  'font-mono text-[13px] leading-snug text-neutral-300 [overflow-wrap:anywhere]'

/** The group of the two buttons: no border and no padding of its own. */
export const CHOICE_GROUP_CLASS = 'm-0 min-w-0 border-0 p-0'

/** The name of the group, above its buttons. */
export const CHOICE_LEGEND_CLASS =
  'mb-2 p-0 text-sm font-semibold text-neutral-200'

/** The row of the two buttons: wrapping on a phone. */
export const CHOICE_ROW_CLASS = 'flex flex-wrap gap-2'

/**
 * One of the two buttons: the shared control of the specimens that have a row of controls (44 px tall, a hover, a
 * darker press, a white outline for the keyboard), and the look of the one the icons are in. The one the icons are in
 * (`aria-pressed`) has a blue edge and a dark blue surface, and its dot is filled; the other's dot is a ring. A hover and a
 * press on it are written again under `aria-pressed`, which would otherwise win over them.
 */
export const CHOICE_BUTTON_CLASS = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS} group aria-pressed:border-[#7cb7ff] aria-pressed:bg-[#14243a] aria-pressed:hover:border-[#7cb7ff] aria-pressed:hover:bg-[#1c3350] aria-pressed:active:border-[#7cb7ff] aria-pressed:active:bg-[#0b1626]`

/** The dot before a button's words: a ring, filled while the button is the one the icons are in. It is no name. */
export const CHOICE_DOT_CLASS =
  'size-3 shrink-0 rounded-full border-2 border-current group-aria-pressed:bg-current'

/**
 * A track the icon travels along: a size container, which the icon's length of run is written in (`cqw`). It clips what
 * lies beyond its edge, so that an icon whose place was written for a wider track (WebKit keeps it for a moment after the
 * window narrows) never lengthens the page's scrollable area.
 */
export const TRACK_CLASS =
  '@container relative h-16 overflow-hidden rounded-xl border border-[#4a4a4a] bg-[#0f0f0f]'

/** The line at the end of a track. */
export const FINISH_LINE_CLASS =
  'absolute inset-y-3 right-2.5 block w-0.5 rounded-[1px] bg-[#8a8a8a]'

/** The icon: 40 px, 18 px in from the start of its track. */
export const ICON_CLASS =
  'absolute top-[11px] left-[18px] block size-10 rounded-md bg-[#7cb7ff]'

/** Where an icon rests when no animation is on it: at the start of the track, or at its end. */
export const ICON_PLACE_CLASS = {
  start: '',
  end: 'translate-x-[calc(100cqw_-_76px)]',
} as const

/** The arrow on the icon: a triangle that points the way the icon goes. */
export const ARROW_CLASS =
  'absolute top-3 left-[15px] block size-0 border-y-8 border-l-12 border-y-transparent border-l-[#0a0a0a]'

/** The strip of the three poses: a row that wraps, each pose growing from 12 rem so that a pose left over takes the whole row. */
export const POSES_GRID_CLASS =
  'flex flex-wrap gap-3 [&>*]:min-w-0 [&>*]:flex-[1_1_min(100%,12rem)]'

/** One pose: a held track above its caption. */
export const POSE_CLASS = 'm-0 grid min-w-0 content-start gap-2'

/** A pose's caption. */
export const POSE_CAPTION_CLASS = 'text-[13px] leading-snug text-neutral-300'

/** The words at the start of a caption: the pose's number and name. */
export const POSE_NAME_CLASS = 'font-semibold text-neutral-50'

/** The outline of where the icon started, drawn on a held track. */
export const GHOST_CLASS =
  'absolute top-[11px] left-[18px] block size-10 rounded-md border-2 border-dashed border-[#4a4a4a]'

/** Where the icon is held in each of the three poses: leaning back, half way, settled at the end. */
export const POSE_PLACE_CLASS = {
  windUp: '-translate-x-3.5',
  move: 'translate-x-[calc(50cqw_-_38px)]',
  settle: 'translate-x-[calc(100cqw_-_76px)]',
} as const

/** The measure written beside the wind-up pose: a drawn arrow pointing left, then "14 px". */
export const MARK_CLASS =
  'absolute top-[21px] left-[66px] flex items-center gap-1 font-mono text-xs text-neutral-200'

/** A sample of the state key: a small track. */
export const SAMPLE_TRACK_CLASS =
  'relative block h-10 w-full overflow-hidden rounded-[14px] border border-white/15 bg-[#0f0f0f]'

/** The line at the end of a sample's track. */
export const SAMPLE_FINISH_CLASS =
  'absolute inset-y-2 right-2 block w-0.5 rounded-[1px] bg-[#8a8a8a]'

/** The icon on a sample's track. */
export const SAMPLE_ICON_CLASS =
  'absolute top-1.5 block size-6 rounded-md bg-[#7cb7ff]'

/** Where the icon stands on a sample's track: at the start, half way, or at the end. */
export const SAMPLE_PLACE_CLASS = {
  start: 'left-2',
  middle: 'left-1/2 -translate-x-1/2',
  end: 'right-4',
} as const

/** The outline of where the icon started, on a sample's track. */
export const SAMPLE_GHOST_CLASS =
  'absolute top-1.5 left-2 block size-6 rounded-md border-2 border-dashed border-white/30'

/** A sample's words and its track, one above the other. */
export const SAMPLE_STACK_CLASS = 'grid gap-1.5'

/** The dot of a button drawn on a sample of the state key: a ring, or filled. */
export const SAMPLE_DOT_CLASS =
  'size-2.5 shrink-0 rounded-full border-2 border-current'
