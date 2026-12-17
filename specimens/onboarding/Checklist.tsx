import { useEffect, useReducer, useRef } from 'react'
import type { Dispatch, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { holdHeight, releaseHeight } from '../shared/hold-height.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  FIELD_IDS,
  PHASE_NAMES,
  checklistReducer,
  initialChecklistState,
  phaseOf,
} from './checklist-model.ts'
import type { ChecklistAction, ItemId } from './checklist-model.ts'
import { ChecklistKey } from './ChecklistKey.tsx'
import { ChecklistPanel } from './ChecklistPanel.tsx'
import { QUIET_CLASS } from './class-names.ts'
import { StatusPanel } from './StatusPanel.tsx'
import { useFocusRequest } from './use-focus-request.ts'
import { Workspace } from './Workspace.tsx'

/**
 * Onboarding, Checklist: a setup checklist in a made-up notes application, beside the cards it asks the reader to use.
 * Each item ticks itself when the reader does the real thing (names the notebook, writes a note, sends an invite, switches
 * the reminder on), and a Show me button on an item moves focus to the control that does it. Dismiss checklist works at
 * any time and leaves one line with a Show checklist button, and the count keeps growing while it is set aside. When all
 * four are done the heading says the reader is all set. A live region says what each action did, and a key under the cards
 * names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `onboarding--checklist`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its checklist, its cards and its key.
 *
 * @example
 * ```tsx
 * <Checklist />
 * ```
 */
export default function Checklist(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(
    checklistReducer,
    undefined,
    initialChecklistState,
  )
  const rootRef = useRef<HTMLDivElement>(null)
  useFocusRequest(rootRef, state.focusRequest)
  const isSetAside = phaseOf(state) === 'dismissed'

  // The room that Dismiss held goes once the checklist is back, which draws its own height
  useEffect(() => {
    // While the checklist is set aside, the room stays
    if (isSetAside) {
      return
    }
    releaseHeight(rootRef.current)
  }, [isSetAside])

  /**
   * Hands an action to the reducer, and keeps the page's height when the action sets the checklist aside: the panel
   * becomes one line, and a page at its end would otherwise slide under the pointer that pressed Dismiss.
   *
   * @param action - The action of a press in the checklist or the cards.
   */
  const dispatchHoldingRoom: Dispatch<ChecklistAction> = (action) => {
    // Only Dismiss makes the page shorter
    if (action.type === 'dismiss') {
      holdHeight(rootRef.current)
    }
    dispatch(action)
  }

  // Show me puts focus on the control that does the item, wherever it stands on the page
  const showMe = (id: ItemId): void => {
    rootRef.current?.querySelector<HTMLElement>(`#${FIELD_IDS[id]}`)?.focus()
  }

  return (
    <AppScreen>
      {/* Nothing of the page anchors its scroll: set aside, the checklist folded to one line and the scroller followed the cards 4px (#657) */}
      <div
        className="flex flex-col gap-5 px-4 py-5 [overflow-anchor:none] md:px-6"
        ref={rootRef}
      >
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold text-neutral-50">
              Madderwren
            </h1>
            <p data-specimen-intro className="text-sm text-neutral-300">
              A pretend notes app, with a first-run checklist. Nothing is saved
              or sent.
            </p>
          </div>
          <button
            className={QUIET_CLASS}
            onClick={() => {
              dispatch({ type: 'reset' })
            }}
            type="button"
          >
            Start the demo again
          </button>
        </header>
        <StatusPanel
          isMotionReduced={isMotionReduced}
          message={state.message}
          phaseName={PHASE_NAMES[phaseOf(state)]}
        />
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <ChecklistPanel
            dispatch={dispatchHoldingRoom}
            onShowMe={showMe}
            state={state}
          />
          <Workspace dispatch={dispatch} state={state} />
        </div>
        <ChecklistKey />
      </div>
    </AppScreen>
  )
}
