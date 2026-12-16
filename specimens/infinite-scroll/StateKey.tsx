import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  ERROR_CLASS,
  SAMPLE_BUTTON_CLASS,
  SKELETON_ROW_CLASS,
  TAIL_CLASS,
} from './class-names.ts'

/** The frame every sample stands in: a small box like the list's own. */
const SAMPLE_FRAME_CLASS =
  'overflow-hidden rounded-lg border border-white/15 bg-neutral-900/50'

/** The states of the list that a reader reaches only by acting, each held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'ready',
    name: 'Ready, with Load more',
    description:
      "The list rests with more to load, and the button is the keyboard's way to the next batch.",
    sample: (
      <div className={`${SAMPLE_FRAME_CLASS} ${TAIL_CLASS}`}>
        <span className={SAMPLE_BUTTON_CLASS}>Load more</span>
      </div>
    ),
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'Placeholder rows, one for each note to come, stand where the notes will appear while they load.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS}>
        <div className={SKELETON_ROW_CLASS} />
        <div className={SKELETON_ROW_CLASS} />
        <p className="px-3 pb-3 text-center text-sm text-neutral-200">
          Loading 8 more items…
        </p>
      </div>
    ),
  },
  {
    id: 'error',
    name: 'Error, with Try again',
    description:
      'The notes already on the page stay; the end says what failed and offers one way to retry.',
    sample: (
      <div className="overflow-hidden rounded-lg border border-white/15 bg-neutral-900/50">
        <div className={ERROR_CLASS}>
          <p>The next 8 items did not load.</p>
          <span className={SAMPLE_BUTTON_CLASS}>Try again</span>
        </div>
      </div>
    ),
  },
  {
    id: 'end',
    name: 'End of results',
    description:
      'A line says the results end and how many there were; the button is gone.',
    sample: (
      <p className={`${SAMPLE_FRAME_CLASS} ${TAIL_CLASS}`}>
        You have reached the end: 40 items.
      </p>
    ),
  },
  {
    id: 'empty',
    name: 'Empty result',
    description:
      'A search that matches nothing says so, names the words, and offers Clear search.',
    sample: (
      <div className={`${SAMPLE_FRAME_CLASS} ${TAIL_CLASS}`}>
        <p>No items match "zzz".</p>
        <span className={SAMPLE_BUTTON_CLASS}>Clear search</span>
      </div>
    ),
  },
]

/**
 * The key under the live list: every state it can be in, held still and named, since a reader reaches the error and the
 * end only by acting.
 *
 * Drawn by the specimen's main component.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the list above, held still and named. Make each one happen with the switches and the search."
      states={NAMED_STATES}
    />
  )
}
