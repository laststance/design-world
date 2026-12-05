import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BAR_ENGINE_CLASS,
  DOT_OFF_CLASS,
  DOT_ON_CLASS,
  DOT_STARTING_CLASS,
  FIGURE_CLASS,
  FIGURE_NAME_CLASS,
  HIGH_CLASS,
  HIGH_MARK_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/** The states of the bar that a reader reaches only by acting, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'running',
    name: 'Engine running',
    description:
      'A filled dot and the words. The memory and processor figures move as services start and stop.',
    sample: (
      <div className={SAMPLE_BAR_CLASS}>
        <span className={BAR_ENGINE_CLASS}>
          <span className={DOT_ON_CLASS} />
          Engine running
        </span>
        <span>
          <span className={FIGURE_NAME_CLASS}>Memory</span>{' '}
          <span className={FIGURE_CLASS}>970 MB of 4.0 GB</span>
        </span>
      </div>
    ),
  },
  {
    id: 'starting',
    name: 'Engine starting',
    description:
      'A ring with a light centre and the words. The figures read two dashes until the engine is up.',
    sample: (
      <div className={SAMPLE_BAR_CLASS}>
        <span className={BAR_ENGINE_CLASS}>
          <span className={DOT_STARTING_CLASS} />
          Engine starting
        </span>
        <span>
          <span className={FIGURE_NAME_CLASS}>Memory</span>{' '}
          <span className={FIGURE_CLASS}>--</span>
        </span>
      </div>
    ),
  },
  {
    id: 'stopped',
    name: 'Engine stopped',
    description:
      'A plain ring and the words, so that the state is never colour alone. The disk keeps its figure.',
    sample: (
      <div className={SAMPLE_BAR_CLASS}>
        <span className={BAR_ENGINE_CLASS}>
          <span className={DOT_OFF_CLASS} />
          Engine stopped
        </span>
        <span>
          <span className={FIGURE_NAME_CLASS}>Disk</span>{' '}
          <span className={FIGURE_CLASS}>3.4 GB of 40 GB</span>
        </span>
      </div>
    ),
  },
  {
    id: 'high',
    name: 'Memory high',
    description:
      'From 85 percent of the limit the memory figure gains a mark and the word High, so that colour is not the only sign.',
    sample: (
      <div className={SAMPLE_BAR_CLASS}>
        <span>
          <span className={FIGURE_NAME_CLASS}>Memory</span>{' '}
          <span className={FIGURE_CLASS}>4.1 GB of 4.0 GB</span>{' '}
          <span className={HIGH_CLASS}>
            <span className={HIGH_MARK_CLASS} />
            High
          </span>
        </span>
      </div>
    ),
  },
  {
    id: 'row',
    name: 'Row under the pointer',
    description:
      'The row lights, and its Start or Stop button answers the press. The bar only reports and has no control.',
    sample: (
      <div className={SAMPLE_ROW_CLASS}>
        <span>queue-worker</span>
        <span className={FIGURE_CLASS}>780 MB</span>
      </div>
    ),
  },
]

/**
 * The key of the Engine and resource status bar specimen: each state of the bar, held still and named. Each sample is a
 * picture, with nothing in it that takes focus.
 *
 * Drawn under the table by {@link EngineBar}.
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
      intro="Each look the bar takes, held still. The live bar at the foot of the window is the real thing."
      states={NAMED_STATES}
    />
  )
}
