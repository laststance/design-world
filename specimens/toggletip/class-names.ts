/**
 * The Tailwind classes of the toggletip specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once on the real term, and once pinned as plain classes on a sample of the state key.
 */

/** The page: a wide column with room around it, positioned so that a tip is placed in it. */
export const LANDING_PAGE_CLASS =
  'relative flex flex-col gap-6 px-4 py-6 md:px-8'

/** The page's headline: the name of the made-up library. */
export const HEADLINE_CLASS =
  'text-4xl font-semibold tracking-tight text-neutral-50 md:text-5xl'

/** The line under the headline: plain words with no term in them, which a tip opened above the first term lies over. */
export const LEAD_CLASS = 'max-w-2xl text-xl leading-7 text-neutral-200'

/**
 * A paragraph that holds terms: normal 28 px leading for 16 px text, while each term's stretched `::after` gives a
 * 44 px hit area without double-spacing the lines.
 */
export const TERM_PARAGRAPH_CLASS =
  'max-w-2xl text-base leading-7 text-neutral-200'

/**
 * One term, a button inside the sentence: sits flush with the 28 px line (`h-7 align-top`) with a stretched `::after`
 * that reaches 44 by 44 px for touch, lit under the pointer, a shade darker under the press and a step lighter while
 * its tip is open.
 */
export const TERM_CLASS =
  'group relative inline-flex h-7 items-center justify-center rounded-md px-1 align-top font-semibold text-neutral-50 select-none after:absolute after:top-1/2 after:left-1/2 after:-translate-x-1/2 after:-translate-y-1/2 after:min-h-11 after:min-w-11 after:w-full after:h-full after:content-[""] hover:bg-white/10 aria-expanded:bg-white/15 aria-expanded:hover:bg-white/25 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150 motion-safe:ease-out'

/** The words of a term: a dotted underline 3 px under them, and a small give under the press where motion is welcome. */
export const TERM_WORDS_CLASS =
  'underline decoration-dotted decoration-2 underline-offset-4 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/**
 * The tip: a light box as wide as its words up to 320 px (and never wider than the window less a gutter), placed by the
 * script, fading in where motion is welcome. It is on the page, and read out, from the moment it exists; it takes no press
 * until it has faded in, so that a tip that is not placed yet lies over no control.
 */
export const TIP_CLASS =
  'absolute z-20 w-max max-w-[min(20rem,calc(100vw-1rem))] rounded-xl bg-neutral-200 px-4 py-3 text-left text-sm leading-5 font-normal text-neutral-950 opacity-0 shadow-[0_12px_32px_rgb(0_0_0/0.5)] pointer-events-none motion-safe:transition-opacity motion-safe:duration-200 data-entered:pointer-events-auto data-entered:opacity-100'

/** The arrow: a square turned on its corner, half hidden behind the tip's own box, taking no pointer press so it never trims the term's 44 px hit area. */
export const ARROW_CLASS =
  'pointer-events-none absolute size-3 rotate-45 bg-neutral-200'

/** A feature block of the page, to give the tip something to lie over. */
export const BLOCK_CLASS =
  'rounded-2xl border border-white/10 bg-neutral-900 p-4 text-sm text-neutral-200'

/** The sample of the state key: a small picture on the key's own ground, with room above for a tip. */
export const SAMPLE_CLASS =
  'relative flex w-full flex-col gap-2 rounded-[14px] border border-white/10 bg-neutral-950 px-2 pt-14 pb-2 text-xs text-neutral-200'

/** The tip of a sample: the real tip's look, smaller, placed by hand. */
export const SAMPLE_TIP_CLASS =
  'absolute top-2 w-36 rounded-lg bg-neutral-200 px-2 py-1.5 text-xs leading-4 text-neutral-950'

/** The arrow of a sample. */
export const SAMPLE_ARROW_CLASS =
  'absolute -bottom-1 size-2 rotate-45 bg-neutral-200'

/** The term of a sample. */
export const SAMPLE_TERM_CLASS =
  'inline-block w-fit rounded px-1 font-semibold text-neutral-50 underline decoration-dotted decoration-2 underline-offset-4'
