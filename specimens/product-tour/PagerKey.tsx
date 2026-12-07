import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import { SampleSizedButton } from '../shared/SampleSizedButton.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_PAGER_BUTTON_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_COUNT_CLASS,
  SAMPLE_PAGER_BUTTON_CLASS,
  SAMPLE_PICTURE_CLASS,
  SAMPLE_PILL_CLASS,
} from './pager-class-names.ts'
import { PagerScene } from './PagerScenes.tsx'

/** What {@link SamplePager} draws. */
interface SamplePagerProps {
  /** The count the pager reads, such as `2 of 3`. */
  readonly count: string
  /** The look held on the Next arrow. */
  readonly nextLook: keyof typeof PINNED_PAGER_BUTTON_CLASS
}

/**
 * The pager pill held still and small: Previous, the count and Next, with a look held on the Next arrow by plain
 * classes. It is a picture inside the key, so nothing in it takes focus.
 *
 * {@link PagerKey} draws one for each look of the pager.
 *
 * @param props - The count and the look of the Next arrow.
 * @returns The sample pager.
 *
 * @example
 * ```tsx
 * <SamplePager count="1 of 3" nextLook="hover" />
 * ```
 */
function SamplePager({ count, nextLook }: SamplePagerProps): ReactElement {
  return (
    <div className={SAMPLE_PILL_CLASS}>
      <span
        className={`${SAMPLE_PAGER_BUTTON_CLASS} ${PINNED_PAGER_BUTTON_CLASS.rest}`}
      >
        <ArrowIcon className="size-4" direction="left" />
      </span>
      <span className={SAMPLE_COUNT_CLASS}>{count}</span>
      <span
        className={`${SAMPLE_PAGER_BUTTON_CLASS} ${PINNED_PAGER_BUTTON_CLASS[nextLook]}`}
      >
        <ArrowIcon className="size-4" direction="right" />
      </span>
    </div>
  )
}

/** The sentence under the States heading: what the key is of, and where the live tour is. */
const STATES_INTRO =
  'Each look of the tour, held still and named. The Start the tour button above is the live one; inside it the arrow keys, Escape and the corner button all work.'

/** The states of the tour, named. The dialog is the real thing; here each look is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Only the trigger stands on the page. Closing the tour returns focus to it.',
    sample: (
      <SampleSizedButton look="rest" tone="quiet">
        Start the tour
      </SampleSizedButton>
    ),
  },
  {
    id: 'first',
    name: 'First step',
    description:
      'A picture, one line under it and the pager pill: Previous, the count 1 of 3, and Next.',
    sample: (
      <div className="flex flex-col gap-2">
        <div className={SAMPLE_CARD_CLASS}>
          {/* The picture of the live first step, the week with a block of free hours dragged out */}
          <div className={SAMPLE_PICTURE_CLASS}>
            <PagerScene scene="hours" />
          </div>
          <p className="px-1 text-center text-xs font-semibold">
            Drag across the hours you are free
          </p>
        </div>
        <SamplePager count="1 of 3" nextLook="rest" />
      </div>
    ),
  },
  {
    id: 'wrap',
    name: 'Last step, then back to the first',
    description:
      'Next on 3 of 3 goes round to 1 of 3, and Previous on 1 of 3 goes to the last step. The tour has no dead end.',
    sample: <SamplePager count="3 of 3" nextLook="rest" />,
  },
  {
    id: 'hover',
    name: 'Next hovered',
    description:
      'Under a mouse the arrow gets a lighter disc. A touch screen has no hover.',
    sample: <SamplePager count="2 of 3" nextLook="hover" />,
  },
  {
    id: 'focus',
    name: 'Next focused',
    description:
      'The keyboard is on the arrow: a white ring stands off the disc. The left and right arrow keys move the tour from anywhere inside it.',
    sample: <SamplePager count="2 of 3" nextLook="focus" />,
  },
  {
    id: 'press',
    name: 'Next pressed',
    description:
      'While the arrow is held down it is darker than it is under a mouse, with or without reduced motion.',
    sample: <SamplePager count="2 of 3" nextLook="press" />,
  },
]

/**
 * The key of the pager tour's states, named, under the page's plan.
 *
 * {@link PagerTour} draws it at the end of the page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <PagerKey />
 * ```
 */
export function PagerKey(): ReactElement {
  return <StateKeyList intro={STATES_INTRO} states={NAMED_STATES} />
}
