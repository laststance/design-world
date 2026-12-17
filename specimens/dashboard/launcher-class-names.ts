/**
 * The Tailwind classes of the launcher home specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import { PRESS_CLASS, RING_LIGHT_CLASS } from '../shared/screen-class-names.ts'

/** The shade and the ring every control of the launcher answers with. */
const ANSWER_CLASS = `${PRESS_CLASS} ${RING_LIGHT_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The sidebar: a white column that scrolls by itself. */
export const LAUNCHER_SIDEBAR_CLASS =
  'flex-col gap-1 overflow-y-auto border-r border-neutral-200 bg-white p-3 text-neutral-900'

/** A row of the navigation: the current one is a darker ground; a group's row carries a chevron at its end. */
export const NAV_ROW_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-neutral-800 hover:bg-neutral-100 aria-[current=page]:bg-neutral-200 aria-[current=page]:text-neutral-950 aria-[current=page]:hover:bg-neutral-300 ${ANSWER_CLASS}`

/** The rows that open under a group, set in from its row on a thin rule. */
export const NAV_CHILDREN_CLASS = 'my-0.5 ml-6 border-l border-neutral-200 pl-2'

/** The count chip at the end of a row. */
export const COUNT_CHIP_CLASS =
  'rounded-full border border-neutral-300 bg-white px-2 text-xs font-medium text-neutral-700'

/** The search field of the sidebar. */
export const SIDEBAR_SEARCH_CLASS = `h-10 any-pointer-coarse:h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 pr-3 pl-9 text-sm text-neutral-900 placeholder:text-neutral-600 ${RING_LIGHT_CLASS}`

/** The strip across the top of the page. */
export const LAUNCHER_STRIP_CLASS =
  'flex h-14 shrink-0 items-center gap-1 border-b border-neutral-200 bg-white px-3'

/** A round icon button of the strip. */
export const STRIP_BUTTON_CLASS = `relative grid size-10 any-pointer-coarse:size-11 shrink-0 cursor-pointer place-items-center rounded-full text-neutral-800 hover:bg-neutral-100 ${ANSWER_CLASS}`

/** The red count on the bell. */
export const BELL_COUNT_CLASS =
  'absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-red-700 px-1 text-xs font-semibold text-white'

/**
 * The track of the segmented tabs: a rounded grey bar that scrolls sideways on a phone, and fades its last 2.5rem so that
 * a segment cut at the edge reads as one of more (`DESIGN.md`, "A scroll area shows that more lies beyond its edge"). Its
 * end room is as wide as the fade, so the last segment stands clear of it once the bar is scrolled to its end. The bar
 * is no Tab stop of its own, though it scrolls (`tabIndex={-1}`: Firefox makes a box that scrolls one, #1102), so its
 * chosen tab is its one stop. A press on its gap still gives it the focus, and a key then draws the keyboard's ring
 * round it, which the mask would cut, so the bar drops the fade while it has the focus.
 */
export const TAB_TRACK_CLASS =
  'flex gap-1 overflow-x-auto rounded-xl bg-neutral-200 p-1 pe-10 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] focus-visible:[mask-image:none]'

/** A segment: the chosen one is a raised white tab. */
export const TAB_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 min-w-20 shrink-0 cursor-pointer items-center justify-center rounded-lg px-4 text-sm font-medium text-neutral-800 hover:bg-neutral-100 aria-selected:bg-white aria-selected:text-neutral-950 aria-selected:shadow-sm aria-selected:hover:bg-neutral-100 ${ANSWER_CLASS}`

/** An outlined button: a white ground and a grey edge. */
export const OUTLINE_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-900 hover:bg-neutral-100 ${ANSWER_CLASS}`

/** The page's main action: the one dark filled button, whose plus takes 2px less room on its side than its words do. */
export const MAIN_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-neutral-900 pr-4 pl-3.5 text-sm font-medium text-white hover:bg-neutral-700 ${ANSWER_CLASS}`

/**
 * The banner: a flat ink surface, the colour of the page's main button, with three folded sheets drawn at its end. It is the
 * launcher's own art, since the studio is called Weftquoll, in place of a stock gradient with circles (the review of #279,
 * `pr279-dr-102`).
 */
export const BANNER_CLASS =
  'relative isolate overflow-clip rounded-2xl bg-neutral-900 p-6 text-white'

/** The place of the three sheets: the banner's end, from 1024px, behind the words. */
export const BANNER_SHEETS_CLASS =
  'absolute top-1/2 right-10 -z-10 hidden h-44 w-64 -translate-y-1/2 lg:block'

/**
 * One folded sheet: a page with its foot corner cut and the cut folded back, drawn by a clip path and no picture. Each sheet
 * has its place, its turn and its paper colour, which the banner sets.
 */
export const BANNER_SHEET_CLASS =
  'absolute h-36 w-28 [clip-path:polygon(0_0,100%_0,100%_72%,72%_100%,0_100%)]'

/** The fold of a sheet: the corner that was cut, turned over, in a darker tone of the paper. */
export const BANNER_FOLD_CLASS =
  'absolute right-0 bottom-0 size-[28%] [clip-path:polygon(0_0,100%_0,0_100%)]'

/** A button on the banner: a pale one and an outlined one. */
export const BANNER_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 cursor-pointer items-center justify-center rounded-xl px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${PRESS_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** A card of Recent apps: a ring under the pointer and while a control inside it has the keyboard. */
export const APP_CARD_CLASS =
  'flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-4 hover:border-neutral-400 hover:ring-2 hover:ring-neutral-300 has-focus-visible:ring-2 has-focus-visible:ring-neutral-900 motion-safe:transition-shadow motion-safe:duration-150'

/** The button that fills the foot of a card. */
export const CARD_OPEN_CLASS = `flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-neutral-100 text-sm font-medium text-neutral-900 hover:bg-neutral-200 ${ANSWER_CLASS}`

/** The star toggle of a card: a round button whose pressed state fills the star. */
export const STAR_BUTTON_CLASS = `grid size-10 any-pointer-coarse:size-11 cursor-pointer place-items-center rounded-full text-neutral-700 hover:bg-neutral-100 aria-pressed:text-amber-600 ${ANSWER_CLASS}`

/** A white panel that holds a list or a project. */
export const PANEL_CLASS = 'rounded-2xl border border-neutral-200 bg-white p-4'
