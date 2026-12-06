/**
 * The Tailwind classes that the name-and-phrase confirmation adds to the ones it shares with the project settings
 * confirmation (`./class-names.ts`, `../shared/dialog-class-names.ts` and `../shared/sized-button-class-names.ts`). Only
 * the two confirmations load them, so a build that shows neither holds no rule of these classes
 * (`../shared/class-names.ts` says why).
 */

/** The tinted bar that says the action cannot be undone: a rose tint and a rose edge, the words in a light rose. */
export const DANGER_BAR_CLASS =
  'mt-4 rounded-md border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-sm text-rose-100'

/** The block that holds one labelled field, with room above it. */
export const FIELD_BLOCK_CLASS = 'mt-4'

/** The line under the label's words that shows a tick once the field matches. */
export const MATCH_MARK_CLASS =
  'ml-1 inline-block align-text-bottom text-emerald-300'

/** The message that a failed delete shows inside the dialog: it says what happened, that nothing was removed, and what to press. */
export const FAILURE_CLASS =
  'mt-4 rounded-md border border-rose-300/60 bg-rose-950/80 px-3 py-2 text-sm font-medium text-rose-100'

/** The card of the danger zone on the page behind the dialog. */
export const DANGER_ZONE_CLASS =
  'flex flex-col gap-4 rounded-xl border border-rose-400/30 bg-rose-950/20 p-4'

/** The row of the danger zone that holds the sentence and the button that raises the dialog. */
export const DANGER_ROW_CLASS =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-3'

/** The notice that stands in the danger zone after the project was deleted, and takes the focus the dialog returns. */
export const DELETED_NOTICE_CLASS =
  'flex flex-col gap-3 rounded-lg border border-white/15 bg-neutral-950 p-4 text-sm text-neutral-100 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The card of a sample dialog in the state key: small, with the two fields as lines. */
export const SAMPLE_DIALOG_CLASS =
  'flex w-full flex-col gap-1.5 rounded-lg border border-white/10 bg-neutral-900 p-2 text-xs text-neutral-100'

/** A line of a sample dialog that names a field. */
export const SAMPLE_LABEL_CLASS = 'text-xs text-neutral-300'

/** A message line of a sample dialog. */
export const SAMPLE_NOTE_CLASS = 'text-xs font-medium text-neutral-100'

/** A message line of a sample dialog that reports a failure. */
export const SAMPLE_FAILURE_CLASS =
  'rounded border border-rose-300/60 bg-rose-950/80 px-1.5 py-1 text-xs font-medium text-rose-100'

/** A small Delete button of a sample dialog, off: dashed, dim. */
export const SAMPLE_DELETE_OFF_CLASS =
  'inline-flex min-h-6 w-fit items-center rounded-md border border-dashed border-rose-300/40 px-2 text-xs font-medium text-rose-200/70'

/** A small Delete button of a sample dialog, on. */
export const SAMPLE_DELETE_ON_CLASS =
  'inline-flex min-h-6 w-fit items-center rounded-md bg-rose-700 px-2 text-xs font-medium text-white'
