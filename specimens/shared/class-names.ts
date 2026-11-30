/**
 * The Tailwind classes the specimens share, so that every variant's fake application looks and responds alike and
 * a sibling never repeats another's styles.
 */

/** A row's opener: the file's name as a button whose hit area covers the whole row. */
export const ROW_OPENER_CLASS =
  'rounded-sm text-left text-[15px] font-medium text-neutral-50 outline-none after:absolute after:inset-0 after:content-[""] focus-visible:after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-white'

/** A quiet button of the fake application (Close, Cancel, a row's action): 44px tall on a device with a touch screen. */
export const QUIET_BUTTON_CLASS =
  'relative inline-flex h-9 shrink-0 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The main button of a dialog (the answer that acts). */
export const STRONG_BUTTON_CLASS =
  'inline-flex h-9 shrink-0 any-pointer-coarse:h-11 items-center justify-center rounded-md bg-neutral-100 px-3 text-sm font-semibold text-neutral-950 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The heading of a drawer, a panel or a dialog. */
export const PANEL_TITLE_CLASS = 'text-lg font-semibold text-neutral-50'

/** The surface of a drawer, a panel or a dialog. */
export const PANEL_SURFACE_CLASS = 'bg-neutral-900 text-neutral-100'

/** The dimmed layer behind a modal drawer or dialog, fading in and out where motion is welcome. */
export const BACKDROP_CLASS =
  'fixed inset-0 bg-black/60 motion-safe:transition-opacity motion-safe:duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0'
