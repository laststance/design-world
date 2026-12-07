/**
 * The Tailwind classes of the stacking cards specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The page of the specimen: a centred column of up to 72 rem that leaves a 16 px margin at 390 px. */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-6xl shrink-0 flex-col gap-6 px-4 py-6 text-neutral-100 md:px-6'

/**
 * The width of the live part of the page: the heading, the thing itself and its controls stay a readable column, while
 * the key of the states under them takes the whole page, which its three columns need.
 */
export const LIVE_CLASS = 'w-full max-w-3xl'

/**
 * The scroll box: it holds the pile and scrolls it, by wheel, by finger and by the keyboard once it has focus. It has no
 * top padding, because a sticky card's `top` is measured from the top of the box's content: padding would be added to
 * the distance the cards stick at. A white outline stands off it while the keyboard is on it. Its side padding and
 * border (17 px) are as wide as its 16 px corner, so that the 12 px corner of a card inside it is under it.
 */
export const SCROLLER_CLASS =
  'h-[min(26rem,70dvh)] overflow-y-auto rounded-xl border border-white/10 bg-neutral-950 px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The column of cards inside the box: the cards sit one under another with room between them to scroll through. */
export const PILE_CLASS = 'flex flex-col'

/**
 * One card: sticky, so that it scrolls up with the page until it reaches the `top` its place in the pile gives it, and
 * holds there. Its background is opaque, so that nothing of the card under it shows through, and a shadow above it
 * separates it from the card it lies over.
 */
export const CARD_CLASS =
  'sticky h-48 shrink-0 rounded-lg border border-white/15 shadow-[0_-8px_16px_rgb(0_0_0/0.4)]'

/**
 * The room under a card, which the page scrolls through before the next card arrives. The last card has none: a sticky
 * card stays inside the margin box of its parent, so a margin under the last card would push the whole pile up at the
 * end of the scroll.
 */
export const CARD_GAP_CLASS = 'mb-28'

/** A card's title row: as tall as the step between two cards, because it is what stays in view when the card is covered. */
export const TITLE_ROW_CLASS = 'flex h-10 items-center justify-between px-4'

/** A card's title. */
export const TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The word that says where a card stands (Arriving, Stuck, Covered): a word, never a colour alone. */
export const STATUS_WORD_CLASS = 'text-xs font-medium text-neutral-300'

/** A card's sentence. */
export const BODY_CLASS = 'px-4 pb-4 text-sm text-neutral-200'

/** The room at the end of the pile that lets the last card stay stuck while the box is scrolled to its end. */
export const END_ROOM_CLASS = 'h-28 shrink-0'

/** The row under the box: the readout and the control that goes back to the first card. */
export const READOUT_ROW_CLASS =
  'flex flex-wrap items-center justify-between gap-3'

/** The sentence of the readout. */
export const READOUT_CLASS = 'text-sm text-neutral-300'

/** A sample of a card in the state key: the same look, a third of the height. */
export const SAMPLE_CARD_CLASS =
  'h-16 overflow-hidden rounded-lg border border-white/15 shadow-[0_-8px_16px_rgb(0_0_0/0.4)]'

/** A sample of the pile in the state key: strips that overlap by the height of a card's body. */
export const SAMPLE_PILE_CLASS = 'relative h-24'
