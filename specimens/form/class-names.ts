/**
 * The Tailwind classes of the form specimen. Only that specimen loads this file, so a build that shows none of it holds
 * no rule of these classes (`../shared/class-names.ts` says why). The text controls, labels, messages and buttons it
 * shares with the other form specimens are in `../shared/form-class-names.ts`.
 */

/** The form itself: its fields stand one under the other with room to read each. */
export const FORM_CLASS = 'grid gap-4'

/** One field: its label, its helper line, its control and its error. */
export const FIELD_CLASS = 'grid gap-1.5'

/** The error summary: a rose panel at the top of the form that lists every problem. */
export const SUMMARY_CLASS =
  'grid gap-1 rounded-lg border border-rose-400/60 bg-rose-950/40 p-3'

/** The title of the error summary. */
export const SUMMARY_TITLE_CLASS =
  'flex items-center gap-2 text-sm font-semibold text-rose-200'

/**
 * One row of the error summary: a button that takes the focus to the field it names. It is a row, never a link inside
 * a sentence, so that its target is the whole row, 40 px tall with a mouse and 44 px on a touch screen.
 */
export const SUMMARY_ROW_CLASS =
  'relative flex min-h-10 any-pointer-coarse:min-h-11 w-full items-center rounded-md px-2 text-left text-sm text-rose-100 underline decoration-rose-300/60 underline-offset-4 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** One row of the error summary as the state key pins it: the same words and underline, with no button to press. */
export const SUMMARY_SAMPLE_ROW_CLASS =
  'px-2 text-sm text-rose-100 underline decoration-rose-300/60 underline-offset-4'

/** The label of the rules checkbox: a row 44 px tall, so that the label is a target as well as the box. */
export const CHECK_LABEL_CLASS =
  'flex min-h-11 cursor-pointer items-center gap-3 text-sm text-neutral-100'

/**
 * The rules checkbox: a 24 px square whose target is stretched to 48 px by an `::after`. It fills with a light surface
 * when ticked and shows a check mark, takes a rose edge when Base UI marks it invalid, and dims when disabled. It answers
 * a mouse as every control does: a lighter edge under the pointer (the ticked box goes from `neutral-100` to white, a
 * shade lighter), a shade darker while pressed, eased over 150 ms where motion is welcome.
 */
export const CHECKBOX_CLASS =
  'relative flex size-6 shrink-0 items-center justify-center rounded-md border border-white/40 bg-neutral-950 text-neutral-950 after:absolute after:-inset-3 after:content-[""] hover:border-white active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-checked:border-neutral-100 data-checked:bg-neutral-100 data-checked:hover:border-white data-checked:hover:bg-white data-invalid:border-rose-400 data-disabled:cursor-not-allowed data-disabled:opacity-60 motion-safe:transition-[background-color,border-color,filter] motion-safe:duration-150'

/** The panel that replaces the form once the club has taken the signup. */
export const SUCCESS_CLASS =
  'grid gap-3 rounded-lg border border-emerald-400/50 bg-emerald-950/40 p-4'

/** The heading of the success panel: the focus lands on it, so it shows no ring of its own beyond the outline. */
export const SUCCESS_TITLE_CLASS =
  'text-base font-semibold text-emerald-200 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'
