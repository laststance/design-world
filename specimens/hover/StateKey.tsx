import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import { PINNED_CONTROL_CLASS } from '../shared/transport-class-names.ts'

import {
  CARD_BASE_CLASS,
  CARD_STATE_CLASS,
  SAMPLE_BUTTON_CLASS,
} from './class-names.ts'
import { CARD_STATE_NAMES } from './hover-model.ts'
import type { CardState } from './hover-model.ts'
import { CardBody } from './TrailCard.tsx'
import type { Trail } from './TrailCard.tsx'

/** The trail every sample describes. */
const SAMPLE_TRAIL: Trail = {
  name: 'Heron Marsh',
  meta: '6 km, easy',
  details: 'Boardwalk. Closes at dusk.',
}

/** The look of the sample's button for each card state: the same pinned looks the transport controls use. */
const BUTTON_LOOK: Readonly<
  Record<CardState, keyof typeof PINNED_CONTROL_CLASS>
> = {
  rest: 'rest',
  hover: 'hover',
  focus: 'focus',
  press: 'press',
  touch: 'rest',
  disabled: 'disabled',
}

/** What {@link SampleCard} draws. */
interface SampleCardProps {
  /** The state to pin. */
  readonly state: CardState
  /** Whether the details are on show in this state. */
  readonly isDetailShown: boolean
}

/**
 * A card pinned in one state, for the state key: the same body and the same paint as the live card, with the state
 * held on by plain classes instead of by the pointer or the keyboard. It is a picture, so its button is not one.
 *
 * @param props - The state and whether the details show.
 * @returns The sample.
 */
function SampleCard({ state, isDetailShown }: SampleCardProps): ReactElement {
  return (
    <div
      className={`${CARD_BASE_CLASS} ${CARD_STATE_CLASS[state]} p-2!`}
      data-sample={state}
    >
      <CardBody
        isDetailShown={isDetailShown}
        isSample
        state={state}
        trail={SAMPLE_TRAIL}
      />
      <span
        className={`${SAMPLE_BUTTON_CLASS} ${PINNED_CONTROL_CLASS[BUTTON_LOOK[state]]}`}
      >
        {state === 'disabled' ? 'Trail closed' : 'Open trail'}
      </span>
    </div>
  )
}

/** The six states of the card, each with a sample and a sentence. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: CARD_STATE_NAMES.rest,
    description:
      'Nothing rests on the card. The details stay folded, and the title has no underline.',
    sample: <SampleCard isDetailShown={false} state="rest" />,
  },
  {
    id: 'hover',
    name: CARD_STATE_NAMES.hover,
    description:
      'A mouse or a pen rests on the card: it lifts, the edge brightens, the title is underlined and the details unfold.',
    sample: <SampleCard isDetailShown state="hover" />,
  },
  {
    id: 'focus',
    name: CARD_STATE_NAMES.focus,
    description:
      'The keyboard is on the card: the edge brightens, the button gets its ring, and the same details unfold that hover shows.',
    sample: <SampleCard isDetailShown state="focus" />,
  },
  {
    id: 'press',
    name: CARD_STATE_NAMES.press,
    description:
      'A press is down: the card sinks and darkens. A finger gives this state and no hover.',
    sample: <SampleCard isDetailShown={false} state="press" />,
  },
  {
    id: 'touch',
    name: CARD_STATE_NAMES.touch,
    description:
      'A device that cannot hover has no hover state to show, so the details are on the page all the time.',
    sample: <SampleCard isDetailShown state="touch" />,
  },
  {
    id: 'disabled',
    name: CARD_STATE_NAMES.disabled,
    description:
      'A dashed edge and dim words. It does not lift, and the reason it is closed is on the page, not behind hover.',
    sample: <SampleCard isDetailShown state="disabled" />,
  },
]

/**
 * The key of the card's six states, each pinned and named under the live cards.
 *
 * The specimen draws it once, at the bottom. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="The six states of a card, held still and named. The cards above are the live ones."
      states={NAMED_STATES}
    />
  )
})
