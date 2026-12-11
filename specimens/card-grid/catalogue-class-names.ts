/**
 * The Tailwind classes of the catalogue specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import { PRESS_CLASS, RING_LIGHT_CLASS } from '../shared/screen-class-names.ts'

/** The tints of the round icon tiles, eight of them, so that cards tell apart without pictures: a pale ground and its darker ink. */
export const TILE_TINTS = [
  'bg-violet-100 text-violet-700',
  'bg-sky-100 text-sky-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-700',
  'bg-teal-100 text-teal-700',
  'bg-indigo-100 text-indigo-700',
  'bg-orange-100 text-orange-800',
] as const

/** The category rail: a column from 768 px, a row of chips that scrolls by itself on a phone. */
export const RAIL_CLASS =
  'shrink-0 border-b border-neutral-200 bg-neutral-100 text-neutral-900 max-md:px-3 max-md:py-2 md:w-44 md:border-r md:border-b-0 md:p-3 md:overflow-y-auto'

/** The list of category rows inside the rail's fieldset. */
export const RAIL_LIST_CLASS =
  'flex gap-1 overflow-x-auto md:flex-col md:overflow-x-visible max-md:pr-8 max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)]'

/** The look of a category row: dark and filled when it is the chosen one, a lighter ground under the pointer (the row's label is the `group`, since the radio covers it and takes the pointer). */
export const CATEGORY_FACE_CLASS = `flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium text-neutral-800 group-hover:bg-neutral-200 peer-checked:bg-neutral-900 peer-checked:text-white peer-checked:group-hover:bg-neutral-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-neutral-900 motion-safe:transition-colors motion-safe:duration-150`

/** The search field: a full-width field with room for the magnifier at its start. */
export const SEARCH_FIELD_CLASS = `h-11 w-full rounded-lg border border-neutral-300 bg-white pr-3 pl-10 text-sm text-neutral-900 placeholder:text-neutral-600 ${RING_LIGHT_CLASS}`

/**
 * The scroller between the fixed heading and the fixed pager: only this box scrolls, and it is a stop of its own. It is as
 * wide as the screen's scrolling main, which clips what stands past it, so its ring is drawn inside its edge (`pr607-mi-103`,
 * DESIGN.md "A focus ring is never cut by a clipping ancestor").
 */
export const GRID_SCROLLER_CLASS = `min-h-0 flex-1 overflow-y-auto bg-neutral-50 bg-no-repeat p-4 [background-attachment:local,local,scroll,scroll] [background-image:linear-gradient(var(--color-neutral-50)_35%,transparent),linear-gradient(transparent,var(--color-neutral-50)_65%),linear-gradient(rgb(0_0_0/0.14),transparent),linear-gradient(to_top,rgb(0_0_0/0.18),transparent)] [background-position:0_0,0_100%,0_0,0_100%] [background-size:100%_36px,100%_36px,100%_14px,100%_18px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900`

/** The grid of cards: as many columns of at least 10 rem as fit, 12 px apart. */
export const GRID_CLASS =
  'grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] items-start gap-3'

/** A card: one white box, a ring while the title inside it has the keyboard, a lifted edge and a shade of grey under the pointer, so that the title's own box shows the hover. */
export const CARD_CLASS = `relative flex flex-col items-center gap-2 rounded-2xl border border-neutral-200 bg-white p-4 text-center hover:border-neutral-400 hover:bg-neutral-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-neutral-900 has-active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150`

/** The title of a card: a button whose box is stretched over the whole card, so that the card is one target; the pointer over the card underlines the title, which is the button's own mark of a hover. */
export const CARD_BUTTON_CLASS = `cursor-pointer text-sm font-semibold text-neutral-900 underline decoration-transparent underline-offset-4 after:absolute after:inset-0 after:rounded-2xl hover:decoration-neutral-900 focus-visible:outline-none motion-safe:transition-[text-decoration-color] motion-safe:duration-150`

/** The words under a title: three lines at most, and always the room of three, so that every card is as tall as the next. */
export const CARD_TEXT_CLASS =
  'line-clamp-3 min-h-15 text-sm leading-5 text-neutral-600'

/** The round tile at the head of a card. */
export const TILE_CLASS =
  'grid size-12 shrink-0 place-items-center rounded-full'

/** A button of the pager: 44 px square, a ring for the keyboard, dimmed and still a stop when there is no page that way. */
export const PAGER_BUTTON_CLASS = `grid size-11 cursor-pointer place-items-center rounded-lg border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100 aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:text-neutral-500 aria-disabled:hover:bg-white aria-disabled:active:brightness-100 ${PRESS_CLASS} ${RING_LIGHT_CLASS} motion-safe:transition-colors motion-safe:duration-150`
