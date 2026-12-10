import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  ERROR_CLASS,
  NEW_TAG_CLASS,
  ROW_CLASS,
  ROW_META_CLASS,
  ROW_TITLE_CLASS,
  SAMPLE_BUTTON_CLASS,
  SAMPLE_REFRESH_BUTTON_CLASS,
} from './class-names.ts'
import { RefreshIcon } from './RefreshIcon.tsx'

/** The frame every sample stands in: a small window like the board's own. */
const SAMPLE_FRAME_CLASS =
  'overflow-hidden rounded-lg border border-white/15 bg-neutral-900'

/** The indicator's band in a sample, as tall as the list's travel in that phase. */
const SAMPLE_INDICATOR_CLASS =
  'flex flex-col items-center justify-center gap-1 text-sm text-neutral-200'

/** What a sample of the board shows above its first notice. */
interface SampleBoardProps {
  /** The indicator band above the list, none at rest. */
  readonly indicator?: ReactElement
  /** A panel above the list, such as the failure's. */
  readonly panel?: ReactElement
  /** Whether the first notice is one the last refresh brought. */
  readonly isFirstNew?: boolean
}

/**
 * A still picture of the top of the board: an optional indicator band, an optional panel, and its first notice.
 *
 * Drawn by each sample of the key.
 *
 * @param props - What stands above the first notice, and whether that notice is new.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleBoard isFirstNew />
 * ```
 */
function SampleBoard({
  indicator,
  panel,
  isFirstNew = false,
}: SampleBoardProps): ReactElement {
  return (
    <div className={SAMPLE_FRAME_CLASS}>
      {indicator}
      {panel}
      <div className={ROW_CLASS}>
        <div className="min-w-0">
          <p className={ROW_TITLE_CLASS}>
            {isFirstNew
              ? 'Glaze test tiles are out of the kiln'
              : 'Saw bench booked for Thursday evening'}
          </p>
          <p className={ROW_META_CLASS}>
            {isFirstNew ? 'Clay room, Now' : 'Wood room, 09:40'}
          </p>
        </div>
        {isFirstNew ? <span className={NEW_TAG_CLASS}>New</span> : null}
      </div>
    </div>
  )
}

/** The phases of the board that a reader reaches only by acting, each held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'resting',
    name: 'Resting',
    description:
      'The list sits at its top with nothing above it; the Refresh button waits beside the title.',
    sample: (
      <div className="flex flex-col gap-2">
        <span className={SAMPLE_REFRESH_BUTTON_CLASS}>
          <RefreshIcon className="size-5" />
          Refresh
        </span>
        <SampleBoard />
      </div>
    ),
  },
  {
    id: 'pulling',
    name: 'Pulling',
    description:
      'The list follows the finger at half its travel; the arrow turns and says to pull further.',
    sample: (
      <SampleBoard
        indicator={
          <div className={`${SAMPLE_INDICATOR_CLASS} h-10`}>
            <RefreshIcon className="size-6 text-neutral-50" turn={150} />
          </div>
        }
      />
    ),
  },
  {
    id: 'armed',
    name: 'Ready to release',
    description:
      'Past the threshold the arrow has turned fully and the words say that letting go will refresh.',
    sample: (
      <SampleBoard
        indicator={
          <div className={`${SAMPLE_INDICATOR_CLASS} h-[4.5rem]`}>
            <RefreshIcon className="size-6 text-neutral-50" turn={270} />
            <span>Release to refresh</span>
          </div>
        }
      />
    ),
  },
  {
    id: 'refreshing',
    name: 'Refreshing',
    description:
      'The list holds at the threshold while the request runs; a second pull or press asks for nothing more.',
    sample: (
      <SampleBoard
        indicator={
          <div className={`${SAMPLE_INDICATOR_CLASS} h-[4.5rem]`}>
            <RefreshIcon className="size-6 text-neutral-50" />
            <span>Refreshing…</span>
          </div>
        }
      />
    ),
  },
  {
    id: 'refreshed',
    name: 'Refreshed',
    description:
      'The new notices stand at the top marked New, and the status line says how many came.',
    sample: <SampleBoard isFirstNew />,
  },
  {
    id: 'nothing-new',
    name: 'Nothing new',
    description:
      'The list springs back unchanged, and the status line says that nothing came since the last refresh.',
    sample: (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-neutral-100">
          No new notices since the last refresh.
        </p>
        <SampleBoard />
      </div>
    ),
  },
  {
    id: 'failed',
    name: 'Failed, with Try again',
    description:
      'The notices already there stay; a panel at the top says the refresh failed and offers one way to retry.',
    sample: (
      <SampleBoard
        panel={
          <div className={ERROR_CLASS}>
            <p>The refresh failed. The notices below are as they were.</p>
            <span className={SAMPLE_BUTTON_CLASS}>Try again</span>
          </div>
        }
      />
    ),
  },
]

/**
 * The key under the live board: every phase it can be in, held still and named, since a reader reaches a pull's
 * phases, a refresh with nothing new and a failure only by acting.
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
      intro="Every phase of the board above, held still and named. Pull the list, press Refresh, or use the switch to make each one happen."
      states={NAMED_STATES}
    />
  )
}
