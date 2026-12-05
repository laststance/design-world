/**
 * The Tailwind classes of {@link OptionMark}, the mark at the start of an option, which the specimens of choice lists
 * share. Only those specimens load this file, so a build that shows none of them holds no rule of these classes
 * (`class-names.ts` says why).
 */

/** The place at the start of an option where the check of a one-choice list stands, so that the words line up. */
export const MARK_SLOT_CLASS =
  'inline-flex size-4 shrink-0 items-center justify-center'

/** The square mark of an option in a list of several choices: an empty box. */
export const CHECK_BOX_CLASS =
  'inline-flex size-4 shrink-0 items-center justify-center rounded-sm border border-white/50'

/** The square mark once its option is chosen: filled, with a check. */
export const CHECK_BOX_CHOSEN_CLASS =
  'inline-flex size-4 shrink-0 items-center justify-center rounded-sm border border-white bg-neutral-100 text-neutral-950'
