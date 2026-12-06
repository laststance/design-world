import type { ReactElement } from 'react'

import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import { UiIcon } from '../shared/ui-icons.tsx'

import {
  BAR_ICON_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_CARET_CLASS,
  SAMPLE_PILL_CLASS,
  SAMPLE_RESULTS_CLASS,
  SAMPLE_STRIP_CLASS,
} from './expanding-class-names.ts'

/** The states of the header that a reader reaches only by acting, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'collapsed',
    name: 'Collapsed pill',
    description:
      'The field rests as a small grey pill at the right end of the header. On a phone it is an icon.',
    sample: (
      <div className={SAMPLE_STRIP_CLASS}>
        Guides
        <ChevronDownIcon className="ml-1 size-3" />
        <span className={SAMPLE_PILL_CLASS}>
          <UiIcon className="size-4" name="search" />
          Search
        </span>
      </div>
    ),
  },
  {
    id: 'grown',
    name: 'Grown with the caret',
    description:
      'A press grows the pill leftwards over the tabs in 200 ms and turns it white and raised. Reduced motion skips the movement.',
    sample: (
      <div className={SAMPLE_STRIP_CLASS}>
        <span className={SAMPLE_BAR_CLASS}>
          <UiIcon className={BAR_ICON_CLASS} name="search" />
          <span className={SAMPLE_CARET_CLASS} />
        </span>
      </div>
    ),
  },
  {
    id: 'typing',
    name: 'Typing, results start below',
    description:
      'Matches hang under the bar from a rule at its foot. They cover the page, so nothing under the pointer moves.',
    sample: (
      <div>
        <div className={SAMPLE_STRIP_CLASS}>
          <span className={SAMPLE_BAR_CLASS}>
            <UiIcon className={BAR_ICON_CLASS} name="search" />
            se
            <span className={SAMPLE_CARET_CLASS} />
          </span>
        </div>
        <div className={SAMPLE_RESULTS_CLASS}>Seed storage</div>
      </div>
    ),
  },
  {
    id: 'collapses',
    name: 'Collapsed again',
    description:
      'Escape, the Close button, a chosen result, or the focus leaving an empty bar, shrinks it back. Focus returns to the pill.',
    sample: (
      <div className={SAMPLE_STRIP_CLASS}>
        Guides
        <span className={SAMPLE_PILL_CLASS}>
          <UiIcon className="size-4" name="search" />
          Search
        </span>
      </div>
    ),
  },
]

/**
 * The key of the Search field specimen whose field grows across the header: each state a reader reaches only by pressing
 * the pill, held still and named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the page by {@link ExpandingField}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <ExpandingStateKey />
 * ```
 */
export function ExpandingStateKey(): ReactElement {
  return (
    // Four states stand two and two from 1024 px, never three and one (the shared key stands three in a row there)
    <div className="lg:[&_ul]:grid-cols-2">
      <StateKeyList
        intro="Each look the header takes, held still. The live header above is the real thing."
        states={NAMED_STATES}
      />
    </div>
  )
}
