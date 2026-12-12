/**
 * The Tailwind classes of the Donut chart specimen with a palette menu: the card, the donut and its middle, the legend,
 * the menu whose rows draw their ramps and the pinned looks of the key of states. Only that specimen loads this file, so
 * a build that shows none of it holds no rule of these classes. A Tailwind class has to appear whole in a source file, so
 * each state's classes are written out in full. Every movement sits behind `motion-safe:` and every hover behind
 * `hover:`, which Tailwind answers only for a pointer that hovers.
 */

import { MENU_POPUP_CLASS } from '../shared/popup-class-names.ts'

/** The page: the card, the sentence and the key. */
export const PAGE_CLASS = 'flex flex-col gap-4 p-3 md:p-4'

/** The card that holds the chart and its menu. */
export const CARD_CLASS =
  'rounded-xl border border-white/10 bg-neutral-900/60 p-4'

/** The card's head: the title and the palette button. */
export const CARD_HEAD_CLASS =
  'flex flex-wrap items-center justify-between gap-3'

/** The card's title. */
export const TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The chart and the legend side by side from 768 px, one over the other below. */
export const CHART_GRID_CLASS =
  'mt-4 grid items-center gap-6 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]'

/** The donut's box: square, with the total laid over its middle. */
export const DONUT_BOX_CLASS = 'relative mx-auto aspect-square w-full max-w-72'

/** The donut's drawing. */
export const DONUT_CLASS = 'size-full'

/** One arc of the donut: its colour fades over 200 ms where motion is welcome. */
export const ARC_CLASS =
  'motion-safe:transition-[stroke] motion-safe:duration-200'

/** The number and its label in the donut's middle, as HTML over the drawing. */
export const CENTRE_CLASS =
  'pointer-events-none absolute inset-0 flex flex-col items-center justify-center'

/** The total. */
export const TOTAL_CLASS = 'text-4xl font-semibold text-neutral-50 tabular-nums'

/** The word under the total. */
export const TOTAL_WORD_CLASS = 'text-sm text-neutral-300'

/** The legend: one row for each segment, so that colour is never the only carrier of the data. */
export const LEGEND_CLASS = 'divide-y divide-white/10 text-sm'

/** One legend row: the colour, the team, its tickets and its share. */
export const LEGEND_ROW_CLASS =
  'grid min-h-10 grid-cols-[1rem_minmax(0,1fr)_3rem_3rem] items-center gap-3 py-1 text-neutral-100'

/** The colour square of a legend row. */
export const LEGEND_DOT_CLASS =
  'size-4 rounded-sm motion-safe:transition-[background-color] motion-safe:duration-200'

/** A number of a legend row, aligned on its right with digits of one width. */
export const LEGEND_NUMBER_CLASS = 'text-right text-neutral-100 tabular-nums'

/** The share of a legend row, a step quieter. */
export const LEGEND_SHARE_CLASS = 'text-right text-neutral-300 tabular-nums'

/** The line that says which palette is in force (a live region). */
export const NOTE_CLASS = 'min-h-5 text-sm text-neutral-200'

/**
 * The palette button's look at rest, which the live button and the key's "Menu closed" sample share: one row of the
 * words, the ramp and the chevron, 40 px with a mouse and 44 px under a finger.
 */
const TRIGGER_LOOK_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 min-w-44 items-center justify-between gap-3 rounded-md border border-white/20 bg-white/5 px-3 text-sm text-neutral-100'

/**
 * The palette button. On a phone it stands on its own row under the title, at the middle: a modal menu cuts a hole in
 * its backdrop where the button is, and the check that axe makes for an open modal (`isModalOpen`) reads five points of
 * the window (an eighth in from each corner, and the middle); a button that covers one of them takes the backdrop out of
 * that stack, and the focus guards of the menu, which are `aria-hidden` and focusable by design, are then reported
 * (`aria-hidden-focus`).
 */
export const TRIGGER_CLASS = `${TRIGGER_LOOK_CLASS} max-[30rem]:mx-auto hover:bg-white/10 active:brightness-[0.82] data-popup-open:border-white/60 data-popup-open:bg-white/15 data-popup-open:hover:bg-white/25 data-popup-open:active:bg-neutral-950 data-popup-open:active:border-white/15 data-popup-open:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]`

/**
 * The menu's popup: the shared menu surface, 15 rem wide, as tall as its eleven rows wherever the window leaves room for
 * them, and scrolling only where it does not. A cap of 30 rem cut the last row in half on a phone that had room to spare.
 * Where the window leaves it less room than its rows (the stage's 342 by 576px window), it scrolls, and a fade at its foot
 * says more lies below (`DESIGN.md`, "A scroll area shows that more lies beyond its edge"): a box of 1.5rem after its
 * rows that sticks to the foot of its window and stands under its last row once it is scrolled to its end.
 */
export const POPUP_CLASS = `${MENU_POPUP_CLASS} w-60 max-h-(--available-height) overflow-y-auto rounded-[14px]! after:pointer-events-none after:sticky after:bottom-0 after:block after:h-6 after:bg-linear-to-b after:from-transparent after:to-neutral-900 after:content-['']`

/** The ramp of a menu row: five swatches at the row's right end. */
export const SWATCHES_CLASS = 'ml-auto flex shrink-0 gap-0.5'

/** One swatch. */
export const SWATCH_CLASS = 'size-3.5 rounded-sm'

/** The words of Auto's row under its name, which say what Auto chose. */
export const AUTO_NOTE_CLASS = 'text-xs text-neutral-400'

/** A sample donut of the key. */
export const SAMPLE_DONUT_CLASS = 'size-24'

/** The shared shape of a sample menu row of the key, without its text colour. */
const SAMPLE_ROW_BASE_CLASS =
  'flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm whitespace-nowrap'

/** A sample menu row of the key, as the keyboard or the pointer has it. */
export const SAMPLE_ROW_CLASS = `${SAMPLE_ROW_BASE_CLASS} text-neutral-100`

/** A sample menu row, pinned as highlighted: a lighter ground and a line inside it. */
export const SAMPLE_ROW_ON_CLASS = `${SAMPLE_ROW_BASE_CLASS} bg-white/10 text-white outline-2 -outline-offset-2 outline-white/70`

/** A sample menu surface of the key. */
export const SAMPLE_MENU_CLASS =
  'rounded-[14px] border border-white/10 bg-neutral-900 p-1 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/**
 * A sample palette button of the key: the live button's look at rest, as wide as its words, its ramp and its chevron, at
 * the start of its cell (a grid would stretch it across the whole cell).
 */
export const SAMPLE_TRIGGER_CLASS = `${TRIGGER_LOOK_CLASS} justify-self-start whitespace-nowrap`
