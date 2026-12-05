import type { ReactElement } from 'react'

import {
  PINNED_CLOSE_ON_DARK_CLASS,
  PINNED_FOCUS_RING_CLASS,
  SAMPLE_CLOSE_SHAPE_CLASS,
} from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_ANSWER_CLASS,
  SAMPLE_ANSWERS_CLASS,
  SAMPLE_CARD_CLASS,
} from './suggestion-class-names.ts'

/** What {@link SampleCard} draws. */
interface SampleCardProps {
  /** The classes that hold Yes in a state; none at rest. */
  readonly yesLook?: string
  /** The classes that hold No in a state; none at rest. */
  readonly noLook?: string
}

/**
 * A small card with its two answers held in one state, for the key. It is a picture, so nothing in it takes focus.
 *
 * @param props - The look of each answer.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleCard yesLook="bg-white/20" />
 * ```
 */
function SampleCard({
  yesLook = 'bg-white/10',
  noLook = 'bg-white/10',
}: SampleCardProps): ReactElement {
  return (
    <span className={SAMPLE_CARD_CLASS}>
      <span>Shall I play a focus mix?</span>
      <span className={SAMPLE_ANSWERS_CLASS}>
        <span className={`${SAMPLE_ANSWER_CLASS} ${yesLook}`}>Yes</span>
        <span className={`${SAMPLE_ANSWER_CLASS} ${noLook}`}>No</span>
      </span>
    </span>
  )
}

/** The states of the card, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'open',
    name: 'Open',
    description:
      'One question and two answers of one width and one weight: neither is made the easy way out, and both are replies.',
    sample: <SampleCard />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description: 'The answer under the pointer takes a lighter ground.',
    sample: <SampleCard noLook="bg-white/20" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'Focus lands on Yes when the card opens, and a white ring stands off whichever answer the keyboard is on.',
    sample: <SampleCard yesLook={`bg-white/10 ${PINNED_FOCUS_RING_CLASS}`} />,
  },
  {
    id: 'press',
    name: 'Press',
    description: 'The answer darkens while it is held down.',
    sample: <SampleCard yesLook="bg-white/10 brightness-[.82]" />,
  },
  {
    id: 'close',
    name: 'Close with the cross',
    description:
      'The cross in the corner dismisses the card without an answer, and takes a lighter ground under the pointer and a ring for the keyboard.',
    sample: (
      <span className="flex gap-2">
        <span
          className={`${SAMPLE_CLOSE_SHAPE_CLASS} ${PINNED_CLOSE_ON_DARK_CLASS.hover}`}
        >
          <CloseIcon className="size-4" />
        </span>
        <span
          className={`${SAMPLE_CLOSE_SHAPE_CLASS} ${PINNED_CLOSE_ON_DARK_CLASS.focus}`}
        >
          <CloseIcon className="size-4" />
        </span>
      </span>
    ),
  },
  {
    id: 'answered',
    name: 'Answered',
    description:
      'The card goes, the calendar is as it was, and a line on the page says what the answer led to: a Yes plays the mix, a No means no more asking today, the cross means it may ask tomorrow.',
    sample: (
      <span className="block w-full rounded-md border border-dashed border-white/20 p-2 text-xs text-neutral-200">
        Understood. Tallow will not ask again today.
      </span>
    ),
  },
]

/**
 * The key of the suggestion card's states: open, an answer in hover, focus and press, the close cross, and the line that
 * follows an answer, each pinned and named.
 *
 * The suggestion card specimen draws it under its page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <SuggestionKey />
 * ```
 */
export function SuggestionKey(): ReactElement {
  return (
    <StateKeyList
      intro="The card above is the real thing. Each look of its answers is held still here and named."
      states={NAMED_STATES}
    />
  )
}
