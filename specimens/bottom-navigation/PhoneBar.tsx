import type { ReactElement } from 'react'

import { HeldSentence } from '../shared/HeldSentence.tsx'

import { badgeOf, DESTINATIONS } from './bar-model.ts'
import type { Bar, DestinationId } from './bar-model.ts'
import { BarItem } from './BarItem.tsx'
import {
  BAR_CARD_CLASS,
  BAR_HEADING_CLASS,
  BAR_LIST_CLASS,
  BAR_NOTE_CLASS,
  PHONE_CLASS,
  SCREEN_CLASS,
  SCREEN_LINE_CLASS,
  SCREEN_SHORT_LINE_CLASS,
  SCREEN_TITLE_CLASS,
} from './class-names.ts'

/** What {@link PhoneBar} draws. */
interface PhoneBarProps {
  /** The bar: its words, its destinations and its badges. */
  readonly bar: Bar
  /** The destination that is current now. */
  readonly current: DestinationId
  /** What happens when an item is pressed: it gets the destination of the item. */
  readonly onPress: (destination: DestinationId) => void
}

/**
 * A card with a phone in it: a heading, a sentence, a drawn screen that names the current place, and the real bar at the
 * phone's foot. Pressing an item moves the bar's current mark (`aria-current`, the pill and the bold label) and the
 * screen's title with it, so that the bar does what the page says it does.
 *
 * {@link BottomNavigation} draws one for each of its three bars.
 *
 * @param props - The bar, its current destination and the press handler.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <PhoneBar bar={BARS[0]} current="home" onPress={() => undefined} />
 * ```
 */
export function PhoneBar({
  bar,
  current,
  onPress,
}: PhoneBarProps): ReactElement {
  return (
    <section aria-label={bar.heading} className={BAR_CARD_CLASS}>
      <h2 className={BAR_HEADING_CLASS}>{bar.heading}</h2>
      <p className={BAR_NOTE_CLASS}>
        <HeldSentence words={bar.note} />
      </p>
      <div className={PHONE_CLASS}>
        <div aria-hidden="true" className={SCREEN_CLASS}>
          <p className={SCREEN_TITLE_CLASS}>{DESTINATIONS[current].label}</p>
          <div className={SCREEN_LINE_CLASS} />
          <div className={SCREEN_SHORT_LINE_CLASS} />
        </div>
        <nav aria-label={bar.label}>
          <ul className={BAR_LIST_CLASS}>
            {bar.destinations.map((id) => (
              <BarItem
                badge={badgeOf(bar, id)}
                destination={DESTINATIONS[id]}
                isCurrent={id === current}
                key={id}
                onPress={() => {
                  onPress(id)
                }}
              />
            ))}
          </ul>
        </nav>
      </div>
    </section>
  )
}
