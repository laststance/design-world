import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CARD_CLASS,
  SAMPLE_PILE_CLASS,
  STATUS_WORD_CLASS,
  TITLE_CLASS,
  TITLE_ROW_CLASS,
} from './class-names.ts'
import { STACK_CARDS } from './stack-model.ts'

/**
 * A card held still for the state key: its title row with its status word, over the same background as a live card.
 *
 * @param props - Which card, and the word of the status it is held in.
 * @returns The sample.
 */
function SampleCard({
  index,
  word,
}: {
  readonly index: number
  readonly word: string
}): ReactElement {
  const card = STACK_CARDS[index]
  // The key names only cards the specimen has
  if (card === undefined) {
    throw new Error(`The specimen has no card number ${String(index + 1)}.`)
  }
  return (
    <div className={`${SAMPLE_CARD_CLASS} ${card.backgroundClass}`}>
      <div className={TITLE_ROW_CLASS}>
        <span className={TITLE_CLASS}>
          {index + 1}. {card.title}
        </span>
        <span className={STATUS_WORD_CLASS}>{word}</span>
      </div>
    </div>
  )
}

/** The states of the pile, named. Each sample is held still beside its name. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'arriving',
    name: 'Arriving',
    description:
      'A card that has not reached its place scrolls up with the page, below the cards already in the pile.',
    sample: <SampleCard index={1} word="Arriving" />,
  },
  {
    id: 'stuck',
    name: 'Stuck',
    description:
      'The card that has reached its place stops there while the page scrolls on, and the next card rises over it.',
    sample: <SampleCard index={2} word="Stuck" />,
  },
  {
    id: 'covered',
    name: 'Covered',
    description:
      'A card the next one has covered keeps only its top strip in view, as a step of the pile, with its title in it.',
    sample: (
      <div className={SAMPLE_PILE_CLASS}>
        <div className="absolute inset-x-0 top-0">
          <SampleCard index={0} word="Covered" />
        </div>
        <div className="absolute inset-x-0 top-10">
          <SampleCard index={1} word="Stuck" />
        </div>
      </div>
    ),
  },
  {
    id: 'keyboard-focus',
    name: 'Keyboard focus',
    description:
      'The box can be reached with Tab and scrolled with the arrow keys, Page Down and Space. A white outline stands off it while it has the keyboard.',
    sample: (
      <div className="rounded-xl outline-2 outline-offset-2 outline-white">
        <SampleCard index={0} word="Stuck" />
      </div>
    ),
  },
  {
    id: 'complete',
    name: 'Complete pile',
    description:
      'At the end of the scroll every card has reached its place: the last one is stuck on top and each earlier one shows its strip.',
    sample: (
      <div className={SAMPLE_PILE_CLASS}>
        <div className="absolute inset-x-0 top-0">
          <SampleCard index={0} word="Covered" />
        </div>
        <div className="absolute inset-x-0 top-3">
          <SampleCard index={1} word="Covered" />
        </div>
        <div className="absolute inset-x-0 top-6">
          <SampleCard index={2} word="Covered" />
        </div>
        <div className="absolute inset-x-0 top-9">
          <SampleCard index={3} word="Stuck" />
        </div>
      </div>
    ),
  },
]

/**
 * The key of the pile's states: each state held still beside its name and a sentence. The pile above it is the real
 * thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a scroll re-renders the page and leaves the key alone.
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
      intro="Every state of the pile, held still and named. Scroll the box above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
