import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { Board } from './Board.tsx'
import {
  CONTROL_BUTTON_CLASS,
  LAYOUT_CLASS,
  STATUS_PANEL_CLASS,
} from './class-names.ts'
import {
  PHASE_NAMES,
  ROUND_SIZE,
  fittsReducer,
  initialFittsState,
  statusLine,
} from './fitts-model.ts'
import { Results } from './Results.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Fitts's law: a board with a Start button and a target that shows at one of three sizes and one of three distances. The
 * reader presses Start, then presses the target, and the page times each press, groups the times by size and distance
 * next to the index of difficulty the sources define, and says which target was fastest and which slowest. A mouse, a pen
 * and a finger work the same way; a keyboard reader presses Start with Enter, Tabs once to the target and presses Enter,
 * and those times stay in a table of their own. A press outside the target is a miss, marked where it landed. Nothing
 * moves on its own, so there is no motion to reduce. A key under the results names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `fitts-law--targets`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its board, its results and its key.
 *
 * @example
 * ```tsx
 * <FittsLaw />
 * ```
 */
export default function FittsLaw(): ReactElement {
  const [state, dispatch] = useReducer(
    fittsReducer,
    undefined,
    initialFittsState,
  )
  const startRef = useRef<HTMLButtonElement>(null)
  const trialInRound = (state.presses.length % ROUND_SIZE) + 1

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">Fitts's law</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Press Start, then press the highlighted target as fast as you can.
            With a keyboard, press Start with Enter, then Tab once and press
            Enter.
          </p>
        </header>
        <div className={STATUS_PANEL_CLASS}>
          <p className="text-xs text-neutral-300">
            State:{' '}
            <strong
              className="font-semibold text-neutral-50"
              data-fitts-phase=""
            >
              {PHASE_NAMES[state.phase]}
            </strong>
            {' · '}
            Target {trialInRound} of {ROUND_SIZE} in this round
          </p>
          <p
            className="mt-1 text-sm text-neutral-100"
            data-fitts-message=""
            role="status"
          >
            {statusLine(state)}
          </p>
        </div>
        <div className={LAYOUT_CLASS}>
          <div className="flex flex-col items-start gap-3">
            <Board dispatch={dispatch} startRef={startRef} state={state} />
            <button
              className={CONTROL_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'reset' })
              }}
              type="button"
            >
              Reset
            </button>
          </div>
          <Results presses={state.presses} />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
