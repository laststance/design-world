/**
 * The Tailwind classes of the flip clock specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The folds are two keyframes, `flip-fold-top` and `flip-fold-bottom`, which the specimen writes into the page
 * (in FlipCard.tsx); a class names them only behind `motion-safe:`, so that a reader who asked for reduced motion gets
 * no fold at all.
 */

/** The page of the specimen: a centred column of up to 72 rem that leaves a 16 px margin at 390 px. */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-6xl shrink-0 flex-col gap-6 px-4 py-6 text-neutral-100 md:px-6'

/**
 * The width of the live part of the page: the heading, the thing itself and its controls stay a readable column, while
 * the key of the states under them takes the whole page, which its three columns need.
 */
export const LIVE_CLASS = 'w-full max-w-3xl'

/** The panel the clock stands in. */
export const PANEL_CLASS =
  'flex flex-col items-center gap-5 rounded-2xl border border-white/10 bg-neutral-900 px-3 py-6 md:px-6'

/** The row of four cards and the colon, sized by one font size: every length of a card is in `em`. */
export const CLOCK_ROW_CLASS =
  'flex items-center gap-[0.12em] text-[3.75rem] leading-none md:text-[6rem]'

/** The two dots between the minutes and the seconds. */
export const COLON_CLASS = 'flex flex-col gap-[0.16em] px-[0.04em]'

/** One dot of the colon. */
export const COLON_DOT_CLASS = 'size-[0.1em] rounded-full bg-neutral-400'

/** The two cards of a pair sit close, and the pairs apart. */
export const PAIR_CLASS = 'flex gap-[0.06em]'

/** One card: a box with the perspective its folds are drawn in. */
export const CARD_CLASS =
  'relative block h-[1.2em] w-[0.78em] text-neutral-50 [perspective:6em]'

/**
 * One half of a card, the top one or the bottom one: a box of half the card's height that clips the digit, so that
 * each half shows its own half of the glyph and no glyph is cut by anything else.
 */
export const HALF_CLASS =
  'absolute inset-x-0 block h-1/2 overflow-hidden bg-neutral-800 [backface-visibility:hidden]'

/** The top half's own corners and place. */
export const TOP_HALF_CLASS = 'top-0 rounded-t-[0.1em]'

/** The bottom half's own corners and place. */
export const BOTTOM_HALF_CLASS = 'bottom-0 rounded-b-[0.1em]'

/** The digit inside a half: a box as tall as the whole card, the glyph in its middle, so that the half shows one half of it. */
export const DIGIT_CLASS =
  'absolute inset-x-0 flex h-[200%] items-center justify-center text-[1em] font-semibold tabular-nums'

/** The digit of a top half starts at the half's top edge. */
export const TOP_DIGIT_CLASS = 'top-0'

/** The digit of a bottom half starts one half-height above the half, so that the lower half of the glyph shows. */
export const BOTTOM_DIGIT_CLASS = '-top-full'

/** The top flap of a fold: the old digit's top half, hinged at its bottom edge, falling forward. Still where motion is reduced. */
export const TOP_FLAP_CLASS =
  'z-10 origin-bottom bg-neutral-700 motion-safe:animate-[flip-fold-top_300ms_ease-in_forwards]'

/** The bottom flap of a fold: the new digit's bottom half, hinged at its top edge, falling into place after the top flap. */
export const BOTTOM_FLAP_CLASS =
  'z-10 origin-top bg-neutral-700 motion-safe:animate-[flip-fold-bottom_300ms_ease-out_300ms_both]'

/** The hinge: the one line across the middle of the card that both halves and both flaps share. */
export const HINGE_CLASS =
  'pointer-events-none absolute inset-x-0 top-1/2 z-20 h-[0.02em] min-h-px -translate-y-1/2 bg-neutral-950'

/** The row of controls under the clock. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center justify-center gap-3'

/** The sentence the live region says, which is also written on the page. */
export const MESSAGE_CLASS = 'min-h-5 text-sm text-neutral-300'

/** A control that cannot be used now: dimmed, kept in the Tab order, and said so with `aria-disabled`. */
export const DISABLED_BUTTON_CLASS =
  'aria-disabled:opacity-50 aria-disabled:cursor-not-allowed'

/** A clock of the state key: the same cards, smaller. */
export const SAMPLE_ROW_CLASS =
  'flex items-center gap-[0.12em] text-[2.25rem] leading-none'
