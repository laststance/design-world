import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CHIP_CLASS,
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The words on the pinned chips; none for a row with no chip. */
  readonly chips: readonly string[]
  /** The line under the picture: what tells this state apart. */
  readonly code: string
}

/**
 * A row of applied filters pinned in one state, for the state key: the chips as the page draws them, and the words that
 * tell the state apart. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The chips and the line under the picture.
 * @returns The sample.
 */
function Sample({ chips, code }: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      <div className={SAMPLE_ROW_CLASS}>
        {chips.map((chip) => (
          <span className={SAMPLE_CHIP_CLASS} key={chip}>
            {chip} ×
          </span>
        ))}
      </div>
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The four named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'none',
    name: 'No filters',
    description:
      'The row is empty but keeps its height, and the count line says that every item shows.',
    sample: (
      <Sample chips={[]} code={'Showing 12 of 12 items\nrow height kept'} />
    ),
  },
  {
    id: 'applied',
    name: 'Filters applied',
    description:
      'Each filter in force is one chip, in a fixed order, with a Clear all button set apart at the end.',
    sample: (
      <Sample
        chips={['Lamps', 'White']}
        code={'Showing 2 of 12 items\nremoves: one filter each'}
      />
    ),
  },
  {
    id: 'removed',
    name: 'One removed',
    description:
      'A chip went. Its check box in the rail is unticked in the same beat, and the focus moved to a neighbour chip.',
    sample: (
      <Sample
        chips={['Lamps']}
        code={'Showing 4 of 12 items\nfocus: next chip'}
      />
    ),
  },
  {
    id: 'empty',
    name: 'No results',
    description:
      'The filters leave nothing. The chips stay, so the reader sees why, and a Clear all filters button stands in the empty list.',
    sample: (
      <Sample
        chips={['Shelves', 'Black']}
        code={'No results\nway out: Clear all filters'}
      />
    ),
  },
]

/**
 * The key of the list's four states, held still and named, each with the words that tell it apart. The live list above
 * is the real thing; this is the page naming what each look is.
 *
 * The specimen draws it under the results. It never changes, so it is memoised.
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
      intro="Every state of the list, held still and named. Tick and remove values above to put the live list in each of them."
      states={NAMED_STATES}
    />
  )
})
