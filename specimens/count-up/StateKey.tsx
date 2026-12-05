import { memo } from 'react'
import type { ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { PRESSED_BUTTON_CLASS, SAMPLE_FIGURE_CLASS } from './class-names.ts'

/**
 * A figure held still, for the state key: the same large digits as a real card, with the number written out.
 *
 * @param props - The number as the page shows it.
 * @returns The sample.
 */
function SampleFigure({ text }: { readonly text: string }): ReactElement {
  return <p className={SAMPLE_FIGURE_CLASS}>{text}</p>
}

/** The states of the count, named. Each sample is held still beside its name. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'before-it-starts',
    name: 'Before it starts',
    description:
      'The figures wait at zero while less than 40% of the group is on the screen. Their cards already have the width of the totals.',
    sample: <SampleFigure text="0" />,
  },
  {
    id: 'counting',
    name: 'Counting',
    description:
      'The figures climb fast and slow down as they near the total, over two seconds. Scrolling away and back does not restart it.',
    sample: <SampleFigure text="1,092" />,
  },
  {
    id: 'finished',
    name: 'Finished',
    description:
      'Every figure shows its total. A screen reader found the same total before, during and after the count.',
    sample: <SampleFigure text="1,248" />,
  },
  {
    id: 'replaying',
    name: 'Replaying',
    description:
      'Replay count sends every figure back to zero and counts again, even while a count is on its way.',
    sample: (
      <div className="flex items-center gap-3">
        <SampleFigure text="0" />
        <span className={`${QUIET_BUTTON_CLASS} ${PRESSED_BUTTON_CLASS}`}>
          Replay count
        </span>
      </div>
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'For a reader who asked their system for less motion, the totals are there from the start and Replay count changes nothing.',
    sample: <SampleFigure text="1,248" />,
  },
  {
    id: 'long-number',
    name: 'Long number',
    description:
      'Thousands are grouped by commas and every digit has one width, so that 1,284,903 stays inside its card at 390 px.',
    sample: <SampleFigure text="1,284,903" />,
  },
  {
    id: 'decimals',
    name: 'Decimals',
    description:
      'A figure with a decimal shows one decimal at every step, 3.9 on the way to 4.8, so that its width and its shape never change.',
    sample: <SampleFigure text="3.9" />,
  },
]

/**
 * The key of the count's states: each state held still beside its name and a sentence. The statistics above it are the
 * real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: the count re-renders the page on every frame and
 * leaves the key alone.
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
      intro="Every state of the count, held still and named. Use the statistics above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
