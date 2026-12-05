import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { COUNT_CLASS } from './class-names.ts'
import { countCharacters } from './counter-model.ts'
import {
  EXAMPLE_CLASS,
  SAMPLE_BOX_CLASS,
  LIMIT_EDGE_CLASS,
  SAMPLE_PAIR_CLASS,
  UNDER_ROW_CLASS,
} from './limits-class-names.ts'
import { limitStatusOf, limitWords } from './limits-model.ts'

/** What {@link LimitSample} draws. */
interface LimitSampleProps {
  /** The example that stays inside the box. */
  readonly example: string
  /** What the box holds. */
  readonly text: string
  /** The most characters this box holds. */
  readonly limit: number
}

/**
 * A box pinned in one state: its example inside the top, its value under it, and its count under the right edge. Past the
 * limit the edge turns rose and an error line says by how many. It holds no control, so it takes no focus; the page
 * hides it from assistive technology.
 *
 * The state key below calls it once for each state.
 *
 * @param props - The example, the value and the box's limit.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <LimitSample example="e.g. Alder" limit={20} text="Alder" />
 * ```
 */
function LimitSample({ example, text, limit }: LimitSampleProps): ReactElement {
  const count = countCharacters(text)
  const status = limitStatusOf(count, limit)
  return (
    <div className="grid gap-1.5">
      <div className={`${SAMPLE_BOX_CLASS} ${LIMIT_EDGE_CLASS[status]}`}>
        <span className={EXAMPLE_CLASS}>{example}</span>
        {text === '' ? <span className="block min-h-5" /> : text}
      </div>
      <div className={UNDER_ROW_CLASS}>
        {/* The error line stands at the left, where its room is kept */}
        {status === 'over' ? (
          <p className={FIELD_ERROR_CLASS}>
            <ErrorIcon className={ERROR_ICON_CLASS} />
            <span>Error: {String(count - limit)} characters too long.</span>
          </p>
        ) : (
          <span />
        )}
        <p
          className={`${COUNT_CLASS[status]} ml-auto shrink-0 whitespace-nowrap`}
        >
          {limitWords(count, limit)}
        </p>
      </div>
    </div>
  )
}

/**
 * Two small boxes side by side with the same value and two limits, which is the idea of the variant in one picture.
 *
 * @returns The pair.
 *
 * @example
 * ```tsx
 * <LimitPair />
 * ```
 */
function LimitPair(): ReactElement {
  return (
    <div className={SAMPLE_PAIR_CLASS}>
      <LimitSample example="e.g. Alder" limit={20} text="Alder" />
      <LimitSample example="e.g. Awl-der" limit={40} text="Awl-der" />
    </div>
  )
}

/** A made-up value of 17 characters: near the limit of 20 and far under 40. */
const NEAR_TEXT = 'Alder-of-the-hall'

/** A made-up value of exactly 20 characters. */
const AT_TEXT = 'Alder-of-the-east-ga'

/** A made-up value of 23 characters: three past the limit of 20. */
const OVER_TEXT = 'Alder-of-the-east-gates'

/**
 * The states of the per-field limits, named. The card above shows each of them as it is used; the key under it holds
 * each pinned beside its name and a sentence.
 */
export const LIMIT_STATES: readonly NamedState[] = [
  {
    id: 'limits-differ',
    name: 'Limits differ',
    description:
      'Each box counts against its own maximum: a short value reads 5 / 20 in the box for the written name and 7 / 40 in the box for the said form.',
    sample: <LimitPair />,
  },
  {
    id: 'empty',
    name: 'Empty',
    description:
      'The example stays inside the box, above where the value goes, and the count reads 0 of the limit in a quiet colour.',
    sample: <LimitSample example="e.g. Alder" limit={20} text="" />,
  },
  {
    id: 'typing',
    name: 'Typing',
    description:
      'Far from the limit the count says only used over maximum, and the example is still there. Typing here announces nothing.',
    sample: <LimitSample example="e.g. Alder" limit={20} text="Alder" />,
  },
  {
    id: 'near',
    name: 'Near the limit',
    description:
      'From 17 of 20 characters the count turns amber and adds how many are left. The status line says it once, naming the box.',
    sample: <LimitSample example="e.g. Alder" limit={20} text={NEAR_TEXT} />,
  },
  {
    id: 'at',
    name: 'At the limit',
    description:
      'Exactly on the limit the count says "limit reached". The box does not stop the reader from typing on.',
    sample: <LimitSample example="e.g. Alder" limit={20} text={AT_TEXT} />,
  },
  {
    id: 'over',
    name: 'Over the limit',
    description:
      'Past the limit the edge and the count turn rose, an error line with an icon says by how many, and the box is marked invalid. Nothing is cut.',
    sample: <LimitSample example="e.g. Alder" limit={20} text={OVER_TEXT} />,
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const LIMITS_STATES_INTRO =
  'Every state of a counter with its own limit, held still and named. Use the card above to see each one as it happens.'
