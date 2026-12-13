import { useId, useLayoutEffect, useReducer, useRef } from 'react'
import type { ChangeEvent, KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  FIELD_BOX_CLASS,
  FIELD_SURFACE_CLASS,
  GUESS_MARK_CLASS,
  INPUT_CLASS,
  KEYS_CLASS,
  LEAD_CLASS,
  LIST_BOX_CLASS,
  LIST_ROOM_CLASS,
  MIRROR_CLASS,
  PAGE_CLASS,
  ROW_CLASS,
  STATUS_CLASS,
  TITLE_CLASS,
  TYPED_PART_CLASS,
  WINDOW_NOTE_CLASS,
} from './class-names.ts'
import {
  MAX_LINE_LENGTH,
  VISIBLE_ROWS,
  changeEvent,
  completionReducer,
  initialCompletion,
  keyEvent,
  viewOf,
  windowStart,
  wordStartOffset,
} from './completion-model.ts'
import type { CompletionView } from './completion-model.ts'
import { StateKey } from './StateKey.tsx'

/** The line the field holds when the specimen starts open: a word begun at its end, which has sixteen candidates. */
const OPEN_LINE = 'Bring the cards, a'

/**
 * Says in words what the list holds, for the status line that a screen reader reads as it changes.
 *
 * @param view - What the field shows.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * statusOf(viewOf(initialCompletion('Bring the pl'))) // => '2 completions for pl. Down and Up change the guess.'
 * ```
 */
function statusOf(view: CompletionView): string {
  // The line has reached its character limit: say so instead of dropping keys in silence
  if (view.isAtLimit) {
    return `Line limit of ${String(MAX_LINE_LENGTH)} characters reached. Erase to type more.`
  }
  // A word with candidates names how many and what the arrows do
  if (view.candidates.length > 0) {
    return `${String(view.candidates.length)} ${view.candidates.length === 1 ? 'completion' : 'completions'} for ${view.word}. Down and Up change the guess.`
  }
  // A word with no candidate says so, so that silence is never the answer
  if (view.word !== '') {
    return `No completions for ${view.word}.`
  }
  return 'Type a letter to see completions.'
}

/**
 * Inline autocomplete, Completion list under the caret: a line of a note where the guess is written into the text and its
 * remainder is selected, so the next letter typed replaces it and typing forward costs nothing. Candidates hang under the
 * start of the word being typed, the guess highlighted. Down and Up move the highlight and the selected remainder follows;
 * Enter, Right arrow and End take the guess, and so does leaving the field; Escape drops the list and the guess; a press
 * on a row takes that word. Backspace deletes what is seen and makes no new guess. The field is the combobox with list and
 * inline completion of the ARIA authoring practices.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `inline-autocomplete--completion-list-caret`. It starts with a word begun and its list open, or with an empty line.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the field, its list and the key of states.
 *
 * @example
 * ```tsx
 * <CaretList initialState="open" />
 * ```
 */
export default function CaretList({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    completionReducer,
    initialState === 'open' ? OPEN_LINE : '',
    (line) => initialCompletion(line, MAX_LINE_LENGTH),
  )
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const view = viewOf(state)
  const start = windowStart(view.candidates.length, view.choice)
  const shown = view.candidates.slice(start, start + VISIBLE_ROWS)
  const isListOpen = shown.length > 0
  // The remainder is a real selection, so a typed letter takes its place
  useLayoutEffect(() => {
    inputRef.current?.setSelectionRange(view.selectionStart, view.selectionEnd)
  }, [view.value, view.selectionStart, view.selectionEnd])
  const onChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget
    const inputType =
      event.nativeEvent instanceof InputEvent ? event.nativeEvent.inputType : ''
    dispatch(
      changeEvent(
        inputType,
        input.value,
        input.selectionStart === input.value.length,
      ),
    )
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const keyed = keyEvent(event.key, view)
    // A key that is not the field's goes on to the page
    if (keyed !== null) {
      event.preventDefault()
      dispatch(keyed)
    }
  }
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <h1 className={TITLE_CLASS}>Shelf notes</h1>
        <p data-specimen-intro className={LEAD_CLASS}>
          Type a letter and the guess fills in, selected. Keep typing to replace
          it.
        </p>
        <p className={KEYS_CLASS}>
          Down and Up change the guess. Enter, Right arrow and End take it.
          Escape drops it.
        </p>
        <p className={STATUS_CLASS} role="status">
          {statusOf(view)}
        </p>
        <div className={LIST_ROOM_CLASS}>
          <div className={FIELD_BOX_CLASS}>
            <div className={FIELD_SURFACE_CLASS}>
              <div aria-hidden="true" className={MIRROR_CLASS}>
                {state.typed}
                <mark className={GUESS_MARK_CLASS}>
                  {view.value.slice(state.typed.length)}
                </mark>
              </div>
              <input
                aria-activedescendant={
                  isListOpen && view.choice !== null
                    ? `${listId}-${String(view.choice)}`
                    : undefined
                }
                aria-autocomplete="both"
                aria-controls={isListOpen ? listId : undefined}
                aria-expanded={isListOpen}
                aria-label="Note line"
                autoComplete="off"
                className={INPUT_CLASS}
                data-specimen-start=""
                maxLength={MAX_LINE_LENGTH}
                onBlur={() => {
                  // Leaving the field makes the guess the value, as the authoring practices ask
                  dispatch({ type: 'accept' })
                }}
                onChange={onChange}
                onKeyDown={onKeyDown}
                ref={inputRef}
                role="combobox"
                spellCheck={false}
                type="text"
                value={view.value}
              />
            </div>
            {isListOpen ? (
              <div
                className={LIST_BOX_CLASS}
                data-open=""
                data-specimen-overlay=""
                style={{
                  left: `min(${String(wordStartOffset(state.typed.length, view.word.length))}px, calc(100% - 13rem))`,
                }}
              >
                <ul aria-label="Completions" id={listId} role="listbox">
                  {shown.map((candidate, place) => {
                    const index = start + place
                    return (
                      <li
                        aria-posinset={index + 1}
                        aria-selected={index === view.choice}
                        aria-setsize={view.candidates.length}
                        className={ROW_CLASS}
                        id={`${listId}-${String(index)}`}
                        key={candidate}
                        onClick={() => {
                          dispatch({ type: 'pick', index })
                          inputRef.current?.focus()
                        }}
                        onMouseDown={(event) => {
                          // A press on a row must not take the focus out of the field
                          event.preventDefault()
                        }}
                        role="option"
                      >
                        <span>
                          <span className={TYPED_PART_CLASS}>
                            {candidate.slice(0, view.word.length)}
                          </span>
                          {candidate.slice(view.word.length)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                <p aria-hidden="true" className={WINDOW_NOTE_CLASS}>
                  Rows {start + 1} to {start + shown.length} of{' '}
                  {view.candidates.length}
                </p>
              </div>
            ) : null}
          </div>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
