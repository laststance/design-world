import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CHOSEN_ROW_CLASS,
  SAMPLE_FIELD_CLASS,
  SAMPLE_FOCUSED_FIELD_CLASS,
  SAMPLE_GUESS_CLASS,
  SAMPLE_LIST_CLASS,
  SAMPLE_NOTE_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/** What {@link GuessField} draws: the typed letters, the selected remainder and the rows under the caret. */
interface GuessFieldProps {
  /** The text the reader typed. */
  readonly typed: string
  /** The guess's remainder, drawn selected; none for no guess. */
  readonly remainder?: string
  /** The rows of the list, the highlighted one named by `chosen`. */
  readonly rows?: readonly string[]
  /** The highlighted row, among `rows`. */
  readonly chosen?: string
  /** Whether the keyboard is on the field. */
  readonly isFocused?: boolean
  /** The sentence under the field. */
  readonly note?: string
}

/**
 * Draws a field held still in one state for the key: the typed letters, the remainder as the selected range, and the
 * list under it. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - What the field shows.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <GuessField remainder="ways" typed="al" />
 * ```
 */
function GuessField({
  typed,
  remainder = '',
  rows = [],
  chosen,
  isFocused = false,
  note,
}: GuessFieldProps): ReactElement {
  return (
    <div>
      <div
        className={isFocused ? SAMPLE_FOCUSED_FIELD_CLASS : SAMPLE_FIELD_CLASS}
      >
        {typed}
        {remainder === '' ? null : (
          <span className={SAMPLE_GUESS_CLASS}>{remainder}</span>
        )}
      </div>
      {rows.length === 0 ? null : (
        <div className={SAMPLE_LIST_CLASS}>
          {rows.map((row) => (
            <div
              className={
                row === chosen ? SAMPLE_CHOSEN_ROW_CLASS : SAMPLE_ROW_CLASS
              }
              key={row}
            >
              {row}
            </div>
          ))}
        </div>
      )}
      {note === undefined ? null : <p className={SAMPLE_NOTE_CLASS}>{note}</p>}
    </div>
  )
}

/** The states of the field that a reader reaches only by typing, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'guess',
    name: 'Guess selected',
    description:
      'The field holds the whole word. What the reader typed is plain and the rest is a selected range.',
    sample: <GuessField isFocused remainder="ways" typed="al" />,
  },
  {
    id: 'list',
    name: 'List under the caret',
    description:
      'Other candidates hang under the start of the word, the guess highlighted with a line round it.',
    sample: (
      <GuessField
        chosen="also"
        remainder="so"
        rows={['also', 'always', 'almost']}
        typed="al"
      />
    ),
  },
  {
    id: 'moved',
    name: 'Arrow moves the guess',
    description:
      'Down moves the highlight, and the selected remainder in the text changes to the new row at once.',
    sample: (
      <GuessField
        chosen="almost"
        remainder="most"
        rows={['also', 'always', 'almost']}
        typed="al"
      />
    ),
  },
  {
    id: 'accepted',
    name: 'Accepted',
    description:
      'Enter, Right arrow, End or a press on a row makes the guess typed text. The selection and the list go.',
    sample: <GuessField isFocused typed="almost" />,
  },
  {
    id: 'dropped',
    name: 'Dropped with Escape',
    description:
      'Escape takes the guess out of the text and shuts the list. Only what was typed stays.',
    sample: <GuessField isFocused typed="al" />,
  },
  {
    id: 'none',
    name: 'No candidates',
    description:
      'No word of the list begins with these letters, so there is no guess and no list, and the line says so.',
    sample: <GuessField note="No completions for zq." typed="zq" />,
  },
]

/**
 * The key of the Inline autocomplete specimen: each state a reader reaches only by typing or by a key, held still and
 * named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the field by {@link CaretList}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each look the field takes, held still. The live field above is the real thing."
      states={NAMED_STATES}
    />
  )
}
