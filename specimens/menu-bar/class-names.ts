import { MENU_POPUP_CLASS } from '../shared/popup-class-names.ts'

/**
 * The Tailwind classes of the menu bar specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why). The menus' separators, group labels and marks
 * come from `../shared/popup-class-names.ts`; the popup and the items are the bar's own, since a bar's menus follow
 * rules that a button's menu does not (a switch is at once, and the outline is the keys').
 */

/**
 * The made-up window: a title strip, the menu bar and the note. Its 8 px corner is under the 12 px of the card that
 * holds it, which stands 17 px away.
 */
export const WINDOW_CLASS =
  'overflow-hidden rounded-lg border border-white/15 bg-neutral-950'

/** The window's title strip. It is only a picture of a title, so it takes no focus. */
export const TITLE_STRIP_CLASS =
  'flex items-center gap-2 border-b border-white/10 bg-neutral-900 px-3 py-2 text-sm font-medium text-neutral-200'

/** The menu bar: one horizontal strip of top-level triggers under the title strip. */
export const MENU_BAR_CLASS =
  'flex flex-wrap items-center gap-1 border-b border-white/10 bg-neutral-900/70 p-1'

/** The shape of a top-level trigger: 40 px tall with a mouse, 44 px on a device with a touch screen. */
export const BAR_TRIGGER_SHAPE_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm font-medium'

/**
 * A top-level trigger: quiet at rest, lighter under the pointer, held lit while its menu is open (`data-popup-open`),
 * with the focus ring the site's controls share.
 */
export const BAR_TRIGGER_CLASS = `${BAR_TRIGGER_SHAPE_CLASS} text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white data-popup-open:bg-white/20 data-popup-open:active:bg-neutral-950 data-popup-open:active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150`

/** The pinned look of a top-level trigger for the samples of the state key, one whole look for each state. */
export const PINNED_BAR_TRIGGER_CLASS = {
  rest: 'text-neutral-100',
  hover: 'bg-white/10 text-neutral-100',
  focus: 'text-neutral-100 outline-2 outline-offset-1 outline-white',
  open: 'bg-white/20 text-neutral-100',
} as const

/** The ruler above the note: a strip with tick marks. It is a picture, so it takes no focus. */
export const RULER_CLASS =
  'h-5 border-b border-white/10 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_15px,rgb(255_255_255/0.35)_15px,rgb(255_255_255/0.35)_16px)]'

/** The note: a few lines of made-up text in the window. */
export const NOTE_CLASS = 'grid gap-2 p-4 text-neutral-100'

/**
 * A sample of the state key that holds a whole bar. The triggers it holds have 6 px corners and stand 5 px in (4 px of
 * padding and 1 px of border), so its corner is 12 px: the held corner plus the room, as a concentric corner is.
 */
export const SAMPLE_BAR_CLASS =
  'flex items-center gap-0.5 rounded-xl border border-white/10 bg-neutral-900/70 p-1 [&>span]:px-2'

/**
 * The popup of one menu of the bar: the shared surface, with two changes of the bar's own.
 *
 * - A switch from a neighbour menu has no transition: the new menu is there at once, at full strength, and the old one is
 *   gone in the same frame, so that two menus are never on the screen together and the words of the old one never show
 *   through the new one. Base UI marks both popups `data-instant="group"` where the pointer or the focus moved to the
 *   neighbour's word.
 * - A close fades, and takes 100 ms where an opening takes 150 ms, so that the menu is out of the way sooner than it came.
 *
 * Under reduced motion no rule of the shared surface moves anything, so the close is one frame.
 */
export const BAR_POPUP_CLASS = `group/menu ${MENU_POPUP_CLASS} motion-safe:data-ending-style:duration-100 data-[instant=group]:transition-none data-[instant=group]:data-starting-style:scale-100 data-[instant=group]:data-starting-style:opacity-100`

/** The shape of an item of the bar's menus: 40 px tall with a mouse, 44 px on a device with a touch screen. */
const BAR_ITEM_SHAPE_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 cursor-default select-none items-center gap-2 rounded-md px-3 py-1.5 outline-0 data-disabled:pointer-events-none data-disabled:text-neutral-500 active:brightness-75'

/**
 * What the highlight of an item draws, by who lit it (`data-lit-by` on the popup, set from the reason of Base UI's
 * highlight):
 *
 * - The keys (an arrow, a typed letter, the opening of a menu) light the item with a fill and a 2 px outline inside it,
 *   which is how a keyboard reader finds the place they are at.
 * - The pointer lights it with the fill alone, and only where a pointer can hover, so that a tap leaves nothing lit and
 *   no outline stays on the row that a finger touched while the menu stays open.
 */
const BAR_ITEM_LIGHT_CLASS =
  'data-highlighted:text-white [@media(hover:hover)]:data-highlighted:bg-white/10 group-data-[lit-by=keys]/menu:data-highlighted:bg-white/10 group-data-[lit-by=keys]/menu:data-highlighted:outline-2 group-data-[lit-by=keys]/menu:data-highlighted:-outline-offset-2 group-data-[lit-by=keys]/menu:data-highlighted:outline-white/70'

/** An item of the bar's menus, whether it acts, ticks or is one of a group of radio items. */
export const BAR_ITEM_CLASS = `${BAR_ITEM_SHAPE_CLASS} text-neutral-100 ${BAR_ITEM_LIGHT_CLASS}`

/**
 * The pinned look of an item that the pointer lights, for the key's sample: the fill alone, written plain because a
 * still has no pointer to hover. The keys' highlight needs no class of its own: `data-highlighted` inside a popup that
 * says `data-lit-by="keys"` draws it, as on the real item.
 */
export const PINNED_POINTER_ITEM_CLASS = 'bg-white/10 text-white'
