/**
 * The Tailwind classes of {@link RadioRow}, the labelled row of choices that the specimens whose reader switches a
 * setting share. Only those specimens load this file, so a build that shows none of them holds no rule of these
 * classes (`class-names.ts` says why).
 */

/** The row: the setting's name, then its choices. */
export const RADIO_ROW_CLASS = 'flex flex-wrap items-center gap-x-3 gap-y-2'

/** The setting's name. */
export const RADIO_LABEL_CLASS = 'text-sm font-medium text-neutral-300'

/**
 * The group of choices: one track that holds them side by side. Its corners are 27px, half of the 54px of a row (a
 * choice of 44px, 4px of padding and a border of 1px on each side), so that a single row is a capsule and a second row,
 * where a phone's window has no room for the choices side by side, makes a rounded box and never an oval (the review of
 * #133, `K1`: a 358 by 102px oval at 390px). The choices' own round edge is concentric with it: 22px, and 4px of padding
 * and 1px of border make 27px.
 */
export const RADIO_GROUP_CLASS =
  'inline-flex flex-wrap gap-1 rounded-[27px] border border-white/10 bg-neutral-900 p-1'

/** One choice: a pill 44 px tall, filled when it is the one chosen, with a ring for the keyboard. */
export const RADIO_CHOICE_CLASS =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-medium text-neutral-300 select-none hover:bg-white/10 hover:text-neutral-50 active:brightness-[0.82] data-checked:bg-neutral-100 data-checked:text-neutral-950 data-checked:hover:bg-white data-checked:active:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/**
 * One choice of a row that is short of room: the same pill with 10 px less on each side and a letter of 13 px, so that
 * three choices of a setting such as "Use the list for" stand in one row in the 276 px a phone's stage leaves them, and
 * the group never wraps inside its round edge.
 */
export const RADIO_COMPACT_CHOICE_CLASS =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full px-1.5 text-[13px] font-medium text-neutral-300 select-none hover:bg-white/10 hover:text-neutral-50 active:brightness-[0.82] data-checked:bg-neutral-100 data-checked:text-neutral-950 data-checked:hover:bg-white data-checked:active:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/**
 * The look of a {@link RadioRow} that the page has made `inert` while a menu or a panel lies open over it: dimmed to
 * 0.6, as a locked item of these specimens is, with the default cursor on every part of it and no hover or press (a
 * press on it is the page's, which closes what is open, and the choice does not change). It stands on the element that
 * carries the `inert` attribute and does nothing to a row that is not inert; the dim fades in and out where motion is
 * welcome.
 */
export const INERT_RADIO_ROW_CLASS =
  'inert:pointer-events-none inert:opacity-60 inert:**:cursor-default motion-safe:transition-opacity motion-safe:duration-150'
