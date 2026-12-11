/**
 * The Tailwind classes that the whole-screen specimens share: the press, the focus rings and the place of a sidebar.
 * Only those specimens load this file, so a build that shows none of them holds no rule of these classes
 * (`class-names.ts` says why).
 */

/**
 * The press of a control: a shade (0.82 of its brightness, the site's own) that is not the hover's, and a give of what is
 * inside it (0.96, never the control itself, so that a press near its edge is not lost) that only a reader who welcomes
 * motion sees.
 */
export const PRESS_CLASS =
  'active:brightness-[0.82] motion-safe:*:transition-transform motion-safe:*:duration-150 motion-safe:active:*:scale-[0.96]'

/** The focus mark of a control on a dark ground: a white ring at an offset of 2 px. */
export const RING_DARK_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The focus mark of a control on a light ground: a near-black ring at an offset of 2 px. */
export const RING_LIGHT_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900'

/**
 * The slot a sidebar stands in. Below 768 px it is a box of no height at the top of the screen that the sidebar hangs
 * from, so that opening the sidebar lies over the page and moves nothing under the pointer; from 768 px it is no box
 * and the sidebar is a column of the screen.
 */
export const SIDEBAR_SLOT_CLASS = 'relative z-30 h-0 md:contents'

/**
 * Where a sidebar stands: over the page below 768 px (a panel 18 rem wide, at most 88 per cent of the window, as tall as
 * the window under the bar across the screen's top, `--top-height` of the slot), a column from there.
 */
export const SIDEBAR_PLACE_CLASS =
  'max-md:absolute max-md:top-0 max-md:left-0 max-md:h-[calc(100dvh-var(--top-height,0px))] max-md:w-[min(18rem,88vw)] md:h-auto md:w-64 md:shrink-0'
