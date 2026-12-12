/**
 * The Tailwind classes of the Waffle menu specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * Each look of the Apps button and of a tile is written twice on purpose: once behind its own selector (`hover:`,
 * `active:`, `data-popup-open:`, `aria-disabled:`) on the real control, and once pinned as plain classes on the
 * sample of the state key. A Tailwind class has to appear whole in a source file, so the two cannot be built from one
 * string.
 */

import type { AppTone } from './waffle-model.ts'

/** The top bar of the fake application: the current app on the left, the Apps button on the right. */
export const HEADER_CLASS =
  'flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 md:px-6'

/** The small square that stands for the application's mark at the start of the top bar. */
export const APP_MARK_CLASS = 'size-9 shrink-0 rounded-lg bg-neutral-200'

/**
 * The Apps button: nine dots in a round 44 px target. Hover, press and the open panel each paint the circle a little
 * paler; focus draws a white ring off its edge.
 */
export const WAFFLE_BUTTON_CLASS =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-neutral-300 hover:bg-white/10 hover:text-neutral-50 active:brightness-[0.82] data-popup-open:bg-white/20 data-popup-open:text-white data-popup-open:hover:bg-white/25 data-popup-open:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/** The pinned look of each state of the Apps button, on the samples of the state key. */
export const PINNED_WAFFLE_CLASS = {
  rest: 'text-neutral-300',
  hover: 'bg-white/10 text-neutral-50',
  focus: 'text-neutral-300 outline-2 outline-offset-2 outline-white',
  press:
    'text-neutral-300 [@media(hover:hover)]:bg-white/10 [@media(hover:hover)]:text-neutral-50 brightness-[0.82]',
  open: 'bg-white/20 text-white',
} as const

/** The base of a sample of the Apps button: its size and shape, with no paint. */
export const SAMPLE_WAFFLE_CLASS =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full'

/** The nine dots: three rows of three, 4 px each. */
export const DOT_GRID_CLASS = 'grid grid-cols-3 gap-[3px]'

/** One dot of the nine. */
export const DOT_CLASS = 'size-1 rounded-full bg-current'

/** The positioner of the panel: above the page. */
export const POSITIONER_CLASS = 'z-50 outline-none'

/**
 * The panel: a dark card with a hairline border and a deep shadow, 22 rem wide and never wider than the screen, as high
 * as the room under the button allows (it scrolls inside where the screen is short). It scales in from its anchor, and
 * only where motion is welcome.
 */
export const PANEL_CLASS =
  'max-h-[min(36rem,var(--available-height))] w-88 max-w-[calc(100vw-1rem)] origin-(--transform-origin) overflow-y-auto rounded-2xl border border-white/10 bg-neutral-900 p-3 text-neutral-100 shadow-2xl shadow-black/60 outline-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-safe:transition-[opacity,scale] motion-safe:duration-150'

/** The panel's top line: its title on the left, a short caption on the right. */
export const PANEL_HEAD_CLASS =
  'mb-2 flex items-center justify-between gap-3 px-1'

/** The panel's title. */
export const PANEL_TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The caption beside the title. */
export const PANEL_CAPTION_CLASS = 'text-xs text-neutral-300'

/** The grid of tiles, three to a row. */
export const GRID_CLASS = 'grid grid-cols-3 gap-1'

/**
 * A tile: a button at least 96 px tall, its picture above the app's one-word label. Hover and press answer a pointer and focus the
 * keyboard; the current app has a pale fill and a border, a locked one has a dashed border and dimmer words, and each
 * says so in a word under its name.
 */
export const TILE_CLASS =
  'flex min-h-24 w-full cursor-pointer flex-col items-center gap-1 rounded-xl border border-transparent px-1 pt-3 pb-2 text-center text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white aria-[current=true]:border-white/30 aria-[current=true]:bg-white/10 aria-[current=true]:hover:bg-white/15 aria-[current=true]:active:brightness-[0.82] aria-disabled:border-dashed aria-disabled:border-white/20 aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/** The pinned look of each state of a tile, on the samples of the state key. */
export const PINNED_TILE_CLASS = {
  rest: 'border-transparent',
  hover: 'border-transparent bg-white/10',
  focus: 'border-transparent outline-2 -outline-offset-2 outline-white',
  press:
    'border-transparent [@media(hover:hover)]:bg-white/10 brightness-[0.82]',
  current: 'border-white/30 bg-white/10',
  locked: 'border-dashed border-white/20 text-neutral-400',
} as const

/** The base of a sample of a tile: its size and shape, with no paint. */
export const SAMPLE_TILE_CLASS =
  'flex min-h-24 w-28 flex-col items-center gap-1 rounded-xl border px-1 pt-3 pb-2 text-center text-sm text-neutral-100'

/** The square behind a tile's icon. */
export const GLYPH_CLASS =
  'flex size-10 items-center justify-center rounded-[10px]'

/** The dimmer look of the icon of a locked app. */
export const LOCKED_GLYPH_CLASS = 'opacity-60'

/** The hues of an icon's square, by the app's tone. */
export const TONE_CLASS: Readonly<Record<AppTone, string>> = {
  sky: 'bg-sky-500/20 text-sky-200',
  amber: 'bg-amber-500/20 text-amber-200',
  emerald: 'bg-emerald-500/20 text-emerald-200',
  violet: 'bg-violet-500/20 text-violet-200',
  rose: 'bg-rose-500/20 text-rose-200',
  slate: 'bg-slate-500/25 text-slate-200',
}

/** A tile's name. */
export const TILE_NAME_CLASS = 'w-full truncate leading-5'

/** The word under a tile's name that says Current or Locked; its room is kept when it says nothing. */
export const TILE_NOTE_CLASS = 'min-h-4 text-xs text-neutral-300'

/** A placeholder tile while the apps come: an icon square and a name bar that breathe. */
export const SKELETON_TILE_CLASS =
  'flex min-h-24 flex-col items-center gap-2 px-1 pt-3'

/** The icon square of a placeholder. */
export const SKELETON_GLYPH_CLASS =
  'size-10 rounded-xl bg-white/10 motion-safe:animate-pulse'

/** The name bar of a placeholder. */
export const SKELETON_NAME_CLASS =
  'h-3 w-14 rounded-full bg-white/10 motion-safe:animate-pulse'

/** The panel's message when the workspace has no apps. */
export const EMPTY_PANEL_CLASS =
  'grid min-h-48 place-content-center gap-1 rounded-xl border border-dashed border-white/20 px-4 py-8 text-center'

/** The title of the empty message. */
export const EMPTY_TITLE_CLASS = 'text-base font-medium text-neutral-100'

/** The sentence under the empty message's title. */
export const EMPTY_TEXT_CLASS = 'text-sm text-neutral-300'

/** The name bar of a placeholder on the key, narrower so that three of them fit its column. */
export const SAMPLE_SKELETON_NAME_CLASS =
  'h-3 w-8 rounded-full bg-white/10 motion-safe:animate-pulse'

/** A sample of the empty panel, smaller than the real one. */
export const SAMPLE_EMPTY_CLASS =
  'grid min-h-24 w-full place-content-center gap-1 rounded-xl border border-dashed border-white/20 px-3 text-center'

/** A sample of the loading panel: three placeholders in a row. */
export const SAMPLE_SKELETON_ROW_CLASS = 'grid w-full grid-cols-3 gap-1'
