import type { Dispatch, KeyboardEvent, ReactElement, RefObject } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  FIELD_NAME,
  actionForKey,
  visibleTrails,
} from './active-descendant-model.ts'
import type {
  ComboAction,
  ComboState,
  ListReport,
} from './active-descendant-model.ts'
import {
  CLOSED_BADGE_CLASS,
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  LIST_BOX_CLASS,
  LIST_CLASS,
  LIST_NOTE_CLASS,
  OPTION_CLASS,
} from './class-names.ts'

/** The id of the text field, which its label points at. */
const FIELD_ID = 'trail-field'

/** The id of the list, which the field's `aria-controls` names. */
const LIST_ID = 'trail-list'

/** What {@link TrailSearch} draws and reports to. */
interface TrailSearchProps {
  /** The list's state. */
  readonly state: ComboState
  /** What the DOM holds about the list: the values of the field's attributes. */
  readonly report: ListReport
  /** Where the field's element is kept, so that the page can give the focus back to it. */
  readonly inputRef: RefObject<HTMLInputElement | null>
  /** Where the element round the field and the list is kept, so that the page finds an option by its id. */
  readonly rootRef: RefObject<HTMLDivElement | null>
  /** Sends what happened to the reducer. */
  readonly dispatch: Dispatch<ComboAction>
}

/**
 * The searchable list: a labelled text field with the combobox role, and under it the list of options. With virtual
 * focus the field keeps the DOM focus and `aria-activedescendant` names the highlighted option; with real focus the
 * highlighted option takes the DOM focus. The page draws the highlight itself either way. The list stands in a box of a
 * fixed height, so that a list that opens or closes moves nothing under it.
 *
 * The specimen draws it beside the report of what the field holds.
 *
 * @param props - The state, the report, the two refs and the dispatcher.
 * @returns The field and its list.
 *
 * @example
 * ```tsx
 * <TrailSearch dispatch={dispatch} inputRef={inputRef} report={reportOf(state)} rootRef={rootRef} state={state} />
 * ```
 */
export function TrailSearch({
  state,
  report,
  inputRef,
  rootRef,
  dispatch,
}: TrailSearchProps): ReactElement {
  const shown = visibleTrails(state)
  const isNoResults = state.isOpen && shown.length === 0

  /** Turns a key into the list's action and keeps the browser's own action from running when the list took the key. */
  function handleKey(event: KeyboardEvent<HTMLElement>): void {
    const isPlainKey = !(event.ctrlKey || event.metaKey || event.altKey)
    const action = actionForKey(event.key, state, isPlainKey)
    // A key the list does not take stays the browser's: a letter in the field, a Tab
    if (action === null) {
      return
    }
    // A letter on an option is only reported: the browser has nothing to do with it either
    event.preventDefault()
    dispatch(action)
  }

  return (
    <div
      onBlur={(event) => {
        // The focus left the field and every option: the list closes, as a list does when Tab moves on
        if (!rootRef.current?.contains(event.relatedTarget)) {
          dispatch({ type: 'close' })
        }
      }}
      ref={rootRef}
    >
      <label className={FIELD_LABEL_CLASS} htmlFor={FIELD_ID}>
        {FIELD_NAME}
      </label>
      <input
        aria-activedescendant={report.activeDescendant ?? undefined}
        aria-autocomplete="list"
        aria-controls={LIST_ID}
        aria-expanded={report.isExpanded}
        autoComplete="off"
        className={FIELD_INPUT_CLASS}
        id={FIELD_ID}
        onChange={(event) => {
          dispatch({ type: 'type', query: event.target.value })
        }}
        onClick={() => {
          dispatch({ type: 'open' })
        }}
        onKeyDown={handleKey}
        placeholder="Type a name, such as ridge"
        ref={inputRef}
        role="combobox"
        type="text"
        value={state.query}
      />
      <div className={LIST_BOX_CLASS}>
        <ul
          aria-label="Trails"
          className={LIST_CLASS}
          hidden={!report.isExpanded}
          id={LIST_ID}
          role="listbox"
        >
          {shown.map((trail) => {
            const isActive = trail.id === state.activeId
            const isChosen = trail.id === state.chosenId
            return (
              <li
                aria-disabled={trail.isClosed || undefined}
                aria-selected={isActive}
                className={OPTION_CLASS}
                data-active={isActive || undefined}
                data-closed={trail.isClosed || undefined}
                id={trail.id}
                key={trail.id}
                onClick={() => {
                  dispatch({ type: 'choose', id: trail.id })
                  inputRef.current?.focus()
                }}
                onKeyDown={handleKey}
                onMouseDown={(event) => {
                  // With virtual focus a press on an option must not take the focus from the field
                  if (state.mode === 'virtual') {
                    event.preventDefault()
                  }
                }}
                role="option"
                tabIndex={-1}
              >
                <span>{trail.name}</span>
                {trail.isClosed ? (
                  <span className={CLOSED_BADGE_CLASS}>Closed</span>
                ) : null}
                {isChosen ? (
                  <CheckIcon className="ml-auto size-4 text-sky-300" />
                ) : null}
              </li>
            )
          })}
        </ul>
        <p className={isNoResults ? LIST_NOTE_CLASS : undefined} role="status">
          {isNoResults ? `No trail matches "${state.query}".` : null}
        </p>
        {state.isOpen ? null : (
          <p className={LIST_NOTE_CLASS}>
            The list is closed. Click the field or press Down Arrow.
          </p>
        )}
      </div>
    </div>
  )
}
