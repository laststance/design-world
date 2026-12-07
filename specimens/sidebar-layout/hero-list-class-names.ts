/**
 * The Tailwind classes of the source list with a hero action specimen. Only that specimen loads this file, so a build that
 * shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import { PRESS_CLASS, RING_DARK_CLASS } from '../shared/screen-class-names.ts'

/**
 * The window: a rounded gradient panel that the round button overhangs at its lower edge. Its corner is 32px, so that a
 * row of the source list, at the real 16px radius and 16px in from the edge, sits in a concentric corner (16px + 16px).
 */
export const UTILITY_WINDOW_CLASS =
  'relative flex min-h-0 min-w-0 flex-1 flex-col rounded-[2rem] bg-linear-to-br from-teal-700 via-cyan-800 to-indigo-950 text-white ring-1 ring-white/20 md:flex-row'

/** The source list: a column at the start from 768 px, a row of icons that scrolls by itself on a phone. */
export const SOURCE_LIST_CLASS =
  'flex min-w-0 shrink-0 flex-col gap-2 px-3 pt-3 pb-1 md:w-56 md:py-5 md:pr-2 md:pl-4'

/** A row of the source list: the icon and the words from 768 px, the icon alone on a phone; the current row is a glass pill. */
export const SOURCE_ROW_CLASS = `flex size-11 shrink-0 cursor-pointer items-center justify-center gap-3 rounded-2xl text-sm font-medium text-white/90 hover:bg-white/10 aria-[current=page]:bg-white/20 aria-[current=page]:text-white aria-[current=page]:ring-1 aria-[current=page]:ring-white/35 aria-[current=page]:hover:bg-white/30 md:h-11 md:w-full md:justify-start md:px-3 ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The round primary button: a white disc with dark words, which straddles the window's lower edge. */
export const ROUND_BUTTON_CLASS = `absolute bottom-[-3rem] left-1/2 -ml-12 grid size-24 cursor-pointer place-items-center rounded-full bg-white text-lg font-semibold text-teal-950 shadow-[0_10px_30px_rgb(0_0_0/0.45)] hover:bg-teal-50 ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The glossy illustration: an orb drawn with gradients, with a soft shadow under it. */
export const ORB_CLASS =
  'relative size-32 rounded-full bg-[radial-gradient(circle_at_32%_26%,#ffffff_0%,#a7f3e8_16%,#2dd4bf_46%,#0e7490_100%)] shadow-[0_24px_40px_rgb(0_0_0/0.35)] md:size-40'
