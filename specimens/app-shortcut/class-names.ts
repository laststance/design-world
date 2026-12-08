/**
 * The Tailwind classes of the app shortcut specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that the menu marks with an attribute (`data-popup-open`, `data-highlighted`) or the page with `aria-disabled`
 * is written once. A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written
 * twice, once behind its own selector on the real icon and once pinned as plain classes on the sample of the state key.
 */

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import {
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'

import type { IconTone } from './home-screen-model.ts'

/** The wallpaper of the made-up home screen: a rounded panel with a soft gradient. */
export const HOME_PANEL_CLASS =
  'rounded-[25px] border border-white/10 bg-linear-to-b from-neutral-800 to-neutral-950 p-3 sm:p-4'

/**
 * The grid of icons: three to a row on a phone, six in one row from 640 px, and three again from 768 px, where the panel shares
 * the row with the card and is only about 230 px wide (six icons would touch and their names would overlap), until 1024 px.
 * While a quick-action menu is open (its icon's
 * wrapper carries `data-popup-open`) no icon takes a press: the menu's backdrop has the page, so a press lands on it and
 * closes the menu, and a test of touch targets does not count what the backdrop covers.
 */
export const ICON_GRID_CLASS =
  'grid grid-cols-3 gap-x-1 gap-y-3 sm:grid-cols-6 md:grid-cols-3 lg:grid-cols-6 has-data-popup-open:[&_button]:pointer-events-none'

/** The element that wraps an icon for the context menu: it carries `data-popup-open` while the menu is open. */
export const ICON_TRIGGER_CLASS = 'group block'

/** The shape of an icon's button: the glyph above the name, 44 px at the least in each direction. */
const ICON_SHAPE_CLASS =
  'relative flex w-full min-h-11 flex-col items-center gap-1.5 rounded-lg p-2 text-xs font-medium select-none'

/**
 * An icon's button. A lighter surface under the pointer and while the menu is open, a smaller icon while it is pressed
 * (the press that becomes a long press), a white outline for the keyboard, and a dim, still look for an app that is
 * updating.
 */
export const ICON_BUTTON_CLASS = `${ICON_SHAPE_CLASS} text-neutral-100 outline-0 hover:bg-white/10 active:brightness-[0.82] group-data-popup-open:bg-white/20 aria-disabled:opacity-60 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,scale] motion-safe:duration-150 motion-safe:active:scale-95 motion-safe:aria-disabled:active:scale-100`

/** The shape of an icon as the state key holds it still. */
export const PINNED_ICON_SHAPE_CLASS = ICON_SHAPE_CLASS

/** The pinned looks of an icon, one for each state of the key, each the whole look so that no two classes of one property meet. */
export const PINNED_ICON_CLASS = {
  rest: 'text-neutral-100',
  hover: 'bg-white/10 text-neutral-100',
  focus: 'text-neutral-100 outline-2 outline-offset-2 outline-white',
  press: 'scale-95 bg-white/20 text-neutral-100',
  open: 'bg-white/20 text-neutral-100',
  updating: 'text-neutral-100 opacity-60',
} as const

/** The square picture of an app: a letter on a colour, with the radius of a launcher icon. */
export const GLYPH_CLASS =
  'flex size-14 items-center justify-center rounded-2xl text-2xl font-bold shadow-lg shadow-black/40'

/** The colours of the glyphs: whole class names, each with a text colour that holds 4.5 to 1 on it. */
export const ICON_TONE_CLASS: Readonly<Record<IconTone, string>> = {
  emerald: 'bg-emerald-700 text-white',
  sky: 'bg-sky-700 text-white',
  amber: 'bg-amber-300 text-neutral-950',
  violet: 'bg-violet-700 text-white',
  rose: 'bg-rose-700 text-white',
  slate: 'bg-slate-700 text-white',
}

/** The quiet word under the name of an app that is updating. */
export const UPDATING_NOTE_CLASS = 'text-[13px] font-normal text-neutral-400'

/** A shortcut of the menu: a menu item with its picture and its words stacked. */
export const QUICK_ACTION_CLASS = `${MENU_ITEM_CLASS} gap-3`

/** The words of a shortcut: the title, and under it the quiet line. */
export const QUICK_ACTION_TEXT_CLASS = 'flex min-w-0 flex-col'

/** The quiet line under a shortcut's title. */
export const QUICK_ACTION_SUBTITLE_CLASS = 'text-xs text-neutral-400'

/** The card that says which screen the phone shows: a bordered panel beside the home screen. */
export const SCREEN_CARD_CLASS =
  'flex flex-col gap-3 rounded-[11px] border border-white/10 bg-neutral-950 p-4'

/**
 * The two columns from 768 px: the home screen and the card; one above the other below it. The card is as tall as its own
 * words (`items-start`), so that it is not stretched to the height of the home screen.
 */
export const HOME_LAYOUT_CLASS =
  'grid items-start gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'

/** The label above a card's words. */
export const CARD_LABEL_CLASS =
  'text-xs font-medium tracking-wide text-neutral-400'

/** The name of the screen on the card. */
export const CARD_SCREEN_CLASS = 'text-base font-semibold text-neutral-50'

/** The sample popup of the state key: a menu's surface without a position, as wide as its sample's column. */
export const SAMPLE_POPUP_CLASS =
  'w-full rounded-[13px] border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/** The button that returns to the home screen: the site's quiet button, dashed and dim while the home screen already shows. */
export const BACK_BUTTON_CLASS = `${QUIET_BUTTON_CLASS} self-start disabled:border-dashed disabled:text-neutral-500 disabled:hover:bg-white/5`

/**
 * The popup of the quick actions: the shared menu popup, with a white ring while the popup itself holds the focus (a menu
 * that the keyboard or the page opened has the focus on its box until an arrow key highlights a shortcut), so that the
 * focus is never held with nothing drawn.
 */
export const QUICK_ACTIONS_POPUP_CLASS = `${MENU_POPUP_CLASS} rounded-[13px]! focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`
