import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { STATE_NAMES } from './busy-model.ts'
import {
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_LINE_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The rows in the picture; none for an empty region. */
  readonly rows: readonly string[]
  /** The line under the picture: what tells the state apart. */
  readonly code: string
}

/**
 * A results region pinned in one state, for the state key: a few rows and the words that tell the state apart. It is a
 * picture, so it holds nothing that takes focus.
 *
 * @param props - The rows and the line under the picture.
 * @returns The sample.
 */
function Sample({ rows, code }: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      {rows.map((row) => (
        <p className={SAMPLE_LINE_CLASS} key={row}>
          {row}
        </p>
      ))}
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The four named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: STATE_NAMES.idle,
    description:
      'Nothing is loading. The region has no flag, and a screen reader has nothing to wait for.',
    sample: <Sample code={'aria-busy absent\nno rows yet'} rows={[]} />,
  },
  {
    id: 'busy',
    name: STATE_NAMES.busy,
    description:
      'Rows are arriving and the region is marked as mid-change, so the screen reader waits instead of reading each chunk.',
    sample: (
      <Sample
        code={'aria-busy="true"\nrows arrive silently'}
        rows={['Harbour tour', 'Lantern workshop']}
      />
    ),
  },
  {
    id: 'done',
    name: STATE_NAMES.done,
    description:
      'The flag came down in the same code path that finished the update, so the region is read once as one result.',
    sample: (
      <Sample
        code={'aria-busy removed\nread once'}
        rows={['Harbour tour', 'Lantern workshop', 'Tea tasting']}
      />
    ),
  },
  {
    id: 'stuck',
    name: STATE_NAMES.stuck,
    description:
      'The flag was never taken down, so the region went silent for good. No message put inside it will ever be spoken.',
    sample: (
      <Sample
        code={'aria-busy="true" forever\nsilent'}
        rows={['Harbour tour', 'Could not load the rest of the results.']}
      />
    ),
  },
]

/**
 * The key of the page's four named states, held still and named, each with the words that tell it apart. The live region
 * above is the real thing; this is the page naming what each look is.
 *
 * The specimen draws it under the region. It never changes, so it is memoised.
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
      intro="Every state of the region, held still and named. Load the results with each marking above to put the live region in each of them."
      states={NAMED_STATES}
    />
  )
})
