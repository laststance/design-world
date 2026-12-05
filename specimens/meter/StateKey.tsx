import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CODE_CLASS,
  SAMPLE_FILL_CLASS,
  SAMPLE_TRACK_CLASS,
} from './class-names.ts'
import type { MeterRegion } from './meter-model.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** How full the track is, from 0 to 100. */
  readonly percent: number
  /** The region that colours the fill. */
  readonly region: MeterRegion
  /** The line under the picture: what tells the state apart. */
  readonly code: string
}

/**
 * A meter pinned in one state, for the state key: a track with its fill in the colour of a region. It is a picture, so it
 * holds nothing that takes focus.
 *
 * @param props - How full the track is, its region and the line under the picture.
 * @returns The sample.
 */
function Sample({ percent, region, code }: SampleProps): ReactElement {
  return (
    <div className="grid gap-2">
      <div className={SAMPLE_TRACK_CLASS}>
        <div
          className={SAMPLE_FILL_CLASS}
          data-region={region}
          style={{ width: `${percent}%` }}
        />
      </div>
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The five named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'optimum',
    name: 'Optimum',
    description:
      'The value is in the good part of the range, so the fill takes the good colour and the chip says so in words.',
    sample: <Sample code={'region: optimum'} percent={30} region="optimum" />,
  },
  {
    id: 'suboptimal',
    name: 'Sub-optimal',
    description:
      'The value is in the middle part of the range: it is worth a look, and not yet a problem.',
    sample: (
      <Sample code={'region: suboptimal'} percent={62} region="suboptimal" />
    ),
  },
  {
    id: 'even-less-good',
    name: 'Even less good',
    description:
      'The value is in the bad part of the range. The chip names it, so that the colour is never the only sign.',
    sample: (
      <Sample
        code={'region: even less good'}
        percent={92}
        region="even-less-good"
      />
    ),
  },
  {
    id: 'empty',
    name: 'Empty',
    description:
      'The value is the minimum. The track has no fill, and the value still reads 0 to a screen reader.',
    sample: <Sample code={'aria-valuenow="0"'} percent={0} region="optimum" />,
  },
  {
    id: 'full',
    name: 'Full',
    description:
      'The value is the maximum. The fill reaches the end of the track and goes no further.',
    sample: (
      <Sample
        code={'aria-valuenow="100"'}
        percent={100}
        region="even-less-good"
      />
    ),
  },
]

/**
 * The key of the meter's five states, held still and named. A meter is read, not pressed, so it has no hover, press or
 * disabled look of its own; the slider above it is the one control, and the live meter is the real thing.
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
      intro="Every state of a meter, held still and named. A meter takes no hover, press or focus: use the slider above to move the live one through them."
      states={NAMED_STATES}
    />
  )
})
