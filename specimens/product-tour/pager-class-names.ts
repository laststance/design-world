/**
 * The Tailwind classes of the pager tour specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why). The backdrop comes from
 * `../shared/modal-class-names.ts` and the trigger from `../shared/sized-button-class-names.ts`.
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real button, and once pinned as plain classes on the sample of the state key.
 */

import { SCRIM_FADE_CLASS } from '../shared/modal-class-names.ts'

/** The keyframes of a picture coming in: it fades in and slides 28 px, from the right as the reader goes on and from the left as they go back. */
export const PAGER_KEYFRAMES = `
@keyframes pager-in-forward {
  from { opacity: 0; transform: translateX(28px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes pager-in-back {
  from { opacity: 0; transform: translateX(-28px); }
  to { opacity: 1; transform: translateX(0); }
}
`

/**
 * The layer the tour stands on: the whole window, with the card and the pager in its middle and the close button at its
 * corner. It takes no press itself, so that a press beside the card reaches the backdrop and closes the tour; the card,
 * the pager and the close button take their own. It fades with the backdrop, on the backdrop's own duration and curve
 * ({@link SCRIM_FADE_CLASS}), so that the card and the dimming arrive and leave together.
 */
export const TOUR_LAYER_CLASS = `pointer-events-none fixed inset-0 flex flex-col items-center justify-center gap-4 p-4 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 ${SCRIM_FADE_CLASS}`

/** The card: a light surface that holds the picture and its caption. */
export const TOUR_CARD_CLASS =
  'pointer-events-auto w-[min(32rem,100%)] rounded-2xl bg-neutral-100 p-2 text-neutral-950 shadow-[0_24px_64px_rgb(0_0_0/0.6)]'

/** The picture's frame: 16 to 9, clipped, so that a sliding picture never leaves it. Its corners sit inside the card's. */
export const PICTURE_FRAME_CLASS =
  'relative aspect-video overflow-hidden rounded-lg bg-neutral-300'

/** The picture coming in from the right, only where motion is welcome. */
export const SLIDE_FORWARD_CLASS =
  'h-full motion-safe:animate-[pager-in-forward_240ms_ease-out]'

/** The picture coming in from the left, only where motion is welcome. */
export const SLIDE_BACK_CLASS =
  'h-full motion-safe:animate-[pager-in-back_240ms_ease-out]'

/** The caption under the picture, a live region, in a cell that keeps the room of the longest caption (#908). */
export const CAPTION_CLASS =
  'px-3 pt-4 pb-3 text-center text-lg font-semibold text-neutral-950'

/** The pill under the card that holds Previous, the count and Next. */
export const PAGER_PILL_CLASS =
  'pointer-events-auto inline-flex items-center gap-1 rounded-full border border-white/20 bg-neutral-900 p-1 text-white'

/** The count between the two arrows. */
export const PAGER_COUNT_CLASS =
  'min-w-16 px-2 text-center text-sm font-medium text-white tabular-nums'

/** One round arrow of the pager: 40 px with a mouse and 44 px where a finger is, a lighter disc under the pointer and a darker one under a press. */
export const PAGER_BUTTON_CLASS =
  'inline-flex size-10 any-pointer-coarse:size-11 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/15 active:bg-white/5 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The close button, at the window's corner and outside the card: 44 px at every pointer. */
export const TOUR_CLOSE_CLASS =
  'pointer-events-auto absolute top-3 right-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 active:bg-white/5 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** A row of the week plan that stands behind the tour. */
export const PLAN_ROW_CLASS =
  'flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-neutral-950 px-4 py-3 text-sm text-neutral-100'

/** A column of a drawn picture: a white strip. */
export const SCENE_COLUMN_CLASS = 'relative rounded-md bg-white'

/** The pinned look of a pager arrow in the state key. */
export const PINNED_PAGER_BUTTON_CLASS = {
  rest: '',
  hover: 'bg-white/15',
  focus: 'outline-2 outline-offset-2 outline-white',
  press: 'bg-white/5 brightness-[.82]',
} as const

/** The shape of a pager arrow in the state key: a disc. */
export const SAMPLE_PAGER_BUTTON_CLASS =
  'inline-flex size-8 items-center justify-center rounded-full text-white'

/** The pill of a sample pager. */
export const SAMPLE_PILL_CLASS =
  'inline-flex w-fit items-center gap-1 rounded-full border border-white/20 bg-neutral-900 p-1 text-white'

/** The count in a sample pager. */
export const SAMPLE_COUNT_CLASS =
  'min-w-12 px-1 text-center text-xs font-medium text-white tabular-nums'

/** The small card of a sample that shows a picture and a caption. */
export const SAMPLE_CARD_CLASS =
  'flex w-full flex-col gap-1.5 rounded-[14px] bg-neutral-100 p-1.5 text-xs text-neutral-950'

/** The small picture of a sample card: the frame of the live step's picture, clipped, which the drawn scene fills. */
export const SAMPLE_PICTURE_CLASS =
  'relative aspect-video w-full overflow-hidden rounded-lg bg-neutral-300'
