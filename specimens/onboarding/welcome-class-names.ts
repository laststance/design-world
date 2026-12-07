/**
 * The Tailwind classes of the stepped welcome dialog. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why). The card, the backdrop and the title come
 * from `../shared/dialog-class-names.ts` and `../shared/modal-class-names.ts`, and the buttons from
 * `../shared/sized-button-class-names.ts`.
 */

/** The keyframes of a step coming in: it fades in and slides 12 px from the right, as the reader goes on. */
export const WELCOME_KEYFRAMES = `
@keyframes welcome-step-in {
  from { opacity: 0; transform: translateX(12px); }
  to { opacity: 1; transform: translateX(0); }
}
`

/** The step's words: the animation they run as they arrive, only where motion is welcome. */
export const STEP_BLOCK_CLASS =
  'mt-1 motion-safe:animate-[welcome-step-in_200ms_ease-out]'

/** The heading of a step: it takes focus by script when the step comes up, so it draws the keyboard's ring when it has it. */
export const STEP_HEADING_CLASS =
  'rounded-sm text-lg font-semibold text-neutral-50 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The line that says which step it is: a live region, quiet. */
export const STEP_COUNT_CLASS =
  'text-sm font-medium text-neutral-300 tabular-nums'

/** The row of bars that shows how far the welcome has gone. */
export const BARS_CLASS = 'mt-5 flex gap-1.5'

/** One bar, not yet reached. */
export const BAR_CLASS = 'h-1 flex-1 rounded-full bg-white/15'

/** One bar, reached. */
export const BAR_REACHED_CLASS = 'h-1 flex-1 rounded-full bg-white'

/** The row of buttons: the primary one first on a narrow screen, and in a row from 640 px with Close at the left edge. */
export const WELCOME_ACTIONS_CLASS =
  'flex shrink-0 flex-col-reverse gap-2 px-6 pt-2 pb-6 sm:flex-row sm:items-center'

/** Close, at the left edge of the row on a wide card. */
export const CLOSE_WELCOME_CLASS = 'sm:mr-auto sm:min-w-24'

/** The width Back and Next keep on a wide card, so that the row does not change as their words do. */
export const ROW_BUTTON_WIDTH_CLASS = 'sm:min-w-28'

/** The Next button's room: a little less padding on the side of the icon than on the other. */
export const WITH_ICON_CLASS = 'pr-3.5 pl-4'

/** A row of the list behind the welcome. */
export const LIST_ROW_CLASS =
  'flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-neutral-950 px-4 py-3 text-sm text-neutral-100'

/** The card of a sample step in the state key: small, in the dialog's own colours. */
export const SAMPLE_CARD_CLASS =
  'flex w-full flex-col gap-1.5 rounded-lg border border-white/10 bg-neutral-900 p-2 text-xs text-neutral-100'

/** The count of a sample step. */
export const SAMPLE_COUNT_CLASS = 'text-xs font-medium text-neutral-300'

/** The heading of a sample step. */
export const SAMPLE_HEADING_CLASS = 'text-xs font-semibold text-neutral-50'

/** The row of the two small buttons of a sample step. */
export const SAMPLE_BUTTONS_CLASS =
  'mt-1 flex items-center justify-between gap-1'

/** A small button of a sample step, off: dashed, dim. */
export const SAMPLE_MINI_OFF_CLASS =
  'inline-flex min-h-6 items-center rounded-md border border-dashed border-white/15 px-2 text-xs font-medium text-neutral-400'

/** A small button of a sample step, ready. */
export const SAMPLE_MINI_QUIET_CLASS =
  'inline-flex min-h-6 items-center rounded-md border border-white/15 bg-white/5 px-2 text-xs font-medium text-neutral-100'

/** The small primary button of a sample step. */
export const SAMPLE_MINI_STRONG_CLASS =
  'inline-flex min-h-6 items-center gap-1 rounded-md bg-neutral-100 px-2 text-xs font-semibold text-neutral-950'
