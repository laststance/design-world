import { memo } from 'react'
import type { ReactElement } from 'react'

import { CardFace } from './BoardCard.tsx'
import {
  EMPTY_SLOT_CLASS,
  PINNED_CARD_CLASS,
  PINNED_TARGET_COLUMN_CLASS,
  SAMPLE_CARD_BASE_CLASS,
  SAMPLE_COLUMN_BASE_CLASS,
  STATE_ITEM_CLASS,
  STATE_LIST_CLASS,
} from './class-names.ts'

/** What {@link SampleCard} draws. */
interface SampleCardProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The state the sample is pinned in: a key of {@link PINNED_CARD_CLASS}. */
  readonly pinned: keyof typeof PINNED_CARD_CLASS
  /** The word of the card's status, or `null` at rest. */
  readonly statusWord?: string | null
  /** Whether the sample has a grip; a locked card has none. */
  readonly hasGrip?: boolean
}

/**
 * A card pinned in one state, for the state key: the same face as a real card, with the state held on by plain classes
 * instead of by the pointer, the keyboard or the board.
 *
 * @param props - The sample's id, its pinned state, its status word and whether it has a grip.
 * @returns The sample card.
 */
function SampleCard({
  id,
  pinned,
  statusWord = null,
  hasGrip = true,
}: SampleCardProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_CARD_BASE_CLASS} ${PINNED_CARD_CLASS[pinned]}`}
      data-sample={id}
    >
      <CardFace hasGrip={hasGrip} statusWord={statusWord} title="Sample card" />
    </div>
  )
}

/** One named state: its name, one sentence about it and a pinned sample of it. */
interface NamedState {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly sample: ReactElement
}

/**
 * The states of the board, named. The board above shows each of them as it is used; here each is held still beside its
 * name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description: 'A card nobody is touching.',
    sample: <SampleCard id="rest" pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the card: its border and its surface get lighter. A touch screen has no hover.',
    sample: <SampleCard id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on the card: a white outline stands off its edge.',
    sample: <SampleCard id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the card: it turns darker and its border brighter.',
    sample: <SampleCard id="press" pinned="press" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A locked card cannot be picked up. It says Locked in words and has a dashed border.',
    sample: (
      <SampleCard
        hasGrip={false}
        id="disabled"
        pinned="disabled"
        statusWord="Locked"
      />
    ),
  },
  {
    id: 'drag-in-progress',
    name: 'Drag in progress',
    description:
      'The card dragged by a pointer stays in its place, dimmed and dashed, while a copy follows the pointer. By keyboard the card in hand has a white border and says In hand.',
    sample: (
      <SampleCard
        id="drag-in-progress"
        pinned="dragging"
        statusWord="Dragging"
      />
    ),
  },
  {
    id: 'drop-target',
    name: 'Drop target',
    description:
      'The column under the pointer lights up, and a line shows where the card would land.',
    sample: (
      <div
        className={`${SAMPLE_COLUMN_BASE_CLASS} ${PINNED_TARGET_COLUMN_CLASS}`}
        data-sample="drop-target"
      >
        <SampleCard id="drop-target-card" pinned="rest" />
        <span className="h-1 rounded-full bg-white" />
      </div>
    ),
  },
  {
    id: 'after-drop',
    name: 'After drop',
    description:
      'The card just dropped keeps a green border and the word Dropped until the next pick up.',
    sample: (
      <SampleCard id="after-drop" pinned="dropped" statusWord="Dropped" />
    ),
  },
  {
    id: 'empty-column',
    name: 'Empty column',
    description: 'A column with no cards shows a dashed place to drop one.',
    sample: (
      <p className={EMPTY_SLOT_CLASS} data-sample="empty-column">
        No cards. Drop one here.
      </p>
    ),
  },
]

/**
 * The key of the board's states: a list with a pinned sample of each state beside its name and a sentence. The
 * board above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a drag re-renders the board on every pointer move and
 * leaves the key alone. The specimen draws it under the board.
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
    <section aria-labelledby="states-heading">
      <h2
        className="text-base font-semibold text-neutral-50"
        id="states-heading"
      >
        States
      </h2>
      <p className="mt-1 mb-3 text-sm text-neutral-300">
        Every state of the board, held still and named. Use the board above to
        see each one as it happens.
      </p>
      <ul className={STATE_LIST_CLASS}>
        {NAMED_STATES.map((state) => (
          <li className={STATE_ITEM_CLASS} key={state.id}>
            <div aria-hidden="true">{state.sample}</div>
            <div>
              <h3 className="text-sm font-semibold text-neutral-50">
                {state.name}
              </h3>
              <p className="mt-1 text-sm text-neutral-300">
                {state.description}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
})
