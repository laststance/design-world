/**
 * The Tailwind classes the drawer's specimens share (Overlay, Push and Inline): only they load this file, so a build
 * that shows none of them holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/**
 * A row's opener: the file's name as a button whose hit area covers the whole row. The row's shade sits on the stretched
 * `::after`, so that it follows the hit area: a shade lighter under the pointer (`hover:` stands under
 * `@media (hover: hover)`), a stronger one while pressed (outside the motion block, so a reader who asked for less
 * motion sees the press too), and a hand for the cursor. The shade eases over 150 ms where motion is welcome; the
 * button carries the transition as well, so that its own computed style says that it eases.
 */
export const ROW_OPENER_CLASS =
  'cursor-pointer rounded-sm text-left text-[15px] font-medium text-neutral-50 outline-none after:absolute after:inset-0 after:rounded-md after:content-[""] hover:after:bg-white/5 active:after:bg-white/10 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-white motion-safe:transition-colors motion-safe:duration-150 motion-safe:after:transition-colors motion-safe:after:duration-150'

/**
 * The shade a row's opener has in each state, held on by plain classes for the key's samples. The values are those of
 * {@link ROW_OPENER_CLASS}: its hover and its press, and its focus mark.
 */
export const PINNED_ROW_CLASS = {
  rest: '',
  hover: 'after:bg-white/5',
  focus: 'after:outline-2 after:-outline-offset-2 after:outline-white',
  press: 'after:bg-white/10',
} as const

/**
 * The curve of every drawer's motion: the site's own `--ease-out`, `cubic-bezier(0.16, 1, 0.3, 1)`, where motion is
 * welcome. The scrim of a modal drawer takes the same curve (`../shared/modal-class-names.ts`), so that the panel and the
 * scrim arrive and leave together.
 */
export const DRAWER_EASE_CLASS = 'motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]'

/**
 * The list of the drawers' key: as many columns of at least 18rem as the room holds, and one where it holds less. With
 * nothing beside the list that is two columns from a 768px window and three from 1024px, as the shared list has them.
 * The room is the scrolling area beside the drawer's panel, which is narrower than the window while Push or Inline is
 * open, so the shared list's breakpoints, which count the window, would squeeze a column.
 */
export const DRAWER_KEY_LIST_CLASS =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-3'

/**
 * One state of the drawers' key: the sample, 9.5rem wide, and its words beside it, which go under it where the words
 * would have less than 10rem.
 */
export const DRAWER_KEY_ITEM_CLASS =
  'flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg border border-white/10 bg-neutral-900/50 p-3 [&>div:first-child]:w-[9.5rem] [&>div:first-child]:shrink-0 [&>div:last-child]:min-w-[10rem] [&>div:last-child]:flex-1'

/** The picture of a screen in the key: a window with a list in it, which a drawer's state is drawn on. */
export const MINI_SCREEN_CLASS =
  'relative flex h-24 w-full overflow-hidden rounded-md border border-white/10 bg-neutral-950'

/** The picture of a narrow screen in the key (below 768 px): the list on top and the panel under it. */
export const MINI_NARROW_SCREEN_CLASS =
  'relative flex h-24 w-16 flex-col overflow-hidden rounded-md border border-white/10 bg-neutral-950'

/** The list in a picture of a screen: three rows. */
export const MINI_LIST_CLASS = 'flex min-w-0 flex-1 flex-col gap-1.5 p-2'

/** One row of the list in a picture of a screen. */
export const MINI_ROW_CLASS = 'h-2.5 rounded-sm bg-white/15'

/** The panel in a picture of a screen, beside the list. */
export const MINI_PANEL_BESIDE_CLASS =
  'flex w-2/5 shrink-0 flex-col gap-1.5 border-l border-white/10 bg-neutral-900 p-2'

/** The panel in a picture of a narrow screen, under the list. */
export const MINI_PANEL_BELOW_CLASS =
  'flex h-2/5 shrink-0 flex-col gap-1.5 border-t border-white/10 bg-neutral-900 p-2'

/** The panel of a modal drawer in a picture of a screen: over the list at the right edge, with its shadow. */
export const MINI_PANEL_OVER_CLASS =
  'absolute inset-y-0 right-0 flex w-2/5 flex-col gap-1.5 border-l border-white/10 bg-neutral-900 p-2 shadow-[-8px_0_16px_rgb(0_0_0/0.5)]'

/** The panel of a modal drawer part way through a swipe to the right: pulled along by half of its own width. */
export const MINI_PANEL_SWIPED_CLASS = `${MINI_PANEL_OVER_CLASS} translate-x-1/2`

/** The scrim over the list in a picture of a modal drawer. */
export const MINI_SCRIM_CLASS = 'absolute inset-0 bg-black/60'

/** The scrim part way through a swipe: fading with the panel's way out. */
export const MINI_SCRIM_FADING_CLASS = 'absolute inset-0 bg-black/30'

/** The heading line of a panel in a picture of a screen. */
export const MINI_TITLE_CLASS = 'h-2 w-3/5 rounded-sm bg-neutral-100'

/** A line of a panel's text in a picture of a screen. */
export const MINI_LINE_CLASS = 'h-1.5 rounded-sm bg-white/25'

/** The arrow of a swipe, over the dimmed list. */
export const MINI_SWIPE_ARROW_CLASS =
  'absolute top-1/2 left-[45%] size-5 -translate-y-1/2 text-white'

/**
 * A row of the list as the key draws it, the size of the key's sample column: the same icon, name and kind line as a
 * real row, and a stretched `::after` for the shade a state holds on it.
 */
export const SAMPLE_ROW_CLASS =
  'relative flex items-center gap-2 rounded-md px-2 py-2 after:pointer-events-none after:absolute after:inset-0 after:rounded-md after:content-[""]'
