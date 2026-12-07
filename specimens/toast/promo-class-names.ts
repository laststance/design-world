/**
 * The Tailwind classes of the promo card specimen (Toast, Promo card with a corner close). Only that specimen loads
 * this file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The ring the keyboard draws on this card's controls: violet, which shows on the white card and on the dark page. */
const PROMO_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'

/** The card: white, rounded, 404 px wide at most, with room above and to the right for the close control. */
export const CARD_CLASS =
  'relative ms-auto w-[min(25.25rem,100%)] rounded-2xl bg-white p-4 text-neutral-900 shadow-[0_12px_32px_rgb(0_0_0/0.5)]'

/** The row of the picture and the words. */
export const CARD_ROW_CLASS = 'flex items-center gap-4'

/** The picture's tile: a pale violet square, 80 px, with a drawn cup in it. */
export const PICTURE_CLASS =
  'flex size-20 shrink-0 items-center justify-center rounded-xl bg-violet-100'

/** The words: 16 px, with one phrase in bold violet. */
export const WORDS_CLASS = 'min-w-0 text-base leading-6 font-medium text-pretty'

/** The highlighted phrase: bold and violet, 7.6:1 on the card, and never broken inside: the phrase is one offer. */
export const HIGHLIGHT_CLASS = 'font-bold whitespace-nowrap text-violet-700'

/** The call to action: a pill that fills the card's width, with a violet gradient and white words. */
export const ACTION_CLASS = `group mt-4 flex min-h-11 items-center justify-center rounded-full bg-linear-to-r from-fuchsia-700 to-violet-700 px-5 text-center text-base font-semibold text-white select-none hover:from-fuchsia-600 hover:to-violet-600 active:brightness-[.82] ${PROMO_RING_CLASS} motion-safe:transition-[filter] motion-safe:duration-150`

/**
 * The close control: a dark disc straddling the card's top-right corner, 28 px across, with a stretched hit area that
 * makes its target 44 px, so that it sits outside the content and never competes with the call to action.
 */
export const CLOSE_CLASS = `absolute -top-3 -end-3 inline-flex size-7 items-center justify-center rounded-full border-2 border-white bg-neutral-900 text-white select-none after:absolute after:-inset-2.5 after:content-[''] hover:bg-neutral-700 active:brightness-[.82] ${PROMO_RING_CLASS} motion-safe:transition-[background-color,filter] motion-safe:duration-150`

/** The sample card of the state key: the same card, smaller. */
export const SAMPLE_CARD_CLASS =
  'relative flex w-full flex-col gap-2 rounded-xl bg-white p-3 text-xs text-neutral-900'

/** The sample's call to action. */
export const SAMPLE_ACTION_CLASS =
  'flex min-h-8 items-center justify-center rounded-full bg-linear-to-r from-fuchsia-700 to-violet-700 text-xs font-semibold text-white'

/** The sample's close disc. */
export const SAMPLE_CLOSE_CLASS =
  'absolute -top-2 -end-2 inline-flex size-6 items-center justify-center rounded-full border-2 border-white bg-neutral-900 text-white'
