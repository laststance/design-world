/**
 * The Tailwind classes of the tinted tab sidebar specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import { PRESS_CLASS, RING_DARK_CLASS } from '../shared/screen-class-names.ts'

import type { BrowserSpace } from './tinted-tabs-model.ts'

/** What a space gives the screen: the sidebar's tint, the colours of the blurred page, and its dot. */
export const SPACE_TINT: Readonly<
  Record<
    BrowserSpace['id'],
    { readonly sidebar: string; readonly page: string; readonly dot: string }
  >
> = {
  work: {
    sidebar: 'bg-indigo-950/85',
    page: 'from-indigo-500/60 via-violet-500/30 to-sky-400/50',
    dot: 'bg-indigo-400',
  },
  home: {
    sidebar: 'bg-emerald-950/85',
    page: 'from-emerald-500/60 via-lime-500/25 to-teal-400/50',
    dot: 'bg-emerald-400',
  },
  trips: {
    sidebar: 'bg-rose-950/85',
    page: 'from-rose-500/60 via-orange-500/30 to-amber-400/50',
    dot: 'bg-rose-400',
  },
}

/**
 * The sidebar: a translucent column in the space's tint, which scrolls by itself. On a phone it is a panel of one height
 * for every space, the dots at its foot as on a laptop, where it fills the screen's height: a sidebar as tall as its list
 * lifted the dots from under the finger when a space with fewer tabs came. It takes no part in the window's scroll
 * anchoring: a browser that anchored the window to one of its rows scrolled the page by the rows' move when a space changed
 * them, and the dot just pressed went with the page. In a short window (a phone's stage, 576px) it keeps at least the
 * height that shows the selected tab of the first space whole above its dots: at 78% of the window the sidebar cut the
 * selected Roadmap at its foot, under the page card (#771), and the page card then stands below the fold of the page.
 */
export const BROWSER_SIDEBAR_CLASS =
  'flex-col gap-2 overflow-y-auto p-3 text-neutral-100 backdrop-blur-xl [overflow-anchor:none] motion-safe:transition-colors motion-safe:duration-300 max-md:h-[78dvh] max-md:min-h-[min(33rem,calc(100dvh-4rem))] md:w-72 md:shrink-0'

/** A control of the sidebar's top row: the hide toggle, 40 px with a mouse and 44 px under a finger. */
export const BROWSER_ICON_BUTTON_CLASS = `grid size-10 any-pointer-coarse:size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-neutral-100 hover:bg-white/15 ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The address field: a rounded field on a lighter ground with the whole width of the column. */
export const ADDRESS_FIELD_CLASS =
  'h-10 any-pointer-coarse:h-11 w-full rounded-xl bg-white/15 px-3 text-sm text-white placeholder:text-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** A pinned tile: a button holding one icon, which the current one marks with a white ring. */
export const PINNED_TILE_CLASS = `grid h-14 w-full cursor-pointer place-items-center rounded-xl bg-white/15 hover:bg-white/25 aria-[current=true]:bg-white/30 aria-[current=true]:shadow-[inset_0_0_0_2px_white] ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** An empty pinned slot: a dashed outline that takes no press. */
export const EMPTY_SLOT_CLASS =
  'h-14 rounded-xl border border-dashed border-white/30'

/** A row of the tab list: a folder row or a tab row, the current tab lit and heavier. */
export const TAB_ROW_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl px-2 text-left text-sm text-neutral-100 hover:bg-white/15 aria-[current=true]:bg-white/25 aria-[current=true]:font-medium aria-[current=true]:text-white aria-[current=true]:hover:bg-white/35 ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The tabs inside an open folder, set in from the folder's row. */
export const FOLDER_TABS_CLASS =
  'ml-3 flex flex-col gap-0.5 border-l border-white/20 pl-1'

/** The label of the space over its tabs. */
export const SPACE_LABEL_CLASS =
  'flex items-center gap-2 px-1 pt-1 text-xs font-medium text-neutral-200'

/** The row of space dots at the foot of the sidebar. */
export const SPACE_DOTS_CLASS =
  'mt-auto flex items-center justify-center gap-1 pt-2'

/** The page area: the blurred page, whose colours follow the space. */
export const BROWSER_PAGE_CLASS =
  'relative isolate flex min-h-28 flex-1 overflow-hidden bg-neutral-900'
