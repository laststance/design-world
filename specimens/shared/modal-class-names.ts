/**
 * The Tailwind classes of the specimens whose overlay is modal (Drawer's Overlay, Modal's Confirmation): only they load
 * this file, so a build that shows neither holds no rule of these classes (`class-names.ts` says why).
 */

/**
 * The fade of a scrim and of whatever fades with it (a layer that holds a card): one duration, one delay-less curve for
 * both, so that on arriving the card never shows over an undimmed page and on leaving the scrim is never gone while the
 * card is still half there (`DESIGN.md`, "Specimens: feedback, motion and states", a scrim and its card).
 */
export const SCRIM_FADE_CLASS =
  'motion-safe:transition-opacity motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)] motion-safe:data-ending-style:duration-150'

/**
 * The dimmed layer behind a modal drawer or dialog, fading in over 300 ms and out over 150 ms where motion is welcome:
 * what arrives takes its time and what leaves gets out of the way. It runs on the site's `--ease-out`,
 * `cubic-bezier(0.16, 1, 0.3, 1)`, the curve of the drawer's panel (the drawer's own class list names it), so that the
 * two never part.
 */
export const BACKDROP_CLASS = `fixed inset-0 bg-black/60 ${SCRIM_FADE_CLASS} data-ending-style:opacity-0 data-starting-style:opacity-0`
