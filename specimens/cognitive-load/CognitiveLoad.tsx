import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  QUIET_BUTTON_CLASS,
  STATUS_PANEL_CLASS,
  TOOLBAR_CLASS,
} from './class-names.ts'
import {
  PHASE_NAMES,
  cognitiveLoadReducer,
  comparedResultsOf,
  initialCognitiveLoadState,
  statusLine,
} from './cognitive-load-model.ts'
import { VERSIONS, VERSION_NAMES } from './parcel-desk.ts'
import { Comparison, ResultCard } from './Results.tsx'
import { StateKey } from './StateKey.tsx'
import { WorkingView } from './WorkingView.tsx'

/**
 * Cognitive load: the same made-up delivery order done twice, on a crowded form and on a staged flow. The reader reads a
 * task, does it, and presses Place order. The page counts what each screen holds (fields, choices, words, and how many of
 * the task's requirements need an answer there) and measures the reader's own run: the time, the times they looked at the
 * task again, and the requirements they missed. When both versions have a result, a table and a few sentences set them
 * side by side. It makes up no score and never says which version is better. A key under the results names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of its variant. The state a specimen
 * starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its task, its form, its results and its key.
 *
 * @example
 * ```tsx
 * <CognitiveLoad />
 * ```
 */
export default function CognitiveLoad(): ReactElement {
  const [state, dispatch] = useReducer(
    cognitiveLoadReducer,
    undefined,
    initialCognitiveLoadState,
  )
  // The table appears only when the reader has just finished the second version
  const compared =
    state.phase === 'compared' ? comparedResultsOf(state.results) : null

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Cognitive load
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Do one made-up delivery order twice: once on a crowded form, once on
            a staged flow. The page counts what is on each screen and measures
            your own run. It makes up no score.
          </p>
        </header>
        <div className={STATUS_PANEL_CLASS}>
          <p className="text-xs text-neutral-300">
            State:{' '}
            <strong
              className="font-semibold text-neutral-50"
              data-load-phase=""
            >
              {PHASE_NAMES[state.phase]}
            </strong>
          </p>
          <p
            className="mt-1 text-sm text-neutral-100"
            data-load-message=""
            role="status"
          >
            {statusLine(state)}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <div className={TOOLBAR_CLASS}>
            <button
              className={QUIET_BUTTON_CLASS}
              data-load-reset=""
              onClick={() => {
                dispatch({ type: 'reset' })
              }}
              type="button"
            >
              Reset
            </button>
            {/* While a run goes on, the versions cannot be started again */}
            {state.phase === 'working'
              ? null
              : VERSIONS.map((version) => (
                  <button
                    className={QUIET_BUTTON_CLASS}
                    data-load-try={version}
                    key={version}
                    onClick={() => {
                      dispatch({
                        type: 'begin',
                        version,
                        at: performance.now(),
                      })
                    }}
                    type="button"
                  >
                    Try the {VERSION_NAMES[version].toLowerCase()}
                  </button>
                ))}
          </div>
          {state.phase === 'working' ? null : (
            <p className="text-sm text-neutral-300">
              The second run benefits from practice: try the versions again in
              the other order, and each keeps its latest result.
            </p>
          )}
        </div>
        {state.phase === 'working' ? (
          <WorkingView dispatch={dispatch} run={state.run} />
        ) : null}
        {state.phase === 'submitted' || state.phase === 'compared' ? (
          <ResultCard result={state.last} />
        ) : null}
        {compared === null ? null : <Comparison results={compared} />}
        <StateKey />
      </div>
    </AppScreen>
  )
}
