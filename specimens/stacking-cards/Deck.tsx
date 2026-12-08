import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import {
  BODY_CLASS,
  CARD_CLASS,
  CARD_GAP_CLASS,
  END_ROOM_CLASS,
  LIVE_CLASS,
  PAGE_CLASS,
  PILE_CLASS,
  READOUT_CLASS,
  READOUT_ROW_CLASS,
  SCROLLER_CLASS,
  STATUS_WORD_CLASS,
  TITLE_CLASS,
  TITLE_ROW_CLASS,
} from './class-names.ts'
import { STACK_CARDS, stickyTopOf, topCardNumber } from './stack-model.ts'
import type { CardStatus } from './stack-model.ts'
import { StateKey } from './StateKey.tsx'
import { useStackStatuses } from './use-stack-statuses.ts'

/** The word of each status, shown on the card and nowhere else: it is for the eye, so a screen reader skips it. */
const STATUS_WORDS: Readonly<Record<CardStatus, string>> = {
  arriving: 'Arriving',
  stuck: 'Stuck',
  covered: 'Covered',
}

/**
 * Stacking cards, Deck: four made-up cards of a seed-saving club's year in a box that scrolls. Each card is sticky and
 * sticks a little lower than the one before it, so a card that arrives rises over the one that stopped, and each
 * covered card keeps its title strip in view as a step of the pile. The box is a labelled region the keyboard reaches
 * with Tab and scrolls with the arrow keys, Page Down and Space; a finger scrolls it too. A word on each card says
 * where it stands (Arriving, Stuck, Covered) and a line under the box says which card is on top. "Back to the first
 * card" scrolls to the start, smoothly unless the reader asked for reduced motion. Nothing moves by itself.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `stacking-cards--deck`. The state a
 * specimen starts in makes no difference to the pile, so it takes no props.
 *
 * @returns The page with the box, the readout and the key of the states.
 *
 * @example
 * ```tsx
 * <Deck />
 * ```
 */
export default function Deck(): ReactElement {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const stack = useStackStatuses(scrollerRef)
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className={LIVE_CLASS} data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">
            Stacking cards
          </h1>
          <p data-specimen-intro className="mt-1 text-sm text-neutral-300">
            Scroll the box. Each card sticks a little lower than the one before
            it, and the next card rises over it.
          </p>
        </header>
        <section
          aria-labelledby="pile-heading"
          className={`${LIVE_CLASS} flex flex-col gap-3`}
        >
          <h2 className="sr-only" id="pile-heading">
            The pile
          </h2>
          <div
            aria-label="Cards of a seed-saving club's year, scrollable"
            className={SCROLLER_CLASS}
            data-specimen-start=""
            onScroll={stack.onScroll}
            ref={scrollerRef}
            role="region"
            tabIndex={0}
          >
            <div className={PILE_CLASS}>
              {STACK_CARDS.map((card, index) => (
                <section
                  className={`${CARD_CLASS} ${card.backgroundClass} ${index === STACK_CARDS.length - 1 ? '' : CARD_GAP_CLASS}`}
                  data-card-status={stack.statuses[index]}
                  data-stack-card={card.id}
                  key={card.id}
                  style={{ top: stickyTopOf(index) }}
                >
                  <div className={TITLE_ROW_CLASS}>
                    <h3 className={TITLE_CLASS}>
                      {index + 1}. {card.title}
                    </h3>
                    <span aria-hidden="true" className={STATUS_WORD_CLASS}>
                      {STATUS_WORDS[stack.statuses[index] ?? 'arriving']}
                    </span>
                  </div>
                  <p className={BODY_CLASS}>{card.body}</p>
                </section>
              ))}
              <div aria-hidden="true" className={END_ROOM_CLASS} />
            </div>
          </div>
          <div className={READOUT_ROW_CLASS}>
            <p className={READOUT_CLASS} data-stack-readout="">
              Card {topCardNumber(stack.statuses)} of {STACK_CARDS.length} is on
              top.
            </p>
            <button
              className={QUIET_BUTTON_CLASS}
              onClick={stack.backToFirstCard}
              type="button"
            >
              Back to the first card
            </button>
          </div>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
