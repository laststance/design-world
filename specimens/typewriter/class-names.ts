/**
 * The Tailwind classes of the Typewriter specimen that no other specimen shares, and the one stylesheet it needs. Only
 * that specimen loads this file, so a build that shows none of it holds no rule of these classes
 * (`../shared/class-names.ts` says why). The page, the controls and the pinned looks of a control are in
 * `../shared/transport-class-names.ts`, which the other two specimens of text that moves by itself load as well.
 */

/** The block the line stands in. */
export const HERO_CLASS =
  'rounded-xl border border-white/10 bg-neutral-900/50 px-5 py-8 md:px-8 md:py-12'

/**
 * The line: large and tight, a few lines tall on a phone. Its lines are 38px and 60px high, whole pixels: 1.25 times
 * 30px is 37.5, and a line that stands on a half pixel lands on one side or the other on another machine.
 */
export const LINE_CLASS =
  'text-3xl leading-[38px] font-semibold tracking-tight text-neutral-50 sm:text-5xl sm:leading-[60px]'

/** The same line on a sample of the state key. */
export const SAMPLE_LINE_CLASS =
  'text-sm leading-5 font-semibold text-neutral-50'

/**
 * A copy of one of the lines, kept in the grid cell of the typed text and hidden, so that the box is as tall as the
 * tallest line and nothing below it creeps up or down as the lines change.
 */
export const RESERVE_CLASS = 'invisible col-start-1 row-start-1'

/** The cell of the typed text, over the hidden copies. */
export const TYPED_CLASS = 'col-start-1 row-start-1'

/**
 * The room the caret takes: none. The caret is drawn out of the flow, so that typing a character moves nothing and the
 * words wrap where they will wrap once the line is whole. The slot stands as high as the line and at its top, not on
 * the letters' baseline, whose place is a machine's own to the half pixel.
 */
export const CARET_SLOT_CLASS = 'relative inline-block h-[1lh] w-0 align-top'

/**
 * The caret: a thin bar the height of the letters, in the middle of the line, solid until the stylesheet below blinks
 * it. Its sides are whole pixels (`round()`): 0.09em of 30px is 2.7px.
 */
export const CARET_CLASS =
  'tw-caret absolute top-[calc((1lh-1em)/2)] left-[round(0.05em,1px)] h-[1em] w-[round(0.09em,1px)] rounded-[1px] bg-sky-300'

/**
 * The caret's blink: a hard on and off, as a typewriter's caret has, only for a reader who allows motion, and only for
 * a caret that waits (`data-blinking="true"`). A reader who asked for less motion gets a steady caret.
 */
export const CARET_STYLES = `@media (prefers-reduced-motion: no-preference) {
  @keyframes tw-caret-blink {
    0%,
    49.99% {
      opacity: 1;
    }
    50%,
    100% {
      opacity: 0;
    }
  }
  .tw-caret[data-blinking='true'] {
    animation: tw-caret-blink 1.06s step-end infinite;
  }
}`

/** A sample of the line's block, a small copy of the real one. */
export const SAMPLE_BLOCK_CLASS =
  'flex flex-col gap-2 rounded-lg border border-white/10 bg-neutral-900/50 p-2'
