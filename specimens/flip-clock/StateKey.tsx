import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  COLON_CLASS,
  COLON_DOT_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'
import { FlipCard } from './FlipCard.tsx'
import type { Fold } from './FlipCard.tsx'

/**
 * A clock held still for the state key: four cards and the colon at a smaller size, one card of them optionally held
 * halfway through a fold.
 *
 * @param props - The four digits and, for a held fold, which card it is and what it folds from.
 * @returns The sample.
 */
function SampleClock({
  digits,
  heldFold,
}: {
  readonly digits: readonly [string, string, string, string]
  /** The fold held on the last card, or none. */
  readonly heldFold?: Fold
}): ReactElement {
  return (
    <div className={SAMPLE_ROW_CLASS}>
      <FlipCard digit={digits[0]} fold={null} />
      <FlipCard digit={digits[1]} fold={null} />
      <span className={COLON_CLASS}>
        <span className={COLON_DOT_CLASS} />
        <span className={COLON_DOT_CLASS} />
      </span>
      <FlipCard digit={digits[2]} fold={null} />
      <FlipCard digit={digits[3]} fold={heldFold ?? null} isFrozen />
    </div>
  )
}

/** The states of the clock, named. Each sample is held still beside its name. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'stopped',
    name: 'Stopped',
    description:
      'Three minutes on the cards and nothing moving. Start is ready, and the status line says nothing yet.',
    sample: <SampleClock digits={['0', '3', '0', '0']} />,
  },
  {
    id: 'running',
    name: 'Running',
    description:
      'The seconds card folds once a second. The other cards wait until their own digit changes.',
    sample: <SampleClock digits={['0', '2', '4', '1']} />,
  },
  {
    id: 'mid-fold',
    name: 'Mid-fold',
    description:
      'The old top half falls forward over the hinge, and the new bottom half waits edge-on. Both halves of a glyph meet at the hinge, with nothing clipped.',
    sample: (
      <SampleClock
        digits={['0', '2', '4', '0']}
        heldFold={{ from: '1', to: '0' }}
      />
    ),
  },
  {
    id: 'paused',
    name: 'Paused',
    description:
      'Pause stops the clock where it is, and the status line says where: Paused at 1 minute 12 seconds.',
    sample: <SampleClock digits={['0', '1', '1', '2']} />,
  },
  {
    id: 'finished',
    name: 'Finished',
    description:
      'The clock stops at zero and the status line says Time is up once. Start dims and does nothing; Reset and +1 minute still work.',
    sample: <SampleClock digits={['0', '0', '0', '0']} />,
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'For a reader who asked their system for less motion, each new digit replaces the old one at once, with no fold.',
    sample: <SampleClock digits={['0', '2', '4', '0']} />,
  },
]

/**
 * The key of the clock's states: each state held still beside its name and a sentence. The clock above it is the real
 * thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: the clock re-renders the page every second and leaves
 * the key alone.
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
      intro="Every state of the clock, held still and named. Use the clock above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
