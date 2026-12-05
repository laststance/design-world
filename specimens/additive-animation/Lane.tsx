import { useId } from 'react'
import type { ReactElement, RefObject } from 'react'

import {
  describePoint,
  destinationOf,
  jumpsOf,
  pathOf,
} from './additive-model.ts'
import type { AdditiveState, LaneMode } from './additive-model.ts'
import {
  BOX_CLASS,
  FIELD_CLASS,
  LANE_CLASS,
  LANE_CODE_CLASS,
  LANE_NOTE_CLASS,
  LANE_TITLE_CLASS,
  READOUT_CLASS,
  TONE_BOX_CLASS,
} from './class-names.ts'
import { PathPlot } from './PathPlot.tsx'
import type { Tone } from './PathPlot.tsx'

/** What {@link Lane} draws. */
interface LaneProps {
  /** Which lane: Replace or Add. */
  readonly tone: Tone
  /** The words that name the lane. */
  readonly title: string
  /** The `composite` option the lane runs with, as it is written in code. */
  readonly code: string
  /** The sentence under the readout: what this lane does with a move that starts while another runs. */
  readonly note: string
  /** The specimen's state. */
  readonly state: AdditiveState
  /** Where the lane keeps its box, which the hook moves. */
  readonly boxRef: RefObject<HTMLSpanElement | null>
}

/**
 * One lane of the specimen: its name and its `composite` option, a field with the box that really moves, the road the box
 * takes and where it ends drawn over the field, and a readout in words (where it ends and how many times it jumped).
 *
 * The specimen draws two: Replace, which lets the newest move win, and Add, which sums the moves.
 *
 * @param props - The lane's tone, words, state and box store.
 * @returns The lane.
 *
 * @example
 * ```tsx
 * <Lane boxRef={replaceRef} code="composite: 'replace'" note="…" state={state} title="Replace" tone="replace" />
 * ```
 */
export function Lane({
  tone,
  title,
  code,
  note,
  state,
  boxRef,
}: LaneProps): ReactElement {
  const titleId = useId()
  const mode: LaneMode = state.modes[tone]
  const jumps = jumpsOf(mode, state.origin, state.presses)
  const end = destinationOf(state.origin, state.presses)
  return (
    <section aria-labelledby={titleId} className={LANE_CLASS} data-lane={tone}>
      <h2 className={LANE_TITLE_CLASS} id={titleId}>
        {title}
      </h2>
      <p className={LANE_CODE_CLASS}>{code}</p>
      <div className={FIELD_CLASS}>
        <PathPlot
          end={end}
          layers={[
            {
              tone,
              points: pathOf(mode, state.origin, state.presses),
              jumps,
              isCut: mode === 'cut',
            },
          ]}
          origin={state.origin}
        />
        <span
          aria-hidden="true"
          className={`${BOX_CLASS} ${TONE_BOX_CLASS[tone]}`}
          data-box={tone}
          ref={boxRef}
        />
      </div>
      <p className={READOUT_CLASS} data-readout={tone}>
        Ends at {describePoint(end)} · Jumps: {jumps.length}
        {mode === 'cut' && state.presses.length > 0 ? ' · cut to the end' : ''}
      </p>
      <p className={LANE_NOTE_CLASS}>{note}</p>
    </section>
  )
}
