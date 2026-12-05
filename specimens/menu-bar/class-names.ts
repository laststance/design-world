/**
 * The Tailwind classes of the menu bar specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why). The menus' popups and items come from
 * `../shared/popup-class-names.ts`.
 */

/** The made-up window: a title strip, the menu bar and the note. */
export const WINDOW_CLASS =
  'overflow-hidden rounded-xl border border-white/15 bg-neutral-950'

/** The window's title strip. It is only a picture of a title, so it takes no focus. */
export const TITLE_STRIP_CLASS =
  'flex items-center gap-2 border-b border-white/10 bg-neutral-900 px-3 py-2 text-sm font-medium text-neutral-200'

/** The menu bar: one horizontal strip of top-level triggers under the title strip. */
export const MENU_BAR_CLASS =
  'flex flex-wrap items-center gap-1 border-b border-white/10 bg-neutral-900/70 p-1'

/** The shape of a top-level trigger: 36 px tall, 44 px on a device with a touch screen. */
export const BAR_TRIGGER_SHAPE_CLASS =
  'relative inline-flex h-9 any-pointer-coarse:h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm font-medium'

/**
 * A top-level trigger: quiet at rest, lighter under the pointer, held lit while its menu is open (`data-popup-open`),
 * with the focus ring the site's controls share.
 */
export const BAR_TRIGGER_CLASS = `${BAR_TRIGGER_SHAPE_CLASS} text-neutral-100 hover:bg-white/10 active:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white data-popup-open:bg-white/20 motion-safe:transition-colors motion-safe:duration-150`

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

/** A sample of the state key that holds a whole bar. */
export const SAMPLE_BAR_CLASS =
  'flex items-center gap-0.5 rounded-md border border-white/10 bg-neutral-900/70 p-1 [&>span]:px-2'
