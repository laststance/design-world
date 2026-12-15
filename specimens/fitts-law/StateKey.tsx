import { memo } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { GuideLine } from './Board.tsx'
import {
  MISS_MARK_CLASS,
  PINNED_BUTTON_CLASS,
  SAMPLE_BOARD_CLASS,
  SAMPLE_DISC_CLASS,
  SAMPLE_START_CLASS,
  SAMPLE_TARGET_CLASS,
  SAMPLE_WORDS_CLASS,
} from './class-names.ts'

/** What {@link SampleBoard} draws. */
interface SampleBoardProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** What stands on the little board: its words, its Start disc and its target. */
  readonly children: ReactNode
}

/**
 * A little board pinned in one state, for the state key: a square with whatever the state puts on it. It is a picture,
 * so it holds nothing that takes focus.
 *
 * @param props - The sample's id and what stands on it.
 * @returns The sample board.
 */
function SampleBoard({ id, children }: SampleBoardProps): ReactElement {
  return (
    <span className={SAMPLE_BOARD_CLASS} data-sample={id}>
      {children}
    </span>
  )
}

/** The centre of the Start disc on a sample board, in hundredths of its side. */
const SAMPLE_START = { x: 50, y: 86 } as const

/** The centre of the target on a sample board, in hundredths of its side. */
const SAMPLE_TARGET = { x: 68, y: 32 } as const

/** Where the Start disc stands on a sample board. */
const SAMPLE_START_STYLE: CSSProperties = {
  left: `${String(SAMPLE_START.x)}%`,
  top: `${String(SAMPLE_START.y)}%`,
}

/** Where the target stands on a sample board, and how wide it is. */
const SAMPLE_TARGET_STYLE: CSSProperties = {
  left: `${String(SAMPLE_TARGET.x)}%`,
  top: `${String(SAMPLE_TARGET.y)}%`,
  width: '22%',
  height: '22%',
}

/**
 * The Start button pinned in one state the pointer or the keyboard gives it, for the state key.
 *
 * @param props - The sample's id and the pinned look: a key of {@link PINNED_BUTTON_CLASS}.
 * @returns The sample button.
 */
function SampleStart({
  id,
  pinned,
}: {
  readonly id: string
  readonly pinned: keyof typeof PINNED_BUTTON_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_START_CLASS} ${PINNED_BUTTON_CLASS[pinned]}`}
      data-sample={id}
    >
      Start
    </span>
  )
}

/**
 * The states of the specimen, named. The board above shows each of them as it happens; here each is held still beside
 * its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'waiting',
    name: 'Waiting',
    description:
      'No target is on show. Start is white and the page says which target comes next, with its index of difficulty.',
    sample: (
      <SampleBoard id="waiting">
        <span className={SAMPLE_DISC_CLASS} style={SAMPLE_START_STYLE} />
        <span className={`${SAMPLE_WORDS_CLASS} top-[40%]`}>Press Start</span>
      </SampleBoard>
    ),
  },
  {
    id: 'target-shown',
    name: 'Target shown',
    description:
      'The amber target is on the board and the clock runs from this moment. A dashed line shows the distance from Start.',
    sample: (
      <SampleBoard id="target-shown">
        <GuideLine from={SAMPLE_START} to={SAMPLE_TARGET} />
        <span className={SAMPLE_DISC_CLASS} style={SAMPLE_START_STYLE} />
        <span className={SAMPLE_TARGET_CLASS} style={SAMPLE_TARGET_STYLE} />
      </SampleBoard>
    ),
  },
  {
    id: 'hit',
    name: 'Hit',
    description:
      'The target was pressed. The target leaves, the time shows in the status line and in the table, and Start waits for the next one.',
    sample: (
      <SampleBoard id="hit">
        <span className={SAMPLE_DISC_CLASS} style={SAMPLE_START_STYLE} />
        <span className={SAMPLE_WORDS_CLASS}>
          Hit
          <br />
          612 ms
        </span>
      </SampleBoard>
    ),
  },
  {
    id: 'miss',
    name: 'Miss',
    description:
      'A press landed outside the target. A cross marks the place, the target stays and the clock keeps running.',
    sample: (
      <SampleBoard id="miss">
        <span className={SAMPLE_DISC_CLASS} style={SAMPLE_START_STYLE} />
        <span className={SAMPLE_TARGET_CLASS} style={SAMPLE_TARGET_STYLE} />
        <span className={MISS_MARK_CLASS} style={{ left: '30%', top: '46%' }}>
          ✕
        </span>
      </SampleBoard>
    ),
  },
  {
    id: 'finished',
    name: 'Finished',
    description:
      'The ninth target of the round was pressed: every size has been pressed at every distance. Start begins another round.',
    sample: (
      <SampleBoard id="finished">
        <span className={SAMPLE_WORDS_CLASS}>
          9 of 9
          <br />
          pressed
        </span>
      </SampleBoard>
    ),
  },
  {
    id: 'reset',
    name: 'Reset',
    description:
      'Reset empties the tables and the list, and the target order starts again from the first target.',
    sample: (
      <SampleBoard id="reset">
        <span className={SAMPLE_WORDS_CLASS}>
          Nothing
          <br />
          measured
        </span>
      </SampleBoard>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over Start: it turns brighter. A touch screen has no hover.',
    sample: <SampleStart id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on Start, on the target or on Reset: a white outline stands off its edge.',
    sample: <SampleStart id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on Start: it turns darker for as long as it is held.',
    sample: <SampleStart id="press" pinned="press" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'While a target is on show Start has nothing to do: it turns dashed and dim and keeps its place in the tab order.',
    sample: <SampleStart id="disabled" pinned="disabled" />,
  },
]

/**
 * The key of the specimen's states: a list with a pinned sample of each state beside its name and a sentence. The board
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a press re-renders the page on its own and leaves the
 * key alone. The specimen draws it under the results.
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
      intro="Every state of the specimen, held still and named. Press Start above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
