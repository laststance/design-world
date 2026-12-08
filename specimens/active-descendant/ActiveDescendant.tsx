import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  comboReducer,
  initialComboState,
  phaseOf,
  reportOf,
} from './active-descendant-model.ts'
import type { FocusMode } from './active-descendant-model.ts'
import { LAYOUT_CLASS } from './class-names.ts'
import { ReportPanel, StatusPanel } from './ReportPanel.tsx'
import { StateKey } from './StateKey.tsx'
import { TrailSearch } from './TrailSearch.tsx'

/** The two ways the list can keep its focus, as the radio row offers them. */
const MODE_CHOICES: readonly {
  readonly value: FocusMode
  readonly label: string
}[] = [
  { value: 'virtual', label: 'Virtual focus' },
  { value: 'real', label: 'Move real focus' },
]

/** The words that name each way in the status panel. */
const MODE_NAMES: Readonly<Record<FocusMode, string>> = {
  virtual: 'Virtual focus: the field keeps the focus',
  real: 'Real focus: the option takes the focus',
}

/**
 * Active descendant: a searchable list of made-up trails whose field keeps the DOM focus while `aria-activedescendant`
 * points at the highlighted option. Type to narrow the list, press Down Arrow or Up Arrow to highlight, Enter to choose
 * and Escape to close; a click or a tap chooses too. A report beside the list shows the id the attribute holds, the
 * element that holds the focus and the words a screen reader would say, written out, and a switch moves the real focus
 * onto each option instead, to compare. A key under the report names the six states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `active-descendant--listbox`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the list, the report and the key.
 *
 * @example
 * ```tsx
 * <ActiveDescendant />
 * ```
 */
export default function ActiveDescendant(): ReactElement {
  const [state, dispatch] = useReducer(
    comboReducer,
    undefined,
    initialComboState,
  )
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const report = reportOf(state)

  // The highlight is drawn by the page, so the page also keeps it in view and, with real focus, gives it the focus
  useEffect(() => {
    const root = rootRef.current
    const option =
      state.activeId === null || !state.isOpen
        ? null
        : root?.querySelector<HTMLElement>(`[id="${state.activeId}"]`)
    // No highlighted option: with real focus the field takes the focus back from an option that had it
    if (option === null || option === undefined) {
      // With real focus the field takes the focus back from the option that held it
      if (
        state.mode === 'real' &&
        root?.contains(document.activeElement) === true &&
        document.activeElement !== inputRef.current
      ) {
        inputRef.current?.focus()
      }
      return
    }
    option.scrollIntoView({ block: 'nearest' })
    // With real focus the option takes the DOM focus; with virtual focus the field keeps it
    if (state.mode === 'real') {
      option.focus()
    }
  }, [state.activeId, state.isOpen, state.mode])

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">
            Active descendant
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            The field keeps the focus and an attribute names the option the
            arrow keys have highlighted. Type, press Down Arrow, then Enter.
          </p>
        </header>
        <RadioRow
          choices={MODE_CHOICES}
          label="Where the focus lives"
          onChange={(mode) => {
            dispatch({ type: 'mode', mode })
          }}
          value={state.mode}
        />
        <StatusPanel
          message={state.message}
          modeName={MODE_NAMES[state.mode]}
          phase={phaseOf(state)}
        />
        <div className={LAYOUT_CLASS}>
          <TrailSearch
            dispatch={dispatch}
            inputRef={inputRef}
            report={report}
            rootRef={rootRef}
            state={state}
          />
          <ReportPanel report={report} />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
