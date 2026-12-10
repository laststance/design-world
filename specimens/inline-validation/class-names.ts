import { PINNED_TEXT_CONTROL_CLASS } from '../shared/form-class-names.ts'

import type { RuleStatus } from './password-rules.ts'

/**
 * The Tailwind classes of the password rule checklist specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why). The text control, label, hint and
 * buttons it shares with the other form specimens are in `../shared/form-class-names.ts`.
 */

/** The card that holds the live form: one surface, one column. */
export const CARD_CLASS =
  'mx-auto flex w-full max-w-xl flex-col gap-5 rounded-2xl border border-white/10 bg-neutral-900/60 p-4 sm:p-6'

/** The card's heading. */
export const CARD_HEADING_CLASS = 'text-xl font-semibold text-neutral-50'

/** The wrapper of the box and the eye: the eye stands inside the box's right edge. */
export const BOX_WRAPPER_CLASS = 'relative'

/** Room at the right of the box for the eye, so that no typed character runs under it. */
export const BOX_PADDING_CLASS = 'pr-12'

/**
 * The eye that shows or hides the password. It is a real button inside the box: 40 px with a mouse and 44 px on a touch
 * screen, the whole height of the box. The press darkens it, and a press that lands on a button too small to hit would
 * be lost, so the give is on the drawing inside, never on the button.
 */
export const REVEAL_BUTTON_CLASS =
  'group absolute inset-y-0 right-0 inline-flex w-11 cursor-pointer items-center justify-center rounded-r-lg text-neutral-200 hover:text-white active:brightness-[.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,filter] motion-safe:duration-150'

/** The drawing inside the eye, which gives a little under a press where motion is welcome. */
export const REVEAL_ICON_CLASS =
  'size-6 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** The list of rules under the box. Its rows keep one height whatever their mark, so that nothing moves as a rule is met. */
export const RULE_LIST_CLASS = 'grid gap-2'

/**
 * One row of the list: the mark, then the rule. It is `relative` so that the hidden words of the row (`sr-only` is
 * absolute) lie against the row inside the scrolling area, and never against the page, whose height they would grow past
 * the window.
 */
export const RULE_ROW_CLASS =
  'relative flex items-start gap-2 text-sm leading-5'

/** The words of a rule in each status: quiet while it waits, plain when it is met, rose when it failed. */
export const RULE_WORDS_CLASS: Record<RuleStatus, string> = {
  pending: 'text-neutral-300',
  met: 'text-neutral-50',
  failed: 'text-rose-300',
}

/** The mark in front of a rule. It is drawn, 20 px, and hidden from assistive technology: a hidden word says the same. */
export const RULE_MARK_CLASS = 'mt-px size-5 shrink-0'

/**
 * The symbols of the third rule, in the served mono face, named, a space between each. They stand inside a 14px line of
 * 20px: 13px (Geist Mono's descent rounds the same on every machine at 12, 13 and 16px) with a line height of 16px, under
 * the line's, so that the line keeps its height on every machine. The list stands whole on one line wherever the rule
 * stands (`whitespace-nowrap`): the whole list moves under the rule's words and is never cut between two symbols, in the
 * card and in each sample of the key alike.
 */
export const SYMBOLS_CLASS =
  '[font-family:Geist_Mono,monospace] text-[13px] leading-4 whitespace-nowrap text-neutral-50'

/**
 * The pinned box of the state key: the text control's own pinned look ({@link PINNED_TEXT_CONTROL_CLASS}), at rest or
 * with the rose edge of a failure, laid out as the real box with room at its right for the eye. It is a div that holds no
 * focus. Each look sets its edge's colour once: a failure's rose added over the rest's white lost to the white, whose
 * rule stands later in the style sheet.
 */
export const SAMPLE_BOX_CLASS = {
  rest: `${PINNED_TEXT_CONTROL_CLASS.rest} relative flex items-center pr-12`,
  failed: `${PINNED_TEXT_CONTROL_CLASS.invalid} relative flex items-center pr-12`,
} as const

/** The eye of a pinned box: drawn, with no button behind it. */
export const SAMPLE_EYE_CLASS =
  'pointer-events-none absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-neutral-200'
