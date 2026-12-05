/**
 * The Tailwind classes of the specimens whose overlay is modal (Drawer's Overlay, Modal's Confirmation): only they load
 * this file, so a build that shows neither holds no rule of these classes (`class-names.ts` says why).
 */

/**
 * The dimmed layer behind a modal drawer or dialog, fading in over 300 ms and out over 150 ms where motion is welcome:
 * what arrives takes its time and what leaves gets out of the way. It runs on the site's `--ease-out`,
 * `cubic-bezier(0.16, 1, 0.3, 1)`, the curve of the drawer's panel (`DRAWER_EASE_CLASS` in `../drawer/class-names.ts`),
 * so that the two never part.
 */
export const BACKDROP_CLASS =
  'fixed inset-0 bg-black/60 motion-safe:transition-opacity motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)] motion-safe:data-ending-style:duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0'
