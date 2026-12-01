/**
 * The Tailwind classes the drawer's specimens share (Overlay, Push and Inline): only they load this file, so a build
 * that shows none of them holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** A row's opener: the file's name as a button whose hit area covers the whole row. */
export const ROW_OPENER_CLASS =
  'rounded-sm text-left text-[15px] font-medium text-neutral-50 outline-none after:absolute after:inset-0 after:content-[""] focus-visible:after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-white'
