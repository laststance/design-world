import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { ACTION_CLASS } from './class-names.ts'
import { SPOTLIGHT_CARDS } from './spotlight-model.ts'
import { SpotlightFace } from './SpotlightFace.tsx'
import type { LightStyle } from './SpotlightFace.tsx'

/**
 * A card held still in one state, for the state key: the same face as a live card, with the pointer replaced by the
 * mark and the two properties the pointer would write. Its action is a look-alike, so that nothing in the sample takes
 * focus.
 *
 * @param props - Which card, the light's place if the light is on, and whether the action shows a keyboard ring.
 * @returns The sample.
 */
function SampleCard({
  id,
  light,
}: {
  readonly id: string
  /** Where the light stands, or none for a card at rest. */
  readonly light?: LightStyle
}): ReactElement {
  const card = SPOTLIGHT_CARDS.find((candidate) => candidate.id === id)
  // The key names only cards the specimen has
  if (card === undefined) {
    throw new Error(`The specimen has no card ${id}.`)
  }
  return (
    <SpotlightFace
      action={
        <span className={ACTION_CLASS}>Open {card.title.toLowerCase()}</span>
      }
      card={card}
      held={light === undefined ? undefined : { style: light }}
    />
  )
}

/** The states of the spotlight, named. Each sample is held still beside its name. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'No pointer on the card: a flat card with a faint border and no light.',
    sample: <SampleCard id="trail-maps" />,
  },
  {
    id: 'pointer-inside',
    name: 'Pointer inside',
    description:
      'A soft circle of light is centred on the pointer, and follows it across the card.',
    sample: (
      <SampleCard id="seed-swaps" light={{ '--x': '70px', '--y': '70px' }} />
    ),
  },
  {
    id: 'pointer-at-edge',
    name: 'Pointer at the edge',
    description:
      'The border lights up on the side nearest the pointer, so that the edge brightens where the pointer is and stays faint elsewhere.',
    sample: (
      <SampleCard id="rain-log" light={{ '--x': '0px', '--y': '48px' }} />
    ),
  },
  {
    id: 'keyboard-focus',
    name: 'Keyboard focus',
    description:
      'A white outline stands off the whole card and the light rests at its middle. Nothing depends on a pointer.',
    sample: (
      <div className="rounded-xl outline-2 outline-offset-2 outline-white">
        <SampleCard id="trail-maps" light={{ '--x': '50%', '--y': '50%' }} />
      </div>
    ),
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'A finger gets no light: a touch screen has no hover. The card shows the same words and the whole card is the press target.',
    sample: <SampleCard id="seed-swaps" />,
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'For a reader who asked their system for less motion, the light stays at the middle of the top edge while a pointer is over the card, and does not follow it.',
    sample: <SampleCard id="rain-log" light={{ '--x': '50%', '--y': '0px' }} />,
  },
]

/**
 * The key of the spotlight's states: each state held still beside its name and a sentence. The cards above it are the
 * real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the spotlight, held still and named. Use the cards above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
