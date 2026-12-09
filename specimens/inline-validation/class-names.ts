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

/** The pinned box of the state key: the shape of the real one, a div that holds no focus. */
export const SAMPLE_BOX_CLASS =
  'relative flex min-h-11 w-full items-center rounded-lg border border-white/25 bg-neutral-950 px-3 pr-12 text-sm text-neutral-50'

/** The pinned box of the state key once a failure shows: the same box with the rose edge. */
export const SAMPLE_BOX_INVALID_CLASS = 'border-rose-400'

/**
 * The dots of a masked sample: drawn from the text colour, so that no character of a font is needed, one dot to each
 * {@link SAMPLE_DOT_PITCH_PX} of the row's width. The width is the sample's own, one pitch for each character of its
 * value, so that a sample shows as many dots as the value it judges holds.
 */
export const SAMPLE_DOTS_CLASS =
  'h-3 shrink-0 bg-[radial-gradient(circle,currentColor_3px,transparent_3.5px)] bg-size-[12px_12px] bg-position-[0_50%] bg-repeat-x'

/** The room of one dot of a masked sample, in px: the size of the tile that {@link SAMPLE_DOTS_CLASS} repeats. */
export const SAMPLE_DOT_PITCH_PX = 12

/** The eye of a pinned box: drawn, with no button behind it. */
export const SAMPLE_EYE_CLASS =
  'pointer-events-none absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-neutral-200'
