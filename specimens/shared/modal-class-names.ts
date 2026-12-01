/**
 * The Tailwind classes of the specimens whose overlay is modal (Drawer's Overlay, Modal's Confirmation): only they load
 * this file, so a build that shows neither holds no rule of these classes (`class-names.ts` says why).
 */

/** The dimmed layer behind a modal drawer or dialog, fading in and out where motion is welcome. */
export const BACKDROP_CLASS =
  'fixed inset-0 bg-black/60 motion-safe:transition-opacity motion-safe:duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0'
