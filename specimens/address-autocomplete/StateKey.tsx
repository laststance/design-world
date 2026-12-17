import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  HINT_CLASS,
  NONE_FOUND_CLASS,
  NOTE_CLASS,
  OPTION_DETAIL_CLASS,
  OPTION_TITLE_CLASS,
  PINNED_FOCUS_CLASS,
  SAMPLE_INPUT_CLASS,
  SAMPLE_LIST_CLASS,
  SAMPLE_OPTION_CLASS,
  SAMPLE_STACK_CLASS,
} from './class-names.ts'

/** What {@link SampleInput} draws. */
interface SampleInputProps {
  /** What the input holds: nothing for an empty one. */
  readonly value?: string
  /** Whether the input is pinned as it is while the keyboard is in it. */
  readonly isFocused?: boolean
}

/**
 * An input pinned in one state, for the state key: the control's box with its text. It is a picture, so it holds
 * nothing that takes focus.
 *
 * @param props - The text and whether the focus ring is pinned on.
 * @returns The sample input.
 */
function SampleInput({
  value = '',
  isFocused = false,
}: SampleInputProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_INPUT_CLASS} ${isFocused ? PINNED_FOCUS_CLASS : ''}`}
    >
      {value}
    </span>
  )
}

/** What {@link SampleMatches} draws. */
interface SampleMatchesProps {
  /** The index of the highlighted match. */
  readonly active: number
}

/** The matches of the suggestions sample: three of the made-up addresses. */
const SAMPLE_MATCHES: readonly { title: string; detail: string }[] = [
  { title: '5 Chertwhorl Row', detail: 'Marrowby · QX7 4TB' },
  { title: '9 Chertwhorl Row', detail: 'Marrowby · QX7 4TB' },
  { title: '14 Chertwhorl Row, Flat 3', detail: 'Marrowby · QX7 4TB' },
]

/**
 * The list of matches pinned open with one match highlighted, for the state key.
 *
 * @param props - The index of the highlighted match.
 * @returns The sample list.
 */
function SampleMatches({ active }: SampleMatchesProps): ReactElement {
  return (
    <span className={SAMPLE_LIST_CLASS}>
      {SAMPLE_MATCHES.map((match, index) => (
        <span
          className={SAMPLE_OPTION_CLASS}
          data-active={index === active ? '' : undefined}
          key={match.title}
        >
          <span className={OPTION_TITLE_CLASS}>{match.title}</span>
          <span className={OPTION_DETAIL_CLASS}>{match.detail}</span>
        </span>
      ))}
    </span>
  )
}

/**
 * The states of the address finder, named. The finder above shows each of them as it happens; here each is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'Nothing typed yet. The label and the sentence under it say what to type, and the list is shut.',
    sample: (
      <span className={SAMPLE_STACK_CLASS} data-sample="empty">
        <SampleInput />
        <span className={HINT_CLASS}>
          Type a postcode or a street. The finder starts at 3 characters.
        </span>
      </span>
    ),
  },
  {
    id: 'typing',
    name: 'Typing',
    description:
      'Fewer than three characters, or a list the reader shut with Escape. The finder waits and says how far it needs.',
    sample: (
      <span className={SAMPLE_STACK_CLASS} data-sample="typing">
        <SampleInput value="QX" />
        <span className={NOTE_CLASS}>
          Keep typing: the finder looks from 3 characters.
        </span>
      </span>
    ),
  },
  {
    id: 'suggestions',
    name: 'Suggestions',
    description:
      'The list is open under the input. The highlighted match has a white bar and a lighter surface, and the focus stays in the input.',
    sample: (
      <span className={SAMPLE_STACK_CLASS} data-sample="suggestions">
        <SampleInput value="Chertwhorl" />
        <SampleMatches active={1} />
      </span>
    ),
  },
  {
    id: 'none-found',
    name: 'None found',
    description:
      'Three characters or more matched nothing. A dashed notice says so in words and points to the by-hand route.',
    sample: (
      <span className={SAMPLE_STACK_CLASS} data-sample="none-found">
        <SampleInput value="ZZ9 9ZZ" />
        <span className={NONE_FOUND_CLASS}>
          No address found for ZZ9 9ZZ. Check what you typed, or enter the
          address by hand.
        </span>
      </span>
    ),
  },
  {
    id: 'chosen',
    name: 'Chosen',
    description:
      'A match was chosen: the four structured fields are filled and stay editable, because the list can be wrong.',
    sample: (
      <span className={SAMPLE_STACK_CLASS} data-sample="chosen">
        <SampleInput value="14 Chertwhorl Row" />
        <SampleInput value="Flat 3" />
        <SampleInput value="Marrowby" />
        <SampleInput value="QX7 4TB" />
        <span className={NOTE_CLASS}>Chosen from the list.</span>
      </span>
    ),
  },
  {
    id: 'manual',
    name: 'Manual entry',
    description:
      'The reader chose Enter it by hand. The finder is put away and the four fields are empty, ready to type.',
    sample: (
      <span className={SAMPLE_STACK_CLASS} data-sample="manual">
        <SampleInput />
        <SampleInput />
        <span className={NOTE_CLASS}>Entered by hand.</span>
      </span>
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is in the input, in a field or on a button: a white outline stands off its edge.',
    sample: (
      <span className={SAMPLE_STACK_CLASS} data-sample="focus">
        <SampleInput isFocused value="Corvane" />
      </span>
    ),
  },
]

/**
 * The key of the address finder's states: a list with a pinned sample of each state beside its name and a sentence. The
 * finder above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a keystroke re-renders the page on its own and leaves
 * the key alone. The specimen draws it under the fields.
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
      intro="Every state of the address finder, held still and named. Type in the finder above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
