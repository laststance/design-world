import { FOOT_FADE_ON_NEUTRAL_950_CLASS } from '../shared/foot-fade-class-names.ts'

/**
 * The Tailwind classes of the pull to refresh specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The ring the keyboard's focus draws on every control: a white outline that stands off its edge. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** A quiet button of the demo controls: 44 px tall, answered by hover, press and the keyboard's ring. */
export const BUTTON_CLASS = `inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/50 hover:bg-white/10 active:brightness-[0.82] ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/**
 * The Refresh button, the keyboard's and the mouse's way to what the pull does: 44 px tall, its icon before its name, so
 * the icon's side (`pl-3.5`) has 2px less room than the words' side (`pr-4`).
 */
export const REFRESH_BUTTON_CLASS = `inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md border border-white/25 bg-white/5 pl-3.5 pr-4 text-sm font-medium text-neutral-50 hover:border-white/50 hover:bg-white/10 active:brightness-[0.82] ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The look of the Refresh button held still, for the key's samples. */
export const SAMPLE_REFRESH_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-white/25 bg-white/5 pl-3.5 pr-4 text-sm font-medium text-neutral-50'

/** The look of a quiet button held still, for the key's samples. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-medium text-neutral-50'

/** The page of the fake application: the board's column, then the state key at the page's whole width. */
export const PAGE_CLASS =
  'flex w-full flex-col gap-5 px-4 py-5 text-neutral-100 md:px-6'

/** The column the board stands in, at the reading width. */
export const COLUMN_CLASS = 'flex w-full max-w-2xl flex-col gap-4'

/** The board's title and its Refresh button, on one row that wraps on a narrow screen. */
export const HEADER_CLASS = 'flex flex-wrap items-center justify-between gap-3'

/** The box of the demo controls, which are no part of the pattern: they make the states happen on request. */
export const DEMO_BOX_CLASS =
  'flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-white/25 p-3'

/** A switch of the demo controls: a label around a native check box, 44 px tall. */
export const SWITCH_LABEL_CLASS = `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white`

/** The check box inside a switch label: large enough to press. */
export const SWITCH_BOX_CLASS = 'size-5 accent-amber-400'

/** The status panel: the phase's name and the live region. It keeps room for the longest sentence. */
export const STATUS_PANEL_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 text-sm'

/**
 * The window of the board: the indicator stands at its top, behind the list that moves down to show it. It clips
 * nothing itself, so that the ring of the scroller inside it shows whole around its edge.
 */
export const WINDOW_CLASS =
  'relative h-[26rem] rounded-lg border border-white/15 bg-neutral-900'

/** The indicator's place at the top of the window, out of the way of the pointer. */
export const INDICATOR_CLASS =
  'pointer-events-none absolute inset-x-0 top-0 flex h-[4.5rem] flex-col items-center justify-center gap-1 text-sm text-neutral-200'

/** The indicator's ring with its arrow, which turns with the pull and spins while the board refreshes. */
export const INDICATOR_ICON_CLASS = 'size-6 text-neutral-50'

/**
 * The scroller that holds the list: a focusable, named region that fills the window and clips the moving list to the
 * window's rounded corners. Its ring stands outside it, where no row of the list can cover it. It never passes a scroll
 * on to the page (`overscroll-contain`), so that a pull at its top never reaches the browser's own refresh of the page.
 */
export const SCROLLER_CLASS = `relative h-full overflow-y-auto overscroll-contain rounded-[7px] ${FOCUS_RING_CLASS} ${FOOT_FADE_ON_NEUTRAL_950_CLASS}`

/**
 * What a finger may do on the scroller at its top: slide sideways or scroll the list on, but not pull it down, which
 * the specimen takes itself. Away from the top a finger scrolls the list both ways.
 */
export const AT_TOP_TOUCH_CLASS = 'touch-pan-x touch-pan-down'

/** What a finger may do on the scroller away from its top: scroll the list both ways. */
export const AWAY_FROM_TOP_TOUCH_CLASS = 'touch-pan-y'

/**
 * The list's layer, which moves down by `transform` with the pull. It follows the finger at once while the pull lasts
 * (`data-dragging`), and eases back up after the release, only for a reader who welcomes motion.
 */
export const LIST_LAYER_CLASS =
  'relative bg-neutral-900 motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out data-dragging:transition-none data-dragging:select-none'

/** One notice: a row of 56 px at least, with a hairline between rows. */
export const ROW_CLASS =
  'flex min-h-14 items-start justify-between gap-3 border-b border-white/10 px-3 py-2'

/** The title of a notice. */
export const ROW_TITLE_CLASS = 'min-w-0 break-words text-base text-neutral-50'

/** Who posted a notice and when. */
export const ROW_META_CLASS = 'text-sm text-neutral-300'

/** The New tag of a notice the last refresh brought: a word, so that colour is never the only mark. */
export const NEW_TAG_CLASS =
  'shrink-0 rounded border border-amber-300/60 px-2 py-0.5 text-sm text-amber-100'

/** The panel at the top of the list that says a refresh failed, with Try again. */
export const ERROR_CLASS =
  'flex flex-col items-start gap-2 border-b border-red-400/40 bg-red-950/40 px-3 py-3 text-sm text-red-100'
