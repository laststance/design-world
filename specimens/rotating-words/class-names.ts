/**
 * The Tailwind classes of the Rotating words specimen that no other specimen shares. Only that specimen loads this
 * file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why). The
 * page, the controls and the pinned looks of a control are in `../shared/transport-class-names.ts`, which the other two
 * specimens of text that moves by itself load as well.
 *
 * Every movement sits behind `motion-safe:`, which is the `prefers-reduced-motion: no-preference` media query.
 */

/**
 * The block the headline stands in. Its border says what holds the rotation: a lighter one while the pointer is on the
 * headline, a sky-blue one while the keyboard focus is inside the block.
 */
export const HERO_CLASS =
  'rounded-xl border border-white/10 bg-neutral-900/50 px-5 py-8 data-[phase=held-by-focus]:border-sky-300 data-[phase=held-by-pointer]:border-white/60 md:px-8 md:py-12 motion-safe:transition-colors motion-safe:duration-150'

/** The headline: large, tight, one line on a laptop and two on a phone. */
export const HEADLINE_CLASS =
  'text-4xl leading-tight font-semibold tracking-tight text-neutral-50 sm:text-5xl'

/** The same headline on a sample of the state key. */
export const SAMPLE_HEADLINE_CLASS =
  'text-base leading-tight font-semibold tracking-tight text-neutral-50'

/**
 * The slot of the rotating word: a grid whose one cell holds every word, so that it is as wide as the longest word and
 * the line does not wrap differently from one word to the next. It clips the word that slides in and out of it.
 */
export const SLOT_CLASS =
  'inline-grid overflow-hidden pb-[0.12em] align-top text-sky-300'

/**
 * One word in the slot. Its place in the stack (`data-position`) says where it stands: on show, just gone above or
 * waiting below. The words change place with a transition for a reader who allows motion and at once for one who
 * asked for less.
 */
export const WORD_CLASS =
  'col-start-1 row-start-1 data-[position=current]:translate-y-0 data-[position=current]:opacity-100 data-[position=leaving]:-translate-y-full data-[position=leaving]:opacity-0 data-[position=waiting]:translate-y-full data-[position=waiting]:opacity-0 motion-safe:transition-[transform,opacity] motion-safe:duration-500 motion-safe:ease-out'

/** A sample of the headline's block, a small copy of the real one. */
export const SAMPLE_HERO_CLASS =
  'relative flex flex-col gap-2 rounded-lg border bg-neutral-900/50 p-1.5'

/** The pinned border of a sample block by what holds the rotation. */
export const PINNED_HERO_CLASS = {
  none: 'border-white/10',
  pointer: 'border-white/60',
  focus: 'border-sky-300',
} as const

/** The pointer drawn on the sample that shows the pointer on the headline. */
export const SAMPLE_POINTER_CLASS =
  'pointer-events-none absolute right-3 bottom-12 size-5 text-neutral-50'
