/**
 * The Tailwind classes of the hover specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The look of each state of the card is written once, whole, in a record keyed by the state: the live card and the
 * pinned samples of the state key draw from the same record, so the key shows the real look. The live card gets its
 * state from the model ({@link cardStateOf}) and not from the `:hover` selector, so that a preview of touch can ignore a mouse.
 */

import type { CardState } from './hover-model.ts'

/**
 * The shape every card shares, whatever its state. Its corner is 17px: the sample cards of the state key hold an 8px
 * details panel 9px in (`p-2!` and the border), so the card's corner is that radius plus that gap.
 */
export const CARD_BASE_CLASS =
  'flex min-w-0 flex-col gap-3 rounded-[17px] border p-4 text-neutral-100 motion-safe:transition-[translate,scale,background-color,border-color,box-shadow] motion-safe:duration-150'

/** The paint of a card for each state: a lift while hovered, a brighter edge while focused, a push while pressed. */
export const CARD_STATE_CLASS: Readonly<Record<CardState, string>> = {
  rest: 'border-white/15 bg-neutral-900',
  hover:
    'border-white/50 bg-neutral-800 -translate-y-0.5 shadow-lg shadow-black/50',
  focus: 'border-white/60 bg-neutral-900',
  press: 'border-white/70 bg-neutral-950 scale-[0.99]',
  touch: 'border-sky-300/40 bg-neutral-900',
  disabled: 'border-dashed border-white/15 bg-transparent text-neutral-400',
}

/** The title of a card: underlined while the card is hovered or focused, which a second cue beside the lift. */
export const CARD_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The title's underline for the states that draw one. */
export const CARD_TITLE_MARK_CLASS: Readonly<Record<CardState, string>> = {
  rest: 'no-underline',
  hover: 'underline decoration-2 underline-offset-4',
  focus: 'underline decoration-2 underline-offset-4',
  press: 'underline decoration-2 underline-offset-4',
  touch: 'no-underline',
  disabled: 'no-underline',
}

/** The line of facts under a title. */
export const CARD_META_CLASS = 'text-sm text-neutral-300'

/**
 * The details a hover would reveal. They keep their room folded (the card never changes height) and stay in the page's
 * text for a screen reader; only their sight is shown or hidden, by the reason that the model gives.
 */
export const DETAILS_CLASS =
  'min-h-12 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-neutral-100 opacity-0 data-[shown=true]:opacity-100 motion-safe:transition-opacity motion-safe:duration-150'

/** The grid of cards: one column on a phone, two from 640 px up. */
export const CARD_GRID_CLASS = 'grid gap-3 sm:grid-cols-2'

/** One row of the report of what the device says. */
export const REPORT_ROW_CLASS =
  'grid gap-1 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:grid-cols-[12rem_6rem_1fr] sm:items-center sm:gap-3'

/** The media query as code. */
export const QUERY_CLASS = 'font-mono text-[13px] leading-5 text-neutral-50'

/** The value a feature gave, as a small pill. */
export const VALUE_PILL_CLASS =
  'flex w-fit items-center rounded-full border border-white/25 px-2 py-0.5 text-xs font-semibold text-neutral-100'

/** The note that states the rule, set apart from the rest. */
export const RULE_NOTE_CLASS =
  'rounded-lg border border-sky-300/40 bg-sky-300/5 px-3 py-2 text-sm text-neutral-100'

/**
 * The row of the preview choice: three equal buttons stand in one row from their own width (384px) and in one column
 * below it, their words at the start (#580), never two and one (the visual scan of production, finding `v1-scan-P01-1`:
 * the basis is huge under that width, so that each button takes a line of its own, and nothing from it on).
 */
export const CHOICE_ROW_CLASS =
  'flex flex-wrap items-center gap-2 [&>*]:basis-[calc((386px_-_100%)*999)] [&>*]:min-w-max [&>*]:shrink [&>*]:justify-start'

/** The look of a button face on a sample of the state key: smaller than a real button, which a sample is not for pressing. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex h-7 w-fit items-center rounded-md border px-2 text-xs font-medium'
