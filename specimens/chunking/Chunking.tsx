import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { holdHeight, releaseHeight } from '../shared/hold-height.ts'

import {
  ORDER_SENTENCE,
  PHASE_NAMES,
  STUDY_SECONDS,
  TICK_INTERVAL_MS,
  chunkingReducer,
  initialChunkingState,
  seedFrom,
  statusLine,
  trialCounter,
} from './chunking-model.ts'
import type { ChunkingState } from './chunking-model.ts'
import {
  LAYOUT_CLASS,
  PAGE_CLASS,
  QUIET_BUTTON_CLASS,
  RESET_CELL_CLASS,
  STATUS_PANEL_CLASS,
  SUMMARY_CELL_CLASS,
  TRIAL_CELL_CLASS,
} from './class-names.ts'
import { StateKey } from './StateKey.tsx'
import { Summary } from './Summary.tsx'
import { TrialPanel } from './TrialPanel.tsx'

/**
 * Makes the state the page starts in, with a seed drawn from `Math.random`. It runs once, as the reducer's lazy
 * initialiser, so that the codes differ from one visit to the next while the reducer itself stays pure.
 *
 * @returns The first trial, ready.
 */
function drawInitialState(): ChunkingState {
  return initialChunkingState(seedFrom(Math.random()))
}

/**
 * Chunking: a recall test of made-up 12-digit codes. Four trials show a code either as one unbroken run or in three groups
 * of four, in the order run, groups, groups, run. The reader studies each code for six seconds, types it from memory, and
 * the page marks every digit right or wrong in place. After the fourth trial the summary compares the two forms by the
 * reader's own counts, and by nothing else. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of its variant. The state a specimen
 * starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its trial, its summary and its key.
 *
 * @example
 * ```tsx
 * <Chunking />
 * ```
 */
export default function Chunking(): ReactElement {
  const [state, dispatch] = useReducer(
    chunkingReducer,
    undefined,
    drawInitialState,
  )
  const isStudying = state.phase === 'studying'
  const trialCellRef = useRef<HTMLDivElement>(null)
  const summaryCellRef = useRef<HTMLDivElement>(null)
  const isReset = state.phase === 'reset'

  // The room that Reset held goes with the next trial, which draws its own panel
  useEffect(() => {
    // While the page still shows what Reset left, the room stays
    if (isReset) {
      return
    }
    releaseHeight(trialCellRef.current)
    releaseHeight(summaryCellRef.current)
  }, [isReset])

  // The countdown runs only while the code is on screen; any other phase and an unmount clear the interval
  useEffect(() => {
    // Outside the study phase there is no countdown to run
    if (!isStudying) {
      return undefined
    }
    const timer = window.setInterval(() => {
      dispatch({ type: 'tick' })
    }, TICK_INTERVAL_MS)
    return (): void => {
      window.clearInterval(timer)
    }
  }, [isStudying])

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">Chunking</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Study each made-up code for {STUDY_SECONDS} seconds, then type it
            from memory. The page marks every digit that is right in place.
          </p>
          {/* The order is part of the head, which the stage hides with it: no line stands alone above the panel */}
          <p className="text-xs text-neutral-300">{ORDER_SENTENCE}</p>
        </header>
        <div className={STATUS_PANEL_CLASS}>
          <p className="text-xs text-neutral-300">
            State:{' '}
            <strong
              className="font-semibold text-neutral-50"
              data-chunking-phase=""
            >
              {PHASE_NAMES[state.phase]}
            </strong>
            {' · '}
            {trialCounter(state)}
          </p>
          <p
            className="mt-1 text-sm text-neutral-100"
            data-chunking-message=""
            role="status"
          >
            {statusLine(state)}
          </p>
        </div>
        <div className={LAYOUT_CLASS}>
          <div className={TRIAL_CELL_CLASS} ref={trialCellRef}>
            <TrialPanel dispatch={dispatch} state={state} />
          </div>
          <div className={SUMMARY_CELL_CLASS} ref={summaryCellRef}>
            <Summary state={state} />
          </div>
          <div className={RESET_CELL_CLASS}>
            <button
              className={QUIET_BUTTON_CLASS}
              data-chunking-reset=""
              onClick={() => {
                // Reset makes the trial and the summary shorter: both keep their height, so Reset stays under the pointer
                holdHeight(trialCellRef.current)
                holdHeight(summaryCellRef.current)
                dispatch({ type: 'reset', seed: seedFrom(Math.random()) })
              }}
              type="button"
            >
              Reset
            </button>
          </div>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
