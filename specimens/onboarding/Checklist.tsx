import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  FIELD_IDS,
  PHASE_NAMES,
  checklistReducer,
  initialChecklistState,
  phaseOf,
} from './checklist-model.ts'
import type { ItemId } from './checklist-model.ts'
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

  // Show me puts focus on the control that does the item, wherever it stands on the page
  const showMe = (id: ItemId): void => {
    rootRef.current?.querySelector<HTMLElement>(`#${FIELD_IDS[id]}`)?.focus()
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6" ref={rootRef}>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold text-neutral-50">Quillmark</h1>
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
          <ChecklistPanel dispatch={dispatch} onShowMe={showMe} state={state} />
          <Workspace dispatch={dispatch} state={state} />
        </div>
        <ChecklistKey />
      </div>
    </AppScreen>
  )
}
