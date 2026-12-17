import { Dialog } from '@base-ui/react/dialog'
import { useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { StatusLine } from '../shared/OpenerList.tsx'
import { ArrowIcon } from '../shared/popup-icons.tsx'
import { QUIET_SIZED_BUTTON_CLASS } from '../shared/sized-button-class-names.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CAPTION_CLASS,
  PAGER_BUTTON_CLASS,
  PAGER_COUNT_CLASS,
  PAGER_KEYFRAMES,
  PAGER_PILL_CLASS,
  PICTURE_FRAME_CLASS,
  PLAN_ROW_CLASS,
  SLIDE_BACK_CLASS,
  SLIDE_FORWARD_CLASS,
  TOUR_CARD_CLASS,
  TOUR_CLOSE_CLASS,
  TOUR_LAYER_CLASS,
} from './pager-class-names.ts'
import {
  initialPagerState,
  PAGER_CAPTIONS,
  pagerCount,
  pagerReducer,
  stepAt,
} from './pager-model.ts'
import { PagerKey } from './PagerKey.tsx'
import { PagerScene } from './PagerScenes.tsx'

/** The id of the trigger, which the dialog names as the one that opened it, so that focus returns to it. */
const TRIGGER_ID = 'tour-trigger'

/** The made-up days of the week plan that stands behind the tour. */
const PLAN_DAYS: readonly { readonly day: string; readonly what: string }[] = [
  { day: 'Monday', what: 'Choir rehearsal' },
  { day: 'Wednesday', what: 'Dentist at nine' },
  { day: 'Friday', what: 'Train to the coast' },
]

/**
 * A cross: the mark of the close button. It is a picture; the button's own name says what it does.
 *
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <CrossIcon />
 * ```
 */
function CrossIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  )
}

/**
 * Product tour, Modal tour with a pager: a button on a made-up week plan starts a modal tour of three pictures, each
 * drawn in CSS with one line under it. A pill under the card holds Previous, the count (1 of 3) and Next, and Next on
 * the last step wraps to the first. The arrow keys do what the two buttons do, the line under the picture is a live
 * region, the close button stands at the window's corner outside the card, and Escape or a press beside the card
 * closes the tour and returns focus to the trigger. A picture slides in only where motion is welcome.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `product-tour--modal-pager-tour`.
 *
 * @param props - The state the specimen starts in: `open` raises the tour on its first step.
 * @returns The fake application with the week plan, the tour and the key of states.
 *
 * @example
 * ```tsx
 * <PagerTour initialState="open" />
 * ```
 */
export default function PagerTour({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    pagerReducer,
    initialState === 'open',
    initialPagerState,
  )
  const nextRef = useRef<HTMLButtonElement>(null)
  const step = stepAt(state.stepIndex)

  const moveByKey = (event: KeyboardEvent<HTMLElement>): void => {
    // The two arrow keys do what the two buttons do
    switch (event.key) {
      case 'ArrowRight':
        dispatch({ type: 'next' })
        break
      case 'ArrowLeft':
        dispatch({ type: 'previous' })
        break
      default:
    }
  }

  return (
    <Dialog.Root
      onOpenChange={(isOpen) => {
        dispatch({ type: isOpen ? 'open' : 'close' })
      }}
      open={state.isOpen}
      triggerId={TRIGGER_ID}
    >
      <style>{PAGER_KEYFRAMES}</style>
      <AppScreen inert={state.isOpen}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-4 md:px-8 md:py-6">
          {/* The tour's Close stands 12px in from the window's corner and is 44px wide: the header leaves that corner free at every width, so that the Close never lies over the Start the tour button under the scrim */}
          <header className="flex flex-wrap items-center justify-between gap-3 pr-12">
            <h1 className="text-xl font-semibold text-neutral-50">Week plan</h1>
            <Dialog.Trigger
              className={`${QUIET_SIZED_BUTTON_CLASS} min-w-36`}
              data-specimen-start=""
              id={TRIGGER_ID}
            >
              Start the tour
            </Dialog.Trigger>
          </header>
          <ul aria-label="This week" className="flex flex-col gap-2">
            {PLAN_DAYS.map((entry) => (
              <li className={PLAN_ROW_CLASS} key={entry.day}>
                <span className="font-medium">{entry.day}</span>
                <span className="text-neutral-300">{entry.what}</span>
              </li>
            ))}
          </ul>
          <StatusLine label="Last event" message={state.message} />
          <PagerKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={BACKDROP_CLASS} />
        <Dialog.Popup
          className={TOUR_LAYER_CLASS}
          data-covers-by-design="the variant is the modal tour itself, and its open card lies over the page it tours"
          data-specimen-overlay=""
          initialFocus={nextRef}
          onKeyDown={moveByKey}
        >
          <Dialog.Close aria-label="Close tour" className={TOUR_CLOSE_CLASS}>
            <CrossIcon />
          </Dialog.Close>
          <Dialog.Title className="sr-only">Tarnquoll tour</Dialog.Title>
          <Dialog.Description className="sr-only">
            Three steps. The arrow buttons and the left and right arrow keys
            move between them, and Escape closes the tour.
          </Dialog.Description>
          <div className={TOUR_CARD_CLASS}>
            <div className={PICTURE_FRAME_CLASS}>
              {/* A new step is a new picture, so that it slides in where motion is welcome */}
              <div
                className={
                  state.direction === 'forward'
                    ? SLIDE_FORWARD_CLASS
                    : SLIDE_BACK_CLASS
                }
                key={state.stepIndex}
              >
                <PagerScene scene={step.id} />
              </div>
            </div>
            <div className="grid">
              {/* One invisible copy of each caption, breaking its lines as the caption's `p` does: the cell is as tall as the longest at the card's width, so that a caption of one line more moves no pager under the finger (#908) */}
              {PAGER_CAPTIONS.map((caption) => (
                <span
                  aria-hidden="true"
                  className={`${CAPTION_CLASS} invisible col-start-1 row-start-1 text-pretty before:content-[attr(data-caption)]`}
                  data-caption={caption}
                  key={caption}
                />
              ))}
              <p
                className={`${CAPTION_CLASS} col-start-1 row-start-1`}
                role="status"
              >
                {step.caption}
              </p>
            </div>
          </div>
          <div className={PAGER_PILL_CLASS}>
            <button
              aria-label="Previous step"
              className={PAGER_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'previous' })
              }}
              type="button"
            >
              <ArrowIcon className="size-5" direction="left" />
            </button>
            <p className={PAGER_COUNT_CLASS}>{pagerCount(state.stepIndex)}</p>
            <button
              aria-label="Next step"
              className={PAGER_BUTTON_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'next' })
              }}
              ref={nextRef}
              type="button"
            >
              <ArrowIcon className="size-5" direction="right" />
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
