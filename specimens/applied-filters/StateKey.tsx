import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CHIP_CROSS_CLASS,
  CLEAR_ROW_CLASS,
  NO_FILTERS_CLASS,
  SAMPLE_CHIP_CLASS,
  SAMPLE_CLASS,
  SAMPLE_CLEAR_ALL_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_KEY_CLASS,
  SAMPLE_ROOM_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The words on the pinned chips; none for a row with no chip. */
  readonly chips: readonly string[]
  /** The line under the picture: what tells this state apart. */
  readonly code: string
  /** Whether the room of a chip that a press just removed stands after the chips: empty, dashed. */
  readonly hasRoom?: boolean
}

/**
 * A row of applied filters pinned in one state, for the state key: the chips as the page draws them, Clear all under them
 * while any chip is in force, and the words that tell the state apart. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The chips, the line under the picture and whether a removed chip's room stands.
 * @returns The sample.
 */
function Sample({ chips, code, hasRoom = false }: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      <div className={SAMPLE_ROW_CLASS}>
        {/* With no chip the live row says so in words, in a line as tall as a chip */}
        {chips.length === 0 ? (
          <p className={NO_FILTERS_CLASS}>No filters applied.</p>
        ) : null}
        {chips.map((chip) => (
          <span className={SAMPLE_CHIP_CLASS} key={chip}>
            {chip}
            <span className={CHIP_CROSS_CLASS}>×</span>
          </span>
        ))}
        {/* The room of a chip that went, which no other chip has slid into */}
        {hasRoom ? <span className={SAMPLE_ROOM_CLASS} /> : null}
      </div>
      {/* Every chip in force has its Clear all under it, in a row of its own, as the live row has */}
      {chips.length === 0 ? null : (
        <div className={CLEAR_ROW_CLASS}>
          <span className={SAMPLE_CLEAR_ALL_CLASS}>Clear all</span>
        </div>
      )}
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
      'The row says so in words and keeps its height, and the count line says that every item shows.',
    sample: (
      <Sample chips={[]} code={'Showing 12 of 12 items\nrow height kept'} />
    ),
  },
  {
    id: 'applied',
    name: 'Filters applied',
    description:
      'Each filter in force is one chip, in a fixed order, with a Clear all button in a row of its own under them.',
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
      "A chip went. Its check box in the rail is unticked in the same beat and the focus moved to a neighbour chip. The chip's room stays empty until the pointer leaves the row, so that no other chip slides under the point that was pressed.",
    sample: (
      <Sample
        chips={['Lamps']}
        code={'Showing 4 of 12 items\nroom held, focus on a neighbour'}
        hasRoom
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
    // Four states stand two by two from 1024 px, never three and one with the fourth alone
    <div className={SAMPLE_KEY_CLASS}>
      <StateKeyList
        intro="Every state of the list, held still and named. Tick and remove values above to put the live list in each of them."
        states={NAMED_STATES}
      />
    </div>
  )
})
