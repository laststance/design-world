import type { ReactElement } from 'react'

import { ErrorIcon } from '../shared/form-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  COUNT_CLASS,
  SAMPLE_DISABLED_CLASS,
  SAMPLE_EDGE_CLASS,
  SAMPLE_TEXT_CLASS,
} from './class-names.ts'
import {
  countCharacters,
  counterWords,
  NEAR_SAMPLE,
  statusOf,
} from './counter-model.ts'

/** A made-up note of exactly 120 characters, which sits on the limit. */
export const AT_LIMIT_SAMPLE =
  'The lamp is by the east door and the key is under the green pot. Please lock up at six, then leave the radio on. Thanks!'

/** A made-up note of 124 characters, which is four over the limit. */
export const OVER_LIMIT_SAMPLE =
  'The lamp is by the east door and the key is under the green pot. Please lock up at six and leave the radio on. Thanks a lot!'

/** A short made-up note, far from the limit. */
const SHORT_SAMPLE = 'The key is under the green pot.'

/** What {@link CounterSample} draws. */
interface CounterSampleProps {
  /** The words of the note; an empty string draws the placeholder. */
  readonly text: string
  /** Whether the textarea is disabled; not by default. */
  readonly isDisabled?: boolean
  /** The line under the count that says what a paste added; none by default. */
  readonly pasteNote?: string
}

/**
 * A note pinned in one state: a box with the note's words, the counter under it and, past the limit, the error line. It
 * holds no control, so it takes no focus; the page hides it from assistive technology.
 *
 * The state key below calls it once for each state.
 *
 * @param props - The note, whether it is disabled and the paste line.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <CounterSample text="The key is under the green pot." />
 * ```
 */
function CounterSample({
  text,
  isDisabled = false,
  pasteNote,
}: CounterSampleProps): ReactElement {
  const count = countCharacters(text)
  const status = statusOf(count)
  return (
    <div className="grid gap-1.5">
      <div
        className={`${SAMPLE_TEXT_CLASS} ${isDisabled ? SAMPLE_DISABLED_CLASS : SAMPLE_EDGE_CLASS[status]}`}
      >
        {text === '' ? 'Write a note…' : text}
      </div>
      <p className={`text-right ${COUNT_CLASS[status]}`}>
        {counterWords(count)}
      </p>
      {status === 'over' ? (
        <p className="flex items-start gap-1.5 text-xs text-rose-300">
          <ErrorIcon className="mt-0.5 size-3.5 shrink-0" />
          <span>Error: the note is too long to send.</span>
        </p>
      ) : null}
      {pasteNote === undefined ? null : (
        <p className="text-xs text-neutral-300">{pasteNote}</p>
      )}
    </div>
  )
}

/**
 * The states of the character counter, named. The note above shows each of them as it is used; the key under it holds
 * each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'No characters yet: the box shows its placeholder and the count reads 0 of the limit, in a quiet colour.',
    sample: <CounterSample text="" />,
  },
  {
    id: 'under',
    name: 'Under the limit',
    description:
      'Far from the limit the count is quiet and says only how many characters are used. Typing here announces nothing.',
    sample: <CounterSample text={SHORT_SAMPLE} />,
  },
  {
    id: 'near',
    name: 'Near the limit',
    description:
      'From 102 characters the count turns amber and adds how many are left. The status line says it once, not on every key.',
    sample: <CounterSample text={NEAR_SAMPLE} />,
  },
  {
    id: 'at',
    name: 'At the limit',
    description:
      'Exactly on the limit the count says "limit reached". The box does not stop the reader from typing on.',
    sample: <CounterSample text={AT_LIMIT_SAMPLE} />,
  },
  {
    id: 'over',
    name: 'Over the limit',
    description:
      'Past the limit the edge and the count turn rose, an error line with an icon says so, and the box is marked invalid. Nothing is cut off.',
    sample: <CounterSample text={OVER_LIMIT_SAMPLE} />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'Once the note is sent the box is dim and takes no focus, and the count stays as it was.',
    sample: <CounterSample isDisabled text={NEAR_SAMPLE} />,
  },
  {
    id: 'paste',
    name: 'After a paste',
    description:
      'A pasted text goes in whole, even past the limit, so the reader can cut it down. A line says how many characters came in.',
    sample: (
      <CounterSample
        pasteNote="Pasted 114 characters. Nothing was cut."
        text={OVER_LIMIT_SAMPLE}
      />
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the counter, held still and named. Use the note above to see each one as it happens.'
