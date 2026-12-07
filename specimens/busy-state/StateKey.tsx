import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { EMPTY_LINE, FAILURE_LINE, STATE_NAMES } from './busy-model.ts'
import {
  EMPTY_CLASS,
  FAILURE_ROW_CLASS,
  KEY_TWO_COLUMNS_CLASS,
  ROW_BOX_CLASS,
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_REGION_CLASS,
  SKELETON_BAR_CLASS,
  SKELETON_BAR_WIDTHS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The rows in the picture; none for an empty region. */
  readonly rows: readonly string[]
  /** How many skeleton rows follow them: the rows still to come, drawn as bars that stand still. */
  readonly skeletonRows?: number
  /** The words of an empty frame, which name it before the first load. */
  readonly emptyLine?: string
  /** Whether the request failed: the row that says so stands after the rows. */
  readonly hasFailure?: boolean
  /** The line under the picture: what tells the state apart. */
  readonly code: string
}

/**
 * A results region pinned in one state, for the state key: the region as the page draws it (a list in a box, its rows in
 * the page's own face and shading, its bars and its failure row) and the words that tell the state apart. It is a
 * picture, so it holds nothing that takes focus.
 *
 * @param props - The rows, the skeleton rows, the empty frame's words, whether the request failed and the line under the picture.
 * @returns The sample.
 */
function Sample({
  rows,
  skeletonRows = 0,
  emptyLine,
  hasFailure = false,
  code,
}: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      <ul className={SAMPLE_REGION_CLASS}>
        {emptyLine === undefined ? null : (
          <li className={EMPTY_CLASS}>{emptyLine}</li>
        )}
        {rows.map((row) => (
          <li className={ROW_BOX_CLASS} key={row}>
            {row}
          </li>
        ))}
        {/* A bar that stands still: a sample runs no animation */}
        {Array.from({ length: skeletonRows }, (_, place) => (
          <li
            className={ROW_BOX_CLASS}
            key={`skeleton-${String(rows.length + place)}`}
          >
            <span
              className={`${SKELETON_BAR_CLASS} ${SKELETON_BAR_WIDTHS[rows.length + place] ?? 'w-1/2'}`}
            />
          </li>
        ))}
        {hasFailure ? (
          <li className={FAILURE_ROW_CLASS}>{FAILURE_LINE}</li>
        ) : null}
      </ul>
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
    sample: (
      <Sample
        code={'aria-busy absent\nno rows yet'}
        emptyLine={EMPTY_LINE}
        rows={[]}
      />
    ),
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
        skeletonRows={3}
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
        hasFailure
        rows={['Harbour tour']}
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
    // The shared list stands three in a row from 1024 px, which leaves the fourth state alone: two and two instead
    <div className={KEY_TWO_COLUMNS_CLASS}>
      <StateKeyList
        intro="Every state of the region, held still and named. Load the results with each marking above to put the live region in each of them."
        states={NAMED_STATES}
      />
    </div>
  )
})
