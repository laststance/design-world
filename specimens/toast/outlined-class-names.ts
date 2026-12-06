/**
 * The Tailwind classes of the outlined toast specimen (Toast, Outlined toast with a corner badge). Only that specimen
 * loads this file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says
 * why).
 */

import type { ToastKind } from './outlined-model.ts'

/** The card: white, a 3 px outline in the outcome's colour, room above and to the left for the badge. */
export const CARD_CLASS =
  'relative flex w-[min(28rem,100%)] flex-col gap-1 rounded-lg border-[3px] bg-white px-5 pt-6 pb-3 pe-14 shadow-[0_8px_24px_rgb(0_0_0/0.45)] md:ms-1'

/** The badge: a round mark 40 px across, half outside the card's top-left corner, white on the outcome's colour. */
export const BADGE_CLASS =
  'absolute -top-5 -start-4 inline-flex size-10 items-center justify-center rounded-full text-white'

/** The line under the words: when the toast leaves, or why it stays. Small, hidden from assistive technology. */
export const CAPTION_CLASS = 'text-xs'

/** The place of the close control: the card's top-right corner. */
export const CLOSE_CORNER_CLASS = 'absolute end-1 top-1'

/** What each outcome changes: the outline and the words, and the badge's ground. */
export const LOOK: Readonly<
  Record<ToastKind, { readonly card: string; readonly badge: string }>
> = {
  success: {
    card: 'border-emerald-600 text-emerald-800',
    badge: 'bg-emerald-600',
  },
  error: { card: 'border-rose-600 text-rose-800', badge: 'bg-rose-600' },
  warning: { card: 'border-amber-600 text-amber-900', badge: 'bg-amber-600' },
}

/** The sample of the state key: a smaller card in the same look. */
export const SAMPLE_CARD_CLASS =
  'relative flex w-full flex-col gap-0.5 rounded-lg border-[3px] bg-white px-3 pt-4 pb-2 pe-10 text-xs'

/** The badge of a sample. */
export const SAMPLE_BADGE_CLASS =
  'absolute -top-3.5 -start-3 inline-flex size-7 items-center justify-center rounded-full text-white'

/** The close control of a sample card, in the corner. */
export const SAMPLE_CORNER_CLASS =
  'absolute end-1 top-1 inline-flex size-7 items-center justify-center rounded-full text-neutral-900'
