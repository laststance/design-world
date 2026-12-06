import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CHEVRON_CLOSED_CLASS,
  CHEVRON_OPEN_CLASS,
  KEY_TWO_COLUMNS_CLASS,
  SAMPLE_BOX_CLASS,
  SAMPLE_BOXED_NAME_CLASS,
  SAMPLE_CHOSEN_BOX_CLASS,
  SAMPLE_CLASS,
  SAMPLE_COUNT_CLASS,
} from './class-names.ts'

/** The states of the diagram that a reader reaches only by acting, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'nothing',
    name: 'Nothing chosen',
    description:
      'The status line says so and says where to start. No box has a ring and no line of the source is boxed.',
    sample: (
      <div className={SAMPLE_CLASS}>
        <p>Nothing is chosen.</p>
        <div className={`${SAMPLE_BOX_CLASS} mt-2`}>
          <span className={SAMPLE_COUNT_CLASS}>1×</span>
          <span>getShelf</span>
        </div>
      </div>
    ),
  },
  {
    id: 'chosen',
    name: 'Box chosen',
    description:
      'A yellow ring round the box, the name boxed in the source, and the choice told in words in the status line.',
    sample: (
      <div className={SAMPLE_CLASS}>
        <div className={SAMPLE_CHOSEN_BOX_CLASS}>
          <span className={SAMPLE_COUNT_CLASS}>3×</span>
          <span>resize</span>
        </div>
        <p className="mt-3">
          .then(<span className={SAMPLE_BOXED_NAME_CLASS}>resize</span>)
        </p>
      </div>
    ),
  },
  {
    id: 'chain',
    name: 'Chain open',
    description:
      'Choosing a box opens its chain in the tree, so that the tree shows where the box sits among its neighbours.',
    sample: (
      <div className={SAMPLE_CLASS}>
        <p className="flex items-center gap-2">
          <span className={CHEVRON_OPEN_CLASS} />
          Chain from line 5 (3)
        </p>
        <p className="mt-1 pl-4">getCovers · app.js:5</p>
        <p className="pl-4 text-yellow-300">resize · app.js:6</p>
        <p className="pl-4">cache · app.js:7</p>
        <p className="mt-1 flex items-center gap-2">
          <span className={CHEVRON_CLOSED_CLASS} />
          Chain from line 8 (2)
        </p>
      </div>
    ),
  },
  {
    id: 'zoom',
    name: 'Zoomed out',
    description:
      'The rows are shorter and each box keeps its count and its name. The line reference leaves the box, and stays in its name for a screen reader.',
    sample: (
      <div className={`${SAMPLE_CLASS} grid gap-1`}>
        <div className={SAMPLE_BOX_CLASS}>
          <span className={SAMPLE_COUNT_CLASS}>1×</span>
          <span>getCovers</span>
        </div>
        <div className={SAMPLE_BOX_CLASS}>
          <span className={SAMPLE_COUNT_CLASS}>3×</span>
          <span>resize</span>
        </div>
      </div>
    ),
  },
]

/**
 * The key of the Async lanes specimen: each state a reader reaches only by choosing, opening or zooming, held still
 * and named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the diagram by {@link AsyncLanes}.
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
    <div className={KEY_TWO_COLUMNS_CLASS}>
      <StateKeyList
        intro="Each look the diagram takes, held still. The live diagram above is the real thing."
        states={NAMED_STATES}
      />
    </div>
  )
}
