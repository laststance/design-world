/**
 * The Tailwind classes of the edge-handle drawer specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on a real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string.
 */

/** The ring of the keyboard: a white outline that stands 2px off the control. */
const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The app's region: the stage, the hub and the drawer between them, which is as high as the hub makes it. */
export const APP_CLASS =
  'relative flex min-h-dvh w-full shrink-0 overflow-hidden bg-neutral-950 text-neutral-100'

/** The hub: the panel the drawer hangs from. Below 768px it is the whole window, with a gutter for the handle. */
export const HUB_CLASS =
  'relative z-20 flex w-full shrink-0 flex-col gap-5 bg-neutral-900 py-4 pr-4 pl-9 md:w-[20rem] md:border-l md:border-white/10 md:pl-4 lg:w-[22rem]'

/** The drawer: it hangs off the hub's left edge, behind the hub while it is back, and slides out over the stage. */
export const DRAWER_CLASS =
  'invisible absolute inset-y-0 right-0 z-40 w-full translate-x-full overflow-y-auto border-white/10 bg-neutral-900 py-4 pr-4 pl-9 shadow-2xl shadow-black/60 outline-none data-open:visible data-open:translate-x-0 md:right-[20rem] md:z-10 md:w-[20rem] md:border-l md:pl-4 lg:right-[22rem] lg:w-[22rem] motion-safe:transition-[translate,visibility] motion-safe:duration-300 motion-safe:ease-out motion-safe:data-open:transition-[translate]'

/**
 * The edge handle: a small tab on the hub's inner edge that travels with the drawer's outer edge, and whose chevron
 * turns with the state. A stretched `::after` makes its target 44px wide, and `any-pointer-coarse` makes it taller. From
 * 768px the tab is 24px wide, and the `::after` is 48px wide and reaches 23px past its outer edge and 1px past its inner
 * one: an `::after` that ends 1px from the box's edge is a measure that rounds to that edge (43px in Firefox).
 */
export const HANDLE_CLASS = `group absolute top-44 left-0 z-50 grid h-16 w-8 cursor-pointer place-items-center rounded-r-xl border border-l-0 border-white/20 bg-neutral-800 text-neutral-100 after:absolute after:inset-y-0 after:left-0 after:w-11 after:content-[""] hover:bg-neutral-700 active:brightness-[.82] md:right-[20rem] md:left-auto md:w-6 md:rounded-l-xl md:rounded-r-none md:border-r-0 md:border-l md:after:-left-6 md:after:w-12 md:data-open:-translate-x-[20rem] lg:right-[22rem] lg:data-open:-translate-x-[22rem] motion-safe:transition-[translate,background-color,filter] motion-safe:duration-300 ${FOCUS_RING}`

/** The handle's chevron: it points toward the stage while the drawer is back, and away from it once it is out. */
export const HANDLE_CHEVRON_CLASS =
  'size-4 fill-none stroke-current stroke-2 motion-safe:transition-transform motion-safe:duration-300 group-aria-expanded:rotate-180'

/** A tile of the hub: a drawn picture over the game's title, the whole tile one button. The tile that the drawer shows is lit (`aria-expanded`), so its hover is one step brighter than its lit look. */
export const TILE_CLASS = `group flex min-h-11 w-full cursor-pointer flex-col gap-1.5 rounded-xl p-1 text-left hover:bg-white/10 active:brightness-[.82] aria-expanded:bg-white/10 aria-expanded:hover:bg-white/20 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${FOCUS_RING}`

/**
 * The section that holds the grid of tiles, as a size container, so that the grid's columns follow the room the hub
 * gives it and not the window (the hub is 342px, 320px or 352px wide, whatever the window is).
 */
export const TILE_SECTION_CLASS = '@container grid gap-2'

/**
 * The grid of tiles: two columns, and three once the section is 19.75rem (316px) wide. A tile of three columns takes
 * 101px at the least, which holds the longest title ("Word Orchard", 89px at 13px) on one line with the tile's
 * padding; the hub's 290px and 288px in a phone's and a tablet's window hold two columns, its 320px in a laptop's three.
 */
export const TILE_GRID_CLASS =
  'grid grid-cols-2 gap-2 @min-[19.75rem]:grid-cols-3'

/** The title under a tile's picture: one line, at the tile's edge, so that no title breaks over two lines. */
export const TILE_TITLE_CLASS =
  'text-xs leading-tight font-medium whitespace-nowrap text-neutral-100'

/** What is inside a tile or a button, which gives a little under a press (never the control itself). */
export const GIVE_CLASS =
  'motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** A quiet button of the hub or the drawer: 40px high with a mouse, 44px on a touch screen. */
export const QUIET_CLASS = `group inline-flex h-10 any-pointer-coarse:h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/15 active:brightness-[.82] aria-pressed:border-white/60 aria-pressed:bg-white/15 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${FOCUS_RING}`

/** A genre chip: a quiet button, rounder, which marks the one that is on with a tick and a brighter edge. */
export const CHIP_CLASS = `group inline-flex h-10 any-pointer-coarse:h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/20 px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[.82] aria-pressed:border-white aria-pressed:bg-white/15 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${FOCUS_RING}`

/** The search field of the hub. */
export const SEARCH_CLASS = `h-10 any-pointer-coarse:h-11 w-full rounded-lg border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 ${FOCUS_RING}`

/** The row that opens a collapsible section of the drawer: its title, and a chevron that turns when it opens. */
export const SECTION_TRIGGER_CLASS = `group flex min-h-12 w-full cursor-pointer items-center justify-between rounded-xl bg-white/5 px-4 text-left text-sm font-semibold text-neutral-50 hover:bg-white/10 active:brightness-[.82] motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${FOCUS_RING}`

/** The chevron of a section's row. */
export const SECTION_CHEVRON_CLASS =
  'size-4 shrink-0 fill-none stroke-current stroke-2 motion-safe:transition-transform motion-safe:duration-150 group-data-panel-open:rotate-180'

/** The words a section shows once it is open. */
export const SECTION_PANEL_CLASS =
  'mt-1 rounded-xl bg-white/5 px-4 py-3 text-sm text-neutral-200'

/** A chip of words that is no control: a tag or the age mark. */
export const TAG_CLASS =
  'inline-flex items-center rounded-full border border-white/20 px-2.5 py-0.5 text-xs font-medium text-neutral-100'

/** The pinned look of the handle's hover, for the key. */
export const PINNED_HOVER_CLASS = 'bg-neutral-700'

/** The pinned look of the keyboard's ring, for the key. */
export const PINNED_FOCUS_CLASS = 'outline-2 outline-offset-2 outline-white'

/** The pinned look of a press, for the key: the shade a pressed control takes. */
export const PINNED_PRESS_CLASS = 'brightness-[.82]'

/** The pictures of the games: a gradient each, so that no tile is a photograph of anything. */
export const ART_BY_ID: Readonly<Record<string, string>> = {
  'marble-mill': 'bg-gradient-to-br from-fuchsia-400 to-indigo-600',
  'tile-tumble': 'bg-gradient-to-br from-amber-300 to-orange-600',
  'word-orchard': 'bg-gradient-to-br from-lime-300 to-emerald-600',
  'cloud-hop': 'bg-gradient-to-br from-sky-300 to-blue-600',
  'bead-slide': 'bg-gradient-to-br from-rose-300 to-red-600',
  'lantern-run': 'bg-gradient-to-br from-yellow-200 to-purple-800',
  'kite-circuit': 'bg-gradient-to-br from-teal-200 to-cyan-700',
}
