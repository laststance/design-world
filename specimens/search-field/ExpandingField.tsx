import { useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import { UiIcon } from '../shared/ui-icons.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BAR_CLASS,
  BAR_CLOSE_CLASS,
  BAR_ICON_CLASS,
  BAR_INPUT_CLASS,
  BODY_CLASS,
  BODY_LINE_CLASS,
  HEADER_CLASS,
  NO_RESULT_CLASS,
  PAGE_CLASS,
  PILL_CLASS,
  PILL_WORD_CLASS,
  RESULTS_CLASS,
  RESULT_CLASS,
  RESULT_SECTION_CLASS,
  SEARCH_BOX_CLASS,
  SEARCH_BOX_SUBJECT,
  STATUS_CLASS,
  TAB_CLASS,
  TAB_ROW_CLASS,
} from './expanding-class-names.ts'
import {
  SECTIONS,
  expandingReducer,
  fieldKeyEvent,
  initialExpanding,
} from './expanding-model.ts'
import { ExpandingStateKey } from './ExpandingStateKey.tsx'
import { matchPages, resultsSentence } from './search-model.ts'

/**
 * Search field, Field that grows across the header: the field rests as a small pill at the header's right end and, on a
 * press, grows leftwards over the tabs to the header's whole width, turning white and raised, with the matches hanging
 * under it; ArrowDown and ArrowUp move a current row through them while the focus stays in the field, and Enter opens
 * it. The grow is a change of width over 200 ms where motion is welcome, and at once otherwise. Escape, the Close
 * button, a chosen result, or the focus leaving an empty bar shrinks it back and puts the focus on the pill. The tabs are
 * inert while the bar covers them.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `search-field--expanding-header-field`. It starts grown with a query begun, or as the resting pill.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the header, the page under it and the key of states.
 *
 * @example
 * ```tsx
 * <ExpandingField initialState="open" />
 * ```
 */
export default function ExpandingField({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    expandingReducer,
    initialState === 'open',
    initialExpanding,
  )
  // Which control takes the focus when it appears: the bar's field after a press, the pill after a close
  const focusWhenShown = useRef<'field' | 'pill' | null>(null)
  const results = matchPages(state.query)
  const onKeyDown = (event: KeyboardEvent): void => {
    // Escape shrinks the bar, and the focus goes back to the pill that opened it
    if (event.key === 'Escape') {
      event.preventDefault()
      focusWhenShown.current = 'pill'
      dispatch({ type: 'close' })
    }
  }
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className={HEADER_CLASS}>
          <nav aria-label="Sections" inert={state.isOpen}>
            <ul className={TAB_ROW_CLASS}>
              {SECTIONS.map((section) => (
                <li key={section}>
                  <button
                    aria-current={
                      state.section === section ? 'page' : undefined
                    }
                    // The icon is a mark, not text: 2px less of room on its side than on the words' (`px-3` is 12px)
                    className={
                      section === 'Guides' ? `${TAB_CLASS} pr-2.5` : TAB_CLASS
                    }
                    onClick={() => {
                      dispatch({ type: 'section', section })
                    }}
                    type="button"
                  >
                    {section}
                    {section === 'Guides' ? (
                      <ChevronDownIcon className="size-3" />
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div
            className={SEARCH_BOX_CLASS}
            {...SEARCH_BOX_SUBJECT}
            data-open={state.isOpen ? '' : undefined}
            data-specimen-overlay={state.isOpen ? '' : undefined}
            onBlur={(event) => {
              // The focus left the whole box: an empty bar shrinks back
              if (!event.currentTarget.contains(event.relatedTarget)) {
                dispatch({ type: 'leave' })
              }
            }}
            onKeyDown={onKeyDown}
          >
            {state.isOpen ? (
              <>
                <form
                  className={BAR_CLASS}
                  onSubmit={(event) => {
                    event.preventDefault()
                  }}
                  role="search"
                >
                  <UiIcon className={BAR_ICON_CLASS} name="search" />
                  <input
                    aria-label="Search the guides"
                    autoComplete="off"
                    className={BAR_INPUT_CLASS}
                    data-specimen-start=""
                    onChange={(event) => {
                      dispatch({ type: 'type', query: event.target.value })
                    }}
                    onKeyDown={(event) => {
                      const next = fieldKeyEvent(
                        event.key,
                        results,
                        state.current,
                      )
                      // A key the field does not take stays the field's own
                      if (next === null) {
                        return
                      }
                      event.preventDefault()
                      // A chosen result shrinks the bar, and the focus goes back to the pill
                      if (next.type === 'choose') {
                        focusWhenShown.current = 'pill'
                      }
                      dispatch(next)
                    }}
                    placeholder="Search"
                    ref={(node) => {
                      // A press on the pill asked for the field's focus: it takes it as it appears
                      if (node !== null && focusWhenShown.current === 'field') {
                        focusWhenShown.current = null
                        node.focus()
                      }
                    }}
                    type="search"
                    value={state.query}
                  />
                  <button
                    aria-label="Close search"
                    className={BAR_CLOSE_CLASS}
                    onClick={() => {
                      focusWhenShown.current = 'pill'
                      dispatch({ type: 'close' })
                    }}
                    type="button"
                  >
                    <UiIcon className="size-5" name="close" />
                  </button>
                </form>
                {state.query.trim() === '' ? null : (
                  <div className={RESULTS_CLASS}>
                    {results.length === 0 ? (
                      <p className={NO_RESULT_CLASS}>
                        {resultsSentence(state.query)}
                      </p>
                    ) : (
                      <ul aria-label="Results">
                        {results.map((page, place) => (
                          <li key={page.id}>
                            <button
                              className={RESULT_CLASS}
                              data-current={
                                place === state.current ? '' : undefined
                              }
                              onClick={() => {
                                focusWhenShown.current = 'pill'
                                dispatch({ type: 'choose', title: page.title })
                              }}
                              type="button"
                            >
                              {page.title}
                              <span className={RESULT_SECTION_CLASS}>
                                {page.section}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </>
            ) : (
              <button
                aria-expanded="false"
                className={PILL_CLASS}
                data-specimen-start=""
                onClick={() => {
                  focusWhenShown.current = 'field'
                  dispatch({ type: 'open' })
                }}
                ref={(node) => {
                  // A close asked for the pill's focus: it takes it as it appears
                  if (node !== null && focusWhenShown.current === 'pill') {
                    focusWhenShown.current = null
                    node.focus()
                  }
                }}
                type="button"
              >
                <UiIcon className="size-5 shrink-0" name="search" />
                <span className={PILL_WORD_CLASS}>Search</span>
              </button>
            )}
          </div>
        </header>
        <div className={BODY_CLASS}>
          <h1 className="text-base font-semibold text-neutral-50">
            {state.section}
          </h1>
          <p className={STATUS_CLASS} role="status">
            {state.query.trim() === ''
              ? state.openedTitle === null
                ? ''
                : `Opened ${state.openedTitle}. A specimen has no pages.`
              : resultsSentence(state.query)}
          </p>
          <span className={`${BODY_LINE_CLASS} w-3/4`} />
          <span className={`${BODY_LINE_CLASS} w-full`} />
          <span className={`${BODY_LINE_CLASS} w-2/3`} />
        </div>
        <ExpandingStateKey />
      </div>
    </AppScreen>
  )
}
