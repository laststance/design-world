import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { DIALOG_CARD_CLASS } from '../shared/dialog-class-names.ts'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { StatusLine } from '../shared/OpenerList.tsx'
import {
  DANGER_SIZED_BUTTON_CLASS,
  QUIET_SIZED_BUTTON_CLASS,
} from '../shared/sized-button-class-names.ts'
import { useWorkingDialog } from '../shared/use-working-dialog.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { TICK_BOX_CLASS, TICK_ROW_CLASS } from './class-names.ts'
import {
  DANGER_ROW_CLASS,
  DANGER_ZONE_CLASS,
  DELETED_NOTICE_CLASS,
} from './name-phrase-class-names.ts'
import {
  PROJECT_NAME,
  initialNamePhraseState,
  namePhraseReducer,
} from './name-phrase-model.ts'
import { NamePhraseForm } from './NamePhraseForm.tsx'
import { NamePhraseKey } from './NamePhraseKey.tsx'

/** The id of the trigger, which the dialog names as the one that opened it, so that focus returns to it. */
const TRIGGER_ID = 'delete-project-trigger'

/**
 * Confirmation dialog, Name and phrase: the settings of a made-up project, with a danger zone whose Delete project
 * button raises a modal alert dialog. The dialog says what goes with the project, says in a tinted bar that it cannot
 * be undone, and keeps Delete off until two labelled fields hold exactly the project's name and a fixed phrase. A press
 * on Delete keeps what was typed, turns the fields read-only, says Deleting with a spinner and a live line, and cannot
 * be pressed twice; then the dialog closes and focus lands on a notice, or, when the switch under the button made the
 * server fail, the dialog stays open with everything typed and a message that says nothing was removed. Cancel and
 * Escape leave the project as it was and return focus to the trigger. Nothing is deleted: it is a specimen.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `confirmation-dialog--name-and-phrase`.
 *
 * @param props - The state the specimen starts in: `open` raises the confirmation.
 * @returns The fake settings page with its danger zone, the confirmation and the key of states.
 *
 * @example
 * ```tsx
 * <NamePhraseConfirm initialState="open" />
 * ```
 */
export default function NamePhraseConfirm({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    namePhraseReducer,
    initialState === 'open',
    initialNamePhraseState,
  )
  const nameField = useRef<HTMLInputElement>(null)
  const deletedNotice = useRef<HTMLDivElement>(null)

  // The pretend work ends by itself; an opener raises the dialog, and Cancel and Escape leave the project as it was
  const changeOpen = useWorkingDialog({
    isWorking: state.phase === 'working',
    onFinish: () => {
      dispatch({ type: 'answer' })
    },
    onOpen: () => {
      dispatch({ type: 'open' })
    },
    onClose: () => {
      dispatch({ type: 'cancel' })
    },
  })

  return (
    <AlertDialog.Root
      onOpenChange={changeOpen}
      open={state.isOpen}
      triggerId={TRIGGER_ID}
    >
      <AppScreen inert={state.isOpen}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-4 md:px-8 md:py-6">
          <header>
            <h1 className="text-xl font-semibold text-neutral-50">
              Project settings
            </h1>
            <p className="mt-1 text-sm text-neutral-300">
              {PROJECT_NAME}: 14 builds, 3 environments.
            </p>
          </header>
          <section
            aria-labelledby="danger-heading"
            className={DANGER_ZONE_CLASS}
          >
            <h2
              className="text-base font-semibold text-neutral-50"
              id="danger-heading"
            >
              Danger zone
            </h2>
            {state.phase === 'deleted' ? (
              <div
                className={DELETED_NOTICE_CLASS}
                ref={deletedNotice}
                tabIndex={-1}
              >
                <p>
                  {PROJECT_NAME} was deleted. Nothing else on the account
                  changed.
                </p>
                <button
                  className={`${QUIET_SIZED_BUTTON_CLASS} sm:min-w-48 sm:self-start`}
                  data-specimen-start=""
                  onClick={() => {
                    dispatch({ type: 'restore' })
                  }}
                  type="button"
                >
                  Bring the project back
                </button>
              </div>
            ) : (
              <div className={DANGER_ROW_CLASS}>
                <p className="min-w-0 flex-1 basis-56 text-sm text-neutral-200">
                  Delete this project with its builds and settings.
                </p>
                <AlertDialog.Trigger
                  className={`${DANGER_SIZED_BUTTON_CLASS} min-w-40`}
                  data-specimen-start=""
                  id={TRIGGER_ID}
                >
                  Delete project
                </AlertDialog.Trigger>
              </div>
            )}
            <label className={TICK_ROW_CLASS}>
              <input
                checked={state.shouldFail}
                className={TICK_BOX_CLASS}
                onChange={(event) => {
                  dispatch({
                    type: 'fail-next',
                    shouldFail: event.currentTarget.checked,
                  })
                }}
                type="checkbox"
              />
              Make the next delete fail, to see the failed state
            </label>
          </section>
          <StatusLine label="Last event" message={state.message} />
          <NamePhraseKey />
        </div>
      </AppScreen>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={BACKDROP_CLASS} />
        <AlertDialog.Popup
          className={DIALOG_CARD_CLASS}
          data-covers-by-design="the entry is the confirmation dialog itself, and its open card lies over the page it asks about"
          data-specimen-overlay=""
          finalFocus={() => deletedNotice.current ?? true}
          initialFocus={nameField}
        >
          <NamePhraseForm
            nameField={nameField}
            onConfirm={() => {
              // The reducer starts work only when the gate is met, so a press on a Delete that looks off does nothing
              dispatch({ type: 'confirm' })
            }}
            onName={(text) => {
              dispatch({ type: 'name', text })
            }}
            onPhrase={(text) => {
              dispatch({ type: 'phrase', text })
            }}
            state={state}
          />
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
