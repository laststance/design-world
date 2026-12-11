import { Field } from '@base-ui/react/field'
import { Switch } from '@base-ui/react/switch'
import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ERROR_ICON_CLASS } from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  APP_NAME_CLASS,
  BOX_CLASS,
  CARDS_CLASS,
  CARD_CLASS,
  CARD_TEXT_CLASS,
  CARD_TITLE_CLASS,
  ICON_CLASS,
  NAME_ERROR_CLASS,
  PAGE_CLASS,
  SUMMARY_CLASS,
  SWITCH_CLASS,
  SWITCH_ROW_CLASS,
  THUMB_CLASS,
} from './save-class-names.ts'
import {
  BAR_LINE,
  SAVED_SHOWN_MS,
  SAVE_DELAY_MS,
  barView,
  initialSaveState,
  isSavable,
  saveReducer,
} from './save-model.ts'
import { SaveBarPill } from './SaveBarPill.tsx'
import { SaveKey } from './SaveKey.tsx'

/**
 * Unsaved changes guard, Floating save bar: a made-up developer console's settings page with a name, a support
 * address and a test mode switch. The first change of any of them raises a dark bar at the bottom with Reset and
 * Save; typing the saved value back makes it go away, because the page keeps the truth about what differs. Reset
 * puts the saved values back. Save dims both buttons while it works, then the same bar says in the same place that
 * the changes were saved, the heading takes the new name at that moment, and the bar leaves a few seconds later. A
 * live line says each look of the bar in words. Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `unsaved-changes-guard--floating-save-bar`. It arrives closed, with nothing changed and no bar standing; started open
 * (`?state=open`), the name has been typed over and the bar is up.
 *
 * @param props - The state the specimen starts in.
 * @returns The settings page with the floating bar and the key of states.
 *
 * @example
 * ```tsx
 * <SaveBar initialState="open" />
 * ```
 */
export default function SaveBar({ initialState }: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    saveReducer,
    initialState,
    initialSaveState,
  )
  const nameBox = useRef<HTMLInputElement>(null)
  const view = barView(state)
  const isBlank = !isSavable(state.draft)
  // The save ends by itself, once, and the words that say it worked leave by themselves a few seconds later
  usePendingTask(
    state.phase === 'saving',
    () => {
      dispatch({ type: 'finish' })
    },
    SAVE_DELAY_MS,
  )
  usePendingTask(
    state.phase === 'saved',
    () => {
      dispatch({ type: 'dismiss' })
    },
    SAVED_SHOWN_MS,
  )
  // When the save has ended the buttons that had the focus are gone, so the focus goes back to the name, with no scroll
  useEffect(() => {
    // Only the end of a save moves the focus
    if (state.phase === 'saved') {
      nameBox.current?.focus({ preventScroll: true })
    }
  }, [state.phase])
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <div className={SUMMARY_CLASS}>
          <svg aria-hidden="true" className={ICON_CLASS} viewBox="0 0 56 56">
            <circle
              cx="28"
              cy="28"
              r="26"
              fill="none"
              stroke="#a3a3a3"
              strokeWidth="3"
            />
            <path
              d="M18 38l10-20 10 20M22 31h12"
              fill="none"
              stroke="#a3a3a3"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="3"
            />
          </svg>
          <h1 className={APP_NAME_CLASS}>{state.saved.name}</h1>
          <p className={CARD_TEXT_CLASS}>Created on 12 March 2026</p>
        </div>
        <div className={CARDS_CLASS}>
          <Field.Root
            className={CARD_CLASS}
            disabled={state.phase === 'saving'}
            invalid={isBlank}
            name="name"
          >
            <Field.Label className={CARD_TITLE_CLASS}>
              Application name
            </Field.Label>
            <Field.Description className={CARD_TEXT_CLASS}>
              Shown in the console and in the messages it sends.
            </Field.Description>
            <Field.Control
              className={BOX_CLASS}
              data-specimen-start=""
              onValueChange={(name) => {
                dispatch({ type: 'edit', change: { name } })
              }}
              ref={nameBox}
              value={state.draft.name}
            />
            <Field.Error className={NAME_ERROR_CLASS} match={isBlank}>
              <ErrorIcon className={ERROR_ICON_CLASS} />
              <span>Error: Enter a name for the application.</span>
            </Field.Error>
          </Field.Root>
          <Field.Root
            className={CARD_CLASS}
            disabled={state.phase === 'saving'}
            name="support"
          >
            <Field.Label className={CARD_TITLE_CLASS}>
              Support email
            </Field.Label>
            <Field.Description className={CARD_TEXT_CLASS}>
              Shown to the people who use the application, when they need help.
            </Field.Description>
            <Field.Control
              className={BOX_CLASS}
              onValueChange={(support) => {
                dispatch({ type: 'edit', change: { support } })
              }}
              placeholder="Enter a support email"
              type="email"
              value={state.draft.support}
            />
          </Field.Root>
          <Field.Root
            className={CARD_CLASS}
            disabled={state.phase === 'saving'}
            name="testMode"
          >
            <Field.Label className={SWITCH_ROW_CLASS}>
              Test mode
              <Switch.Root
                checked={state.draft.isTestMode}
                className={SWITCH_CLASS}
                onCheckedChange={(isTestMode) => {
                  dispatch({ type: 'edit', change: { isTestMode } })
                }}
              >
                <Switch.Thumb className={THUMB_CLASS} />
              </Switch.Root>
            </Field.Label>
            <Field.Description className={CARD_TEXT_CLASS}>
              Sign in and sign up with test credentials, with no real messages
              sent.
            </Field.Description>
          </Field.Root>
        </div>
        <div className="md:col-span-2">
          <SaveKey />
        </div>
      </div>
      <p aria-live="polite" className="sr-only" role="status">
        {BAR_LINE[view]}
      </p>
      <SaveBarPill
        onReset={() => {
          dispatch({ type: 'reset' })
          // The button that had the focus is about to leave, so the focus goes back to the name, with no scroll: the
          // page at its end scrolled up to the name, 610px under the mouse and 1299px under a finger (#657)
          nameBox.current?.focus({ preventScroll: true })
        }}
        onSave={() => {
          dispatch({ type: 'save' })
        }}
        view={view}
      />
    </AppScreen>
  )
}
