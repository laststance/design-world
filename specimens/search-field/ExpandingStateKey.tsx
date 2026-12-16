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
import { initialExpanding } from './expanding-model.ts'
import { matchPages } from './search-model.ts'

/**
 * The letters the still of typing holds: the ones the open field starts with, so that the still lists what the live
 * field lists for them (#1014: it held "se" over one match where the field lists two).
 */
const TYPED_IN_THE_STILL = initialExpanding(true).query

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
            {TYPED_IN_THE_STILL}
            <span className={SAMPLE_CARET_CLASS} />
          </span>
        </div>
        <div className={SAMPLE_RESULTS_CLASS}>
          {matchPages(TYPED_IN_THE_STILL).map((page) => (
            <div key={page.id}>{page.title}</div>
          ))}
        </div>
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
    <StateKeyList
      intro="Each look the header takes, held still. The live header above is the real thing."
      states={NAMED_STATES}
    />
  )
}
