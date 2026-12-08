/**
 * The Tailwind classes of the navigation rail specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real item (through `group-hover:` and `group-active:` of the button that holds
 * the indicator), and once pinned as plain classes on the sample of the state key. A Tailwind class has to appear whole
 * in a source file, so the two cannot be built from one string. A look that an attribute holds (`aria-current`,
 * `aria-disabled`) is written once: the sample carries the same attribute.
 */

/**
 * The window of the made-up app: the rail beside the content pane. It is a container, so that the expanded rail can
 * lie over the pane (and not push it to nothing) while the window is narrow. It is 32rem (512 px) high, which holds the
 * rail's parts whole: the menu button (48 px), the compose button (56 px) and the five destinations (348 px collapsed),
 * with 12 px between them and 12 px above and below, come to 500 px, and a window of 30rem squeezed the compose button
 * to 34 px. Its corner is 11px: the panel that holds it (12px, 17px away, in `shared/PopupDemoPage.tsx`) must stay the
 * rounder, and the compose button lies 13px inside it.
 */
export const FRAME_CLASS =
  '@container relative flex h-[32rem] overflow-hidden rounded-[11px] border border-white/10 bg-neutral-950'

/**
 * The place the rail keeps in the layout. In a wide window it is the width of the rail's window, which moves while the
 * rail opens and closes, so that the pane follows it. In a narrow one it is the width of the collapsed rail whichever
 * form the rail is in, because the expanded rail then lies over the pane.
 */
export const RAIL_SLOT_CLASS = 'relative z-10 shrink-0 @max-md:w-20'

/**
 * What both windows of the rail share: the clip, the line on the pane's side, the ground and the one transition. The
 * window is as wide as the form the rail is in and clips what is wider, and its width moves over 250 ms while the reader
 * allows motion, on one curve and one duration for both ways, so that a press in the middle of a move turns it round
 * from where it is (a transition, not a keyframe: it retargets).
 */
const RAIL_WINDOW_CLASS =
  'h-full overflow-hidden border-r border-white/10 bg-neutral-900 motion-safe:transition-[width,box-shadow] motion-safe:duration-250 motion-safe:ease-[cubic-bezier(0.2,0,0,1)]'

/**
 * The window's width is this specimen's subject (`DESIGN.md`, "Specimens: feedback, motion and states", "A movement is
 * drawn by the graphics processor"): the rail opens and closes by it, because the clip must follow the form the reader
 * asked for. The mark goes on the window, in this file, where the transition is written.
 */
export const RAIL_WINDOW_SUBJECT = { 'data-layout-motion': 'width' } as const

/** The window of the collapsed rail: 80 px wide. */
export const COLLAPSED_WINDOW_CLASS = `${RAIL_WINDOW_CLASS} w-20`

/**
 * The window of the expanded rail: 224 px wide. In a narrow window it lies over the pane with a shadow, and the slot
 * keeps the pane where it was.
 */
export const EXPANDED_WINDOW_CLASS = `${RAIL_WINDOW_CLASS} w-56 @max-md:absolute @max-md:inset-y-0 @max-md:left-0 @max-md:shadow-[8px_0_24px_rgb(0_0_0/0.55)]`

/**
 * The collapsed rail: 80 px wide, icons with their labels under them, centred. It is drawn at its own width whatever the
 * window's, so that a window that is still opening or closing shows it whole or cut, never squeezed.
 */
export const COLLAPSED_RAIL_CLASS =
  'flex h-full w-20 flex-col items-center gap-3 py-3'

/**
 * The expanded rail: 224 px wide, labels beside the icons. The two forms are different markup (a pill with the label
 * under the icon, a row with the label beside it), so a width that moved the rail itself would show the icons squeezed
 * and the labels cut between them. The rail therefore keeps its own width and the window in front of it moves: the form
 * the reader asked for is drawn at once at its final size and is uncovered, or covered, by the window's edge.
 */
export const EXPANDED_RAIL_CLASS =
  'flex h-full w-56 flex-col items-stretch gap-3 px-3 py-3'

/** The list of destinations: a column with room between the items. */
export const DESTINATION_LIST_CLASS = 'flex flex-col gap-3'

/** The shape of the button that opens or closes the rail's labels: a 48 px circle. */
const MENU_SHAPE_CLASS =
  'relative inline-flex size-12 shrink-0 items-center justify-center rounded-full text-neutral-100'

/** The menu button at the top of the rail: it looks like a quiet icon button and says `aria-expanded`. */
export const MENU_BUTTON_CLASS = `${MENU_SHAPE_CLASS} hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150`

/**
 * The floating action button of the rail's top slot, as a 56 px square with 10px corners (under the window's 11px, which
 * it lies 13px inside). It never gives way when the rail's column is short (`shrink-0`): a button squeezed under 44 px
 * is no target for a finger.
 */
export const FAB_CLASS =
  'inline-flex h-14 shrink-0 items-center justify-center gap-3 rounded-[10px] bg-sky-200 text-sky-950 hover:bg-sky-100 active:bg-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The width of the floating action button: a square when the rail is collapsed, the rail's width when it is expanded. */
export const FAB_WIDTH_CLASS = {
  collapsed: 'w-14',
  expanded: 'w-full px-5',
} as const

/**
 * The button of one destination: it fills its row, has no look of its own (its indicator draws the state), takes the
 * focus ring and says a destination that is off with a dim, crossed cursor.
 */
export const ITEM_BUTTON_CLASS =
  'group relative flex w-full cursor-pointer select-none rounded-3xl text-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-disabled:cursor-not-allowed aria-disabled:opacity-50'

/** The indicator when the item is at rest, and how the pointer changes it. */
export const INDICATOR_REAL_CLASS =
  'bg-transparent group-hover:bg-white/10 group-active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150'

/** The indicator of the current destination: a light pill, so that the current item stands out by more than colour. */
export const INDICATOR_SELECTED_CLASS =
  'bg-sky-300 text-neutral-950 group-hover:bg-sky-200 group-active:bg-sky-400 motion-safe:transition-colors motion-safe:duration-150'

/** The pinned look of the indicator for the samples of the state key, one look to a state. */
export const PINNED_INDICATOR_CLASS = {
  rest: 'bg-transparent',
  hover: 'bg-white/10',
  press: 'bg-white/20',
  selected: 'bg-sky-300 text-neutral-950',
} as const

/** The pill behind an icon in the collapsed rail: 56 by 32 px. */
export const COLLAPSED_PILL_CLASS =
  'relative flex h-8 w-14 items-center justify-center rounded-full'

/** The pill of an item in the expanded rail: the whole row, 56 px tall, with the icon and the label inside. */
export const EXPANDED_PILL_CLASS =
  'relative flex h-14 w-full items-center gap-3 rounded-full ps-4 pe-4'

/** The label under an icon in the collapsed rail. */
export const COLLAPSED_LABEL_CLASS = 'text-xs leading-4'

/** The label beside an icon in the expanded rail. */
export const EXPANDED_LABEL_CLASS = 'min-w-0 flex-1 truncate text-start text-sm'

/** The bold weight the current destination's label takes, so that it is marked by more than colour. */
export const SELECTED_LABEL_CLASS = 'font-semibold'

/** The count badge on an icon of the collapsed rail: a small red pill at the icon's top right. */
export const COUNT_BADGE_CLASS =
  'absolute -top-1 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-400 px-1 text-[13px] leading-none font-bold text-neutral-950'

/** The dot badge on an icon of the collapsed rail: a 8 px red dot with a ring that matches the rail. */
export const DOT_BADGE_CLASS =
  'absolute top-0 right-2 size-2 rounded-full bg-rose-400 ring-2 ring-neutral-900'

/** The count badge at the end of an expanded item: the same pill, in the row. */
export const ROW_COUNT_BADGE_CLASS =
  'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-400 px-1.5 text-xs leading-none font-bold text-neutral-950'

/** The dot badge at the end of an expanded item. */
export const ROW_DOT_BADGE_CLASS = 'size-2 rounded-full bg-rose-400'

/** The content pane: it takes what the rail leaves and scrolls on its own. */
export const PANE_CLASS = 'min-w-0 flex-1 overflow-y-auto p-5'

/** The heading of the pane. */
export const PANE_HEADING_CLASS = 'text-lg font-semibold text-neutral-50'

/** The list of rows in the pane. */
export const PANE_LIST_CLASS =
  'mt-3 divide-y divide-white/10 rounded-lg border border-white/10'

/** One row of the pane. */
export const PANE_ROW_CLASS = 'px-3 py-2.5 text-sm text-neutral-100'

/** The ring a pinned sample takes for the keyboard focus. */
export const PINNED_FOCUS_CLASS =
  'rounded-3xl outline-2 outline-offset-2 outline-white'
