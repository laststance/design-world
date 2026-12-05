import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import type { BadgeId, BadgeStatus } from './badge-model.ts'
import { BadgeFace } from './BadgeCard.tsx'
import {
  BADGE_CARD_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_SHINE_CLASS,
} from './class-names.ts'

/** What {@link SampleBadge} draws. */
interface SampleBadgeProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly sample: BadgeStatus
  /** The badge the sample is of. */
  readonly id: BadgeId
  /** The look to pin. */
  readonly status: BadgeStatus
  /** The progress the sample holds. */
  readonly current: number
  /** The target of that badge. */
  readonly target: number
}

/**
 * A badge pinned in one status, for the state key: the same face as the live card on the same paint, and for the
 * newest unlock the band of light held part way across. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The sample's name, badge, status and progress.
 * @returns The sample.
 */
function SampleBadge({
  sample,
  id,
  status,
  current,
  target,
}: SampleBadgeProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_CARD_CLASS} ${BADGE_CARD_CLASS[status]}`}
      data-sample={sample}
    >
      <BadgeFace
        id={id}
        isCompact
        progress={{ current, target }}
        status={status}
      />
      {/* The shine is a band that crosses once: the sample holds it in the middle */}
      {status === 'just-unlocked' ? (
        <span aria-hidden="true" className={SAMPLE_SHINE_CLASS} />
      ) : null}
    </div>
  )
}

/** The five statuses a badge has, each with a sample and a sentence. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'locked',
    name: 'Locked',
    description:
      'Greyed out with a padlock, its goal in words and 0 of 3. It stays on the page so the person can see what is left.',
    sample: (
      <SampleBadge
        current={0}
        id="three-notes"
        sample="locked"
        status="locked"
        target={3}
      />
    ),
  },
  {
    id: 'in-progress',
    name: 'In progress',
    description:
      'The bar and the count fill with each real action, such as 2 of 3, and the padlock stays until the goal is met.',
    sample: (
      <SampleBadge
        current={2}
        id="three-walks"
        sample="in-progress"
        status="in-progress"
        target={3}
      />
    ),
  },
  {
    id: 'just-unlocked',
    name: 'Just unlocked',
    description:
      'A ring, a New tag and one band of light mark the badge the last action earned, and the strip above announces it. The band is left out when motion is reduced.',
    sample: (
      <SampleBadge
        current={3}
        id="three-walks"
        sample="just-unlocked"
        status="just-unlocked"
        target={3}
      />
    ),
  },
  {
    id: 'unlocked',
    name: 'Unlocked',
    description:
      'Full colour with no padlock, and the reason it was given. The next action takes the ring and the tag away; the badge stays.',
    sample: (
      <SampleBadge
        current={4}
        id="both-feet"
        sample="unlocked"
        status="unlocked"
        target={4}
      />
    ),
  },
  {
    id: 'hidden',
    name: 'Hidden until earned',
    description:
      'A surprise: no name, no goal and no bar, only a question mark. It shows what it is once its unlock is met.',
    sample: (
      <SampleBadge
        current={0}
        id="full-set"
        sample="hidden"
        status="hidden"
        target={3}
      />
    ),
  },
]

/**
 * The key of the achievement badge's five statuses, each pinned and named under the live badges.
 *
 * The specimen draws it once, below the grid. It never changes, so it is memoised.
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
      intro="The five statuses a badge has, held still and named. The badges above are the live ones."
      states={NAMED_STATES}
    />
  )
})
