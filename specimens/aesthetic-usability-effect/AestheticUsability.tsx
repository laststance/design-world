import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocusWherePressed } from '../shared/hand-focus.ts'

import {
  ORDER_NOTE,
  PHASE_NAMES,
  RUN_COUNT,
  canStartRun,
  focusTargetOf,
  initialRunState,
  runNumberOf,
  runReducer,
  statusLine,
} from './aesthetic-usability-model.ts'
import {
  CONTROLS_CLASS,
  RESET_CLASS,
  START_RUN_CLASS,
  STATUS_PANEL_CLASS,
} from './class-names.ts'
import { Stage } from './Stage.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * The aesthetic-usability effect: the same made-up callback form, built plain and built polished, with the same flaw
 * (a Round field whose First round and Second round mean the morning and the afternoon, and nothing says so). The reader
 * does four short runs, plain, polished, polished, plain. After each run the page asks one question, how easy it felt,
 * before it shows anything else; then it shows the run's time, the slips in words and what the reader said. After the
 * fourth run a table sets the two builds side by side and one sentence made from those numbers says what kind of gap
 * this run shows, if any. A key under it names every state.
 *
 * The stage keeps the brief of the run above Start run and Reset in every state, and puts what a state brings (the form,
 * the question, the result, the summary) under them, so that a press never moves the button just pressed.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `aesthetic-usability-effect--builds`. The state a specimen starts in makes no difference here, so it takes no props.
 * Nothing moves by itself; the polished build's hover and focus transitions run only for a reader who has not asked
 * for less motion.
 *
 * @returns The fake application with its stage, its buttons and its key.
 *
 * @example
 * ```tsx
 * <AestheticUsability />
 * ```
 */
export default function AestheticUsability(): ReactElement {
  const [state, dispatch] = useReducer(runReducer, undefined, initialRunState)
  const pageRef = useRef<HTMLDivElement>(null)
  const focusTarget = focusTargetOf(state)

  // When a phase begins, hand the focus to the control that the phase needs, so that it never falls onto the page
  useEffect(() => {
    // A phase that needs no control leaves the focus where it is
    if (focusTarget === null) {
      return
    }
    // The press that began the phase keeps the page where it stands; a key brings the control into view
    handFocusWherePressed(
      pageRef.current?.querySelector<HTMLElement>(
        `[data-focus-target="${focusTarget}"]`,
      ),
    )
  }, [focusTarget])

  return (
    <AppScreen>
      <div
        className="flex w-full max-w-4xl flex-col gap-5 px-4 py-5 md:px-6"
        ref={pageRef}
      >
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">
            Aesthetic-usability effect
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Do the same task on the same form four times, once plain and once
            polished, twice each. Tap how easy it felt first. Then see how it
            went.
          </p>
          {/* The order is part of the head, which the stage hides with it: no line stands alone above the panel */}
          <p className="text-sm text-neutral-300">{ORDER_NOTE}</p>
        </header>
        <div className={STATUS_PANEL_CLASS}>
          <p className="text-xs text-neutral-300">
            State:{' '}
            <strong className="font-semibold text-neutral-50" data-aue-phase="">
              {PHASE_NAMES[state.phase]}
            </strong>
            {' · '}
            Run {runNumberOf(state)} of {RUN_COUNT}
          </p>
          <p
            className="mt-1 text-sm text-neutral-100"
            data-aue-message=""
            role="status"
          >
            {statusLine(state)}
          </p>
        </div>
        <Stage
          controls={
            <div className={CONTROLS_CLASS}>
              <button
                aria-disabled={!canStartRun(state)}
                className={START_RUN_CLASS}
                data-aue-start=""
                data-focus-target="start-run"
                onClick={() => {
                  dispatch({ type: 'begin', at: performance.now() })
                }}
                type="button"
              >
                Start run
              </button>
              <button
                className={RESET_CLASS}
                data-focus-target="reset"
                onClick={() => {
                  dispatch({ type: 'reset' })
                }}
                type="button"
              >
                Reset
              </button>
            </div>
          }
          dispatch={dispatch}
          state={state}
        />
        <StateKey />
      </div>
    </AppScreen>
  )
}
