import { Button } from '@base-ui/react/button'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  BUTTON_WORDS_CLASS,
  PAGE_CLASS,
  PAGE_HEADING_CLASS,
  PAGE_TEXT_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { ReservedNote } from '../shared/ReservedNote.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { Cup } from './Cup.tsx'
import {
  ACTION_CLASS,
  CARD_CLASS,
  CARD_ROW_CLASS,
  CLOSE_CLASS,
  HIGHLIGHT_CLASS,
  PICTURE_CLASS,
  WORDS_CLASS,
} from './promo-class-names.ts'
import {
  PROMO_SENTENCES,
  initialPromoState,
  promoNoteWords,
  promoReducer,
} from './promo-model.ts'
import { PromoKey } from './PromoKey.tsx'
import { LIVE_BOX_CLASS, PROMO_SLOT_CLASS } from './toast-class-names.ts'

/**
 * Toast, Promo card with a corner close: a promotional card held at the foot of a made-up page. A picture, one sentence
 * with one phrase in bold violet and one gradient call to action make up the card, and a close disc straddles its
 * top-right corner, so that the way out stands outside the content and never competes with the button. The card stands in a
 * slot of its own between the page's controls and the key, as tall as the card, so that it lies over no sample of the key and
 * a card that goes or comes moves nothing. There is no timer: the card stays until it is dismissed, and the dismissal is
 * kept; a button on the page brings it back. A press on the call to action only says what a real page would do. A key
 * under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `toast--promo-card-corner-close`. The state a specimen starts in decides whether the card starts on screen.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its page, its card and its key.
 *
 * @example
 * ```tsx
 * <PromoCorner initialState="open" />
 * ```
 */
export default function PromoCorner({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    promoReducer,
    initialState,
    initialPromoState,
  )
  const heading = useRef<HTMLHeadingElement>(null)
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <h1 className={PAGE_HEADING_CLASS} ref={heading} tabIndex={-1}>
          Plans
        </h1>
        <p data-specimen-intro className={PAGE_TEXT_CLASS}>
          A page with its own work to do: the card below it asks for nothing and
          waits until it is closed.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            className={QUIET_BUTTON_CLASS}
            data-specimen-start={state.isDismissed ? '' : undefined}
            onClick={() => {
              dispatch('bring-back')
            }}
          >
            <span className={BUTTON_WORDS_CLASS}>Show the card again</span>
          </Button>
        </div>
        {/* The line keeps the room of its longest sentence, so that a press moves nothing under it */}
        <ReservedNote
          sentences={PROMO_SENTENCES}
          words={promoNoteWords(state.note)}
        />
        {/* The card stands in a slot of its own above the key, as tall as the card, so that it lies over no sample */}
        <div className={PROMO_SLOT_CLASS}>
          <div
            className={LIVE_BOX_CLASS}
            data-open-by-design="the entry is the promo card itself: the page arrives with the offer on screen, as the app would raise it"
            role="status"
          >
            {state.isDismissed ? null : (
              <div className={CARD_CLASS} data-kind="promo">
                <div className={CARD_ROW_CLASS}>
                  <span className={PICTURE_CLASS}>
                    <Cup />
                  </span>
                  <p className={WORDS_CLASS}>
                    Try the Team plan free{' '}
                    <span className={HIGHLIGHT_CLASS}>for up to 14 days!</span>
                  </p>
                </div>
                <a
                  className={ACTION_CLASS}
                  data-specimen-start=""
                  href="#"
                  onClick={(event) => {
                    // The link is a stand-in: the page stays where it is and says what a real one would do
                    event.preventDefault()
                    dispatch('accept')
                  }}
                >
                  <span className={BUTTON_WORDS_CLASS}>
                    Start the free trial
                  </span>
                </a>
                <Button
                  aria-label="Close the offer"
                  className={CLOSE_CLASS}
                  onClick={() => {
                    dispatch('dismiss')
                    // The card is leaving: focus goes to the heading that stays, never to the page's body
                    heading.current?.focus()
                  }}
                >
                  <CloseIcon className="size-3.5" />
                </Button>
              </div>
            )}
          </div>
        </div>
        <PromoKey />
      </div>
    </AppScreen>
  )
}
