import { useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { prefersReducedMotion } from '../shared/reduced-motion-query.ts'

import {
  ACTION_CLASS,
  GRID_CLASS,
  LIVE_CLASS,
  MESSAGE_CLASS,
  PAGE_CLASS,
} from './class-names.ts'
import { darkenCard, lightCard } from './spotlight-dom.ts'
import { SPOTLIGHT_CARDS } from './spotlight-model.ts'
import { SpotlightFace } from './SpotlightFace.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Lights the card under a pointer event, with the reader's own setting for motion.
 *
 * @param event - The pointer event of the card.
 */
function followPointer(event: ReactPointerEvent<HTMLElement>): void {
  lightCard(event.currentTarget, event, prefersReducedMotion())
}

/**
 * Puts the light out of the card the pointer left.
 *
 * @param event - The pointer event of the card.
 */
function unfollowPointer(event: ReactPointerEvent<HTMLElement>): void {
  darkenCard(event.currentTarget)
}

/**
 * Cursor spotlight, Card grid: three made-up cards of a garden's notice board on a dark page. A soft circle of light
 * follows a mouse or a pen over a card, and the card's border brightens on the side nearest the pointer. A finger gets
 * no light, because a touch screen has no hover, and loses nothing: each card is one button that opens it, by mouse,
 * finger or keyboard. The keyboard gets a white outline round the whole card and the light at its middle. A reader who
 * asked for reduced motion gets the light at one fixed place instead of one that follows. The words on the cards are
 * the same in every state: the light shows nothing that the words do not say.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `cursor-spotlight--card-grid`. The
 * state a specimen starts in makes no difference to the cards, so it takes no props.
 *
 * @returns The page with the cards, the sentence of the last press and the key of the states.
 *
 * @example
 * ```tsx
 * <CardGrid />
 * ```
 */
export default function CardGrid(): ReactElement {
  const [opened, setOpened] = useState('')
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className={LIVE_CLASS}>
          <h1 className="text-xl font-semibold text-neutral-50">
            Cursor spotlight cards
          </h1>
          <p data-specimen-intro className="mt-1 text-sm text-neutral-300">
            Move a mouse over a card and the light follows it. On a touch screen
            the cards look the same and open with a tap.
          </p>
        </header>
        <section
          aria-labelledby="notice-heading"
          className={`${LIVE_CLASS} flex flex-col gap-3`}
        >
          <h2 className="sr-only" id="notice-heading">
            Notice board
          </h2>
          <div className={GRID_CLASS} data-live-cards="">
            {SPOTLIGHT_CARDS.map((card) => (
              <SpotlightFace
                action={
                  <button
                    className={ACTION_CLASS}
                    data-specimen-start={
                      card.id === 'trail-maps' ? '' : undefined
                    }
                    onClick={() => {
                      setOpened(`Opened ${card.title}.`)
                    }}
                    type="button"
                  >
                    Open {card.title.toLowerCase()}
                  </button>
                }
                card={card}
                handlers={{
                  onPointerEnter: followPointer,
                  onPointerMove: followPointer,
                  onPointerLeave: unfollowPointer,
                }}
                key={card.id}
              />
            ))}
          </div>
          <p className={MESSAGE_CLASS} role="status">
            {opened}
          </p>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
