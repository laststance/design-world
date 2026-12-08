/**
 * The Tailwind classes of the Bottom navigation specimen: the cards of the three working bars, the phone each bar stands
 * in, the items with their pill, badge and label, and the pinned looks of the key of states. Only that specimen loads this
 * file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why). Every
 * hover sits behind `hover:`, which Tailwind answers only for a pointer that hovers, and every movement behind
 * `motion-safe:`.
 */

/**
 * The cards of the three bars: one column, and three across from a panel 56rem wide, so that the three equal cards never
 * stand two and one (`DESIGN.md`, "Specimens: feedback, motion and states"). The columns count the panel's own width,
 * which the container query reads, and not the window's.
 */
export const BARS_CLASS = '@container grid'

/** The grid inside the container of {@link BARS_CLASS}. */
export const BARS_GRID_CLASS =
  'grid grid-cols-[minmax(0,1fr)] items-start gap-4 @min-[56rem]:grid-cols-3'

/** One bar's card: its heading, its sentence and its phone. Its corner is 10px, under the 12px panel that holds it. */
export const BAR_CARD_CLASS =
  'grid min-w-0 content-start gap-3 rounded-[10px] border border-white/10 bg-neutral-900 p-4'

/** A card's heading. */
export const BAR_HEADING_CLASS = 'text-sm font-semibold text-neutral-200'

/** The sentence under a card's heading. */
export const BAR_NOTE_CLASS = 'text-sm text-neutral-300'

/** The phone: a rounded frame (8px, under the 10px corner of its card) as wide as its card up to 18rem, with the bar at its foot. */
export const PHONE_CLASS =
  'grid w-full max-w-[18rem] overflow-clip rounded-lg border-2 border-neutral-600 bg-neutral-950'

/** The phone's screen, a picture of the place the bar is on: a title and two lines. */
export const SCREEN_CLASS = 'grid min-h-28 content-start gap-2 p-4'

/** The title of the screen: the name of the current destination. */
export const SCREEN_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** A line of the screen's drawn text. */
export const SCREEN_LINE_CLASS = 'h-2 rounded bg-neutral-800'

/** The short line of the screen's drawn text. */
export const SCREEN_SHORT_LINE_CLASS = 'h-2 w-3/5 rounded bg-neutral-800'

/** The bar: its items side by side in equal widths, under a hairline. */
export const BAR_LIST_CLASS =
  'grid auto-cols-fr grid-flow-col border-t border-white/15 bg-neutral-900'

/** What every item shares: the icon's pill over its label, 56px tall at least, so that a finger lands on the item, with 6px corners matching the phone frame's inner curve so an inset focus ring is never clipped at the bar's ends. */
export const ITEM_BASE_CLASS =
  'group grid min-h-14 content-center justify-items-center gap-0.5 rounded-md px-0.5 py-1.5 text-xs leading-[1.3] font-medium'

/** The look of the item that is not current: quiet words that light up under a pointer, and darken a shade while pressed. */
export const ITEM_REST_CLASS = 'text-neutral-300 hover:text-neutral-50'

/** The look of the current item: bright, bold words, so that it is marked by more than the colour of its pill. */
export const ITEM_CURRENT_CLASS = 'font-bold text-neutral-50'

/** What a real item adds: a hover lightens it and a press darkens it a shade (the current item too, whose pill and words are already at their brightest), its ring is drawn inside it (1px clear of the phone frame's inner edge and curve), and its colours ease where motion is welcome. */
export const ITEM_LIVE_CLASS =
  'cursor-pointer hover:brightness-[1.12] active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-sky-300 motion-safe:transition-[filter,color]'

/** The pill behind an icon, 48 by 28px, which is also what holds the badge. */
export const PILL_CLASS =
  'relative grid h-7 w-12 place-items-center rounded-full motion-safe:transition-colors'

/** The pill of an item that is not current: nothing, then a faint fill under a pointer. */
export const PILL_REST_CLASS = 'group-hover:bg-white/10'

/** The pill of the current item: solid, with a dark icon. */
export const PILL_CURRENT_CLASS = 'bg-sky-300 text-neutral-950'

/** The count badge: a number on the icon's top right corner. */
export const BADGE_COUNT_CLASS =
  'absolute -top-1 -right-0.5 h-[18px] min-w-[18px] rounded-full bg-red-300 px-[5px] text-center text-xs leading-[18px] font-bold text-neutral-950'

/** The dot badge: a small disc that says something is new and gives no count. */
export const BADGE_DOT_CLASS =
  'absolute top-0 right-2 size-2.5 rounded-full bg-red-300'

/** The status line under the bars: what the last press did. */
export const STATUS_CLASS = 'text-sm text-neutral-300'

/** The pinned look of a key sample's item for a state: what the pointer, the keyboard or a finger would do, held on by classes. */
export const PINNED_ITEM_CLASS = {
  rest: '',
  hover: 'text-neutral-50',
  focus: 'outline-2 -outline-offset-3 outline-sky-300',
  press: 'brightness-[0.82]',
  current: '',
} as const

/** The pinned look of a key sample's pill for a state. */
export const PINNED_PILL_CLASS = {
  rest: '',
  hover: 'bg-white/10',
  focus: '',
  press: '',
  current: '',
} as const

/** The surface a key sample's item stands on: the bar's own. */
export const SAMPLE_SURFACE_CLASS =
  'inline-grid auto-cols-[6rem] rounded-lg border border-white/15 bg-neutral-900'
