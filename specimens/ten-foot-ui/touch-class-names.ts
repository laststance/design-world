/**
 * The Tailwind classes of the touch and pointer variant of the 10-foot UI entry. Only that variant loads this file, so a
 * build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer (`hover:`, `active:`) is written once on the real control and once pinned as plain
 * classes on the sample of the state key, because a Tailwind class has to appear whole in a source file. A look that an
 * attribute holds (`data-selected`, `aria-disabled`) is written once: the sample carries the same attribute.
 */

/** The phone: a rounded column the width of a handheld, with its own dark ground. */
export const PHONE_CLASS =
  'flex w-full max-w-sm flex-col gap-4 overflow-hidden rounded-2xl border border-white/20 bg-[radial-gradient(ellipse_at_30%_0%,#1f2a44_0%,#0b0f1a_70%)] pt-4 text-white'

/** A horizontal list of posters that a swipe scrolls and that snaps one poster at a time. */
export const RAIL_CLASS =
  'flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pt-1 pb-3 scroll-px-4 [scrollbar-width:thin]'

/**
 * The look every poster shares: 144 by 96 px, a button of any size above 44 px. Its corner is 14px, so that the 6px
 * corner of the "Selected" badge, 8px in from the edge (6px of offset and the 2px border), sits in a concentric corner.
 */
export const POSTER_BASE_CLASS =
  'relative flex h-24 w-36 shrink-0 snap-start cursor-pointer flex-col justify-end overflow-hidden rounded-[14px] border-2 border-transparent p-2 text-left text-sm leading-tight font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[translate,scale,filter,border-color] motion-safe:duration-150'

/** The looks a poster answers: a mouse lifts it, a finger sinks it, a selected one is ringed, a disabled one is dashed. */
export const POSTER_LIVE_CLASS =
  'hover:-translate-y-0.5 hover:border-white/60 active:brightness-90 motion-safe:active:scale-95 data-[selected=true]:border-emerald-300 aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-white/40 aria-disabled:opacity-60 aria-disabled:hover:translate-y-0 aria-disabled:active:scale-100 aria-disabled:active:brightness-100'

/** The pinned look of a poster in each state, for the samples of the state key. */
export const POSTER_PINNED_CLASS = {
  rest: '',
  hover: '-translate-y-0.5 border-white/60',
  pressed: 'scale-95 brightness-90',
  selected: 'border-emerald-300',
  disabled: 'border-dashed border-white/40 opacity-60',
} as const

/**
 * A button of the featured title: 44 px tall, in the page's control look. A mouse over it takes the hover shade, a press
 * takes the press shade (both are written with the paint, below, and stand outside the motion block, so a reader who asks
 * for less motion sees them too), and only the give of 0.96 stands under no preference for reduced motion. The shade and
 * the give ease over 150ms, and the transition names its properties.
 */
export const FEATURED_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,border-color,scale,filter] motion-safe:duration-150 motion-safe:active:scale-[0.96]'

/**
 * The play button's paint: white, a shade darker under the mouse, and darker still while pressed. White cannot get lighter,
 * so the hover is the first step down.
 */
export const FEATURED_PRIMARY_CLASS =
  'border-white bg-white text-neutral-950 hover:bg-neutral-200 active:bg-neutral-400'

/** The paint of the quieter featured button: a pane of light that the mouse brightens and a press sinks into the ground. */
export const FEATURED_SECONDARY_CLASS =
  'border-white/40 bg-white/10 text-white hover:border-white/60 hover:bg-white/20 active:brightness-[0.82]'

/** The tab bar at the foot of the phone: four 44 px tall tabs. */
export const TAB_BAR_CLASS =
  'grid grid-cols-4 border-t border-white/15 bg-black/30 pb-2'

/** A tab of the bar. */
export const TAB_CLASS =
  'inline-flex h-12 cursor-pointer items-center justify-center text-sm font-medium text-white/90 hover:bg-white/10 active:brightness-[0.82] data-[selected=true]:text-emerald-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/**
 * The strip that says what is showing, with a Close button. Its 10px of room above and below the 44px button, with the
 * border, are as wide as its 10px corner, so that the 8px corner of the button is under it.
 */
export const NOW_STRIP_CLASS =
  'mx-4 flex min-h-12 items-center justify-between gap-3 rounded-[10px] border border-emerald-300/50 bg-emerald-300/10 px-3 py-2.5 text-sm'

/** The table of what changes between the remote and the touch. */
export const CHANGE_ROW_CLASS =
  'grid gap-1 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 md:grid-cols-[9rem_1fr_1fr] md:gap-3'

/** The small name of a column of the table, on a phone where the columns stack. */
export const CHANGE_LABEL_CLASS =
  'text-xs font-semibold tracking-wide text-neutral-400 uppercase md:hidden'

/** A sample of the state key: a poster pinned in its size, which the narrow cell fits, at the poster's own corner. */
export const SAMPLE_POSTER_CLASS =
  'relative flex h-20 w-32 flex-col justify-end overflow-hidden rounded-[14px] border-2 border-transparent p-2 text-left text-xs leading-tight font-semibold text-white'
