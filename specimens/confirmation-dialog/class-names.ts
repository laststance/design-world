/**
 * The Tailwind classes of the confirmation dialog specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why). The classes it shares with the alert
 * dialog (the card, the buttons) are in `../shared/dialog-class-names.ts`.
 */

/** One row of the settings page: what an action is and the button that raises its confirmation. */
export const SETTINGS_ROW_CLASS =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-lg border border-white/10 bg-neutral-950 p-4'

/** The label of the name field. */
export const FIELD_LABEL_CLASS =
  'block text-sm leading-5 font-medium text-neutral-100'

/**
 * The name field: 40 px tall, 44 px on a device with a touch screen, with a white ring for the keyboard. Its edge turns
 * green while the typed name matches (`data-matched`), which the line under it also says in words.
 */
export const FIELD_INPUT_CLASS =
  'mt-2 h-10 any-pointer-coarse:h-11 w-full rounded-md border border-white/25 bg-neutral-950 px-3 font-mono text-sm text-neutral-50 placeholder:text-neutral-500 read-only:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-matched:border-emerald-400'

/** The row of the check box: the whole row is the target, 44 px tall, and it draws the keyboard's ring for the box. */
export const TICK_ROW_CLASS =
  'mt-4 flex min-h-11 cursor-pointer items-center gap-3 rounded-md text-sm text-neutral-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white'

/** The check box itself, drawn in white. */
export const TICK_BOX_CLASS = 'size-5 shrink-0 accent-white'

/** The line that says why the confirm is off. */
export const GATE_HINT_CLASS = 'mt-3 text-sm text-neutral-300'

/** The box of a pinned name field in the state key. */
export const SAMPLE_FIELD_CLASS =
  'rounded border border-white/25 bg-neutral-950 px-1.5 py-1 font-mono text-xs text-neutral-50'

/** The box of a pinned name field whose typed name matches. */
export const SAMPLE_FIELD_MATCHED_CLASS =
  'rounded border border-emerald-400 bg-neutral-950 px-1.5 py-1 font-mono text-xs text-neutral-50'

/** The line of the status of a pinned result in the state key. */
export const SAMPLE_RESULT_CLASS =
  'w-full max-w-60 rounded-md border border-white/10 bg-neutral-950 px-2 py-1.5 text-xs text-neutral-200'
