/**
 * The class lists the exhibitions' pieces share, so that a control looks and sizes the same in every piece. A piece is
 * part of the site's own page, so its controls take the site's tokens (`theme.css`): the pill for a button (36px high,
 * 44px on a touch screen), the focus mark of the page, 16px for a sentence and 13px or more for a label.
 */

/** A panel inside a piece's stage: the first surface, a card's corners. */
export const PANEL =
  'rounded-[14px] border border-[var(--line)] bg-[var(--s1)] p-4'

/** A label above or beside a control, at the smallest sizes the page allows for a label. */
export const FIELD_LABEL = 'text-[14px] leading-6 text-[var(--fg-2)]'

/** A sentence in a piece, at the size of text to read beside a stage. */
export const SENTENCE = 'text-[16px] leading-[1.55] text-[var(--fg-2)]'

/** A range input: 44px high, so that a finger lands on it, in the grey of secondary text. */
export const RANGE = 'h-11 w-full cursor-pointer accent-[var(--fg-2)]'

/** A native select: 44px high, the field surface, white words at the size of text. */
export const SELECT =
  'h-11 w-full rounded-lg border border-[var(--line-2)] bg-[var(--s3)] px-3 text-[16px] text-[var(--fg)]'

/**
 * A button that is a pill of the site. The pill's colours are `theme.css`'s, which no utility class outranks; what a
 * pill looks like once it is on or pressed is `exhibition-page.css`'s rule for `aria-pressed` and `aria-checked`.
 */
export const PILL = 'pill'

/** The row of controls above or under a piece's picture. */
export const CONTROL_ROW = 'flex flex-wrap items-center gap-3'
