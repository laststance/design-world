/**
 * The Tailwind classes of the form button that the found-design form specimens share (the password checklist, the
 * per-field limits, the browser validation bubble and the table form). Only those specimens load this file, so a build
 * that shows none of them holds no rule of these classes (`class-names.ts` says why).
 *
 * The button is 40 px tall with a mouse and 44 px on a touch screen. A press darkens it with a shade that differs from
 * the hover's, which every reader sees, and the words inside give a little where motion is welcome; the button itself
 * keeps its size, so that a press near its edge is not lost.
 */

/** The shape every button of these specimens shares. */
const FORM_BUTTON_SHAPE_CLASS =
  'group relative inline-flex h-10 any-pointer-coarse:h-11 shrink-0 cursor-pointer items-center justify-center rounded-md border px-4 text-sm font-medium select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:brightness-[.82] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The main action of a form: the one light button of the page. */
export const FORM_PRIMARY_BUTTON_CLASS = `${FORM_BUTTON_SHAPE_CLASS} border-transparent bg-neutral-100 text-neutral-950 hover:bg-white disabled:hover:bg-neutral-100`

/** A quiet button beside the main action: a filler of a sample, Clear, the lookup. A disabled one has a dashed edge. */
export const FORM_SECONDARY_BUTTON_CLASS = `${FORM_BUTTON_SHAPE_CLASS} border-white/20 bg-white/5 text-neutral-100 hover:bg-white/10 disabled:border-dashed disabled:text-neutral-400 disabled:hover:bg-white/5`

/** The words inside a button, which give a little under a press where motion is welcome and never on a disabled button. */
export const FORM_BUTTON_INSIDE_CLASS =
  'inline-flex items-center justify-center gap-2 motion-safe:transition-transform motion-safe:duration-150 motion-safe:[.group:active:not(:disabled)_&]:scale-[.96]'
