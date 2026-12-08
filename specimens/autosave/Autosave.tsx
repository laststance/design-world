import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PickerPage } from '../shared/PickerPage.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  AUTOSAVE_DELAY_MS,
  initialNoteState,
  noteReducer,
  PHASE_NAMES,
  SAVE_DURATION_MS,
  statusLine,
} from './autosave-model.ts'
import {
  BAR_CLASS,
  BUTTON_CLASS,
  FACT_NAME_CLASS,
  FACT_VALUE_CLASS,
  FACTS_CLASS,
  NOTE_CLASS,
  NOTE_LABEL_CLASS,
  RETRY_SLOT_CLASS,
  SAVING_STYLES,
  STATUS_CLASS,
  WORDS_CLASS,
} from './class-names.ts'
import { StateKey } from './StateKey.tsx'
import { StatusDot } from './StatusDot.tsx'

/** The two settings of the connection, as the radio row offers them. */
const CONNECTION_CHOICES = [
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
] as const

/**
 * Autosave: a made-up trip note that saves itself. Typing makes the note unsaved; a short pause after the last key sends
 * the words; the status line under the box says in words whether the note is unsaved, saving, saved at a version, or not
 * saved, with a different shape of dot for each. A switch takes the connection down, so that the next save fails: the
 * line says so, the words stay in the box and a Retry button sends them again, and the note tries by itself when the
 * connection is back. A key under the facts names the four states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `autosave--trip-note`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the note, its status line, its facts and the key.
 *
 * @example
 * ```tsx
 * <Autosave />
 * ```
 */
export default function Autosave(): ReactElement {
  const [state, dispatch] = useReducer(noteReducer, undefined, initialNoteState)
  const noteRef = useRef<HTMLTextAreaElement>(null)

  // Every key starts the short wait again, so the note saves once typing stops
  useEffect(() => {
    // Only a note with unsaved words waits to save
    if (state.phase !== 'unsaved') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'saveStarted' })
    }, AUTOSAVE_DELAY_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.phase, state.text])

  // A save in flight comes back after a made-up delay, whatever is typed meanwhile
  useEffect(() => {
    // Only a save in flight waits for its answer
    if (state.phase !== 'saving') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'saveFinished' })
    }, SAVE_DURATION_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.phase])

  return (
    <AppScreen>
      <PickerPage
        hideHeadWhenFramed
        lead="Edit the note. It saves itself a moment after you stop typing, and the line under the box says what it believes."
        title="Autosave"
      >
        <div data-save-phase={state.phase}>
          <style>{SAVING_STYLES}</style>
          <label className={NOTE_LABEL_CLASS} htmlFor="autosave-note">
            Trip note
          </label>
          <textarea
            className={NOTE_CLASS}
            data-specimen-start=""
            id="autosave-note"
            ref={noteRef}
            onChange={(event) => {
              dispatch({ type: 'edit', text: event.target.value })
            }}
            value={state.text}
          />
          <div className={BAR_CLASS}>
            <p className={STATUS_CLASS} role="status">
              <StatusDot phase={state.phase} />
              {/* A new sentence is a new element, which arrives over the same time as the dot's shape */}
              <span className={WORDS_CLASS} key={state.phase}>
                {statusLine(state)}
              </span>
            </p>
            {state.phase === 'failed' ? (
              <span className={RETRY_SLOT_CLASS}>
                <button
                  className={BUTTON_CLASS}
                  onClick={() => {
                    dispatch({ type: 'retry' })
                    // The button leaves with the failure, so the focus goes to the words it is sending
                    noteRef.current?.focus({ preventScroll: true })
                  }}
                  type="button"
                >
                  Retry
                </button>
              </span>
            ) : null}
          </div>
          <div className="mt-3">
            <RadioRow
              choices={CONNECTION_CHOICES}
              label="Connection"
              onChange={(value) => {
                dispatch({ type: 'connection', isOnline: value === 'online' })
              }}
              value={state.isOnline ? 'online' : 'offline'}
            />
          </div>
          <dl className={FACTS_CLASS}>
            <dt className={FACT_NAME_CLASS}>State</dt>
            <dd className={FACT_VALUE_CLASS}>{PHASE_NAMES[state.phase]}</dd>
            <dt className={FACT_NAME_CLASS}>Version kept</dt>
            <dd className={FACT_VALUE_CLASS}>{state.version}</dd>
            <dt className={FACT_NAME_CLASS}>Last saved words</dt>
            <dd className={FACT_VALUE_CLASS}>{state.savedText}</dd>
          </dl>
        </div>
        <StateKey />
      </PickerPage>
    </AppScreen>
  )
}
