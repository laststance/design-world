import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_LINE_CLASS,
} from './class-names.ts'

/** One line of a sample: its words and whether the last press added it. */
interface SampleLine {
  /** The line's words. */
  readonly text: string
  /** Whether the line is one the last press added. */
  readonly isNew?: boolean
}

/** What {@link Sample} draws. */
interface SampleProps {
  /** The lines in the picture; none for an empty log. */
  readonly lines: readonly SampleLine[]
  /** The line under the picture: what tells this state apart. */
  readonly code: string
}

/**
 * A log pinned in one state, for the state key: a few lines with the new ones marked the way the page marks them, and
 * the words that tell the state apart. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The lines and the line under the picture.
 * @returns The sample.
 */
function Sample({ lines, code }: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      {lines.map((line) => (
        <div
          className={SAMPLE_LINE_CLASS}
          data-new={line.isNew === true ? 'true' : undefined}
          key={line.text}
        >
          {line.text}
        </div>
      ))}
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The five named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'No line has been written. The log is there, named, and a screen reader has nothing to say yet.',
    sample: <Sample code={'role="log"\nno lines'} lines={[]} />,
  },
  {
    id: 'appending',
    name: 'Appending',
    description:
      'One line joined the end. A log role reads that line and not the ones before it.',
    sample: (
      <Sample
        code={'reads: line 3 only'}
        lines={[{ text: 'line 2' }, { text: 'line 3', isNew: true }]}
      />
    ),
  },
  {
    id: 'burst',
    name: 'Burst',
    description:
      'Several lines joined at once. A log role reads them one after another, in order.',
    sample: (
      <Sample
        code={'reads: 4, 5, 6 in order'}
        lines={[
          { text: 'line 3' },
          { text: 'line 4', isNew: true },
          { text: 'line 5', isNew: true },
          { text: 'line 6', isNew: true },
        ]}
      />
    ),
  },
  {
    id: 'paused',
    name: 'Paused',
    description:
      'The reader scrolled up, so the view stops following. New lines are still announced, and a button jumps to them.',
    sample: (
      <Sample
        code={'view: not following\n2 new lines below'}
        lines={[{ text: 'line 3' }, { text: 'line 4' }]}
      />
    ),
  },
  {
    id: 'cleared',
    name: 'Cleared',
    description:
      'Clear took every line away. Taking lines away is not announced.',
    sample: <Sample code={'announced: nothing'} lines={[]} />,
  },
]

/**
 * The key of the log's five states, held still and named, each with the words that tell it apart. The live log above is
 * the real thing; this is the page naming what each look is.
 *
 * The specimen draws it under the report. It never changes, so it is memoised.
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
      intro="Every state of the log, held still and named. Use the buttons above to put the live log in each of them."
      states={NAMED_STATES}
    />
  )
})
