import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { DIALOG_CARD_CLASS } from '../shared/dialog-class-names.ts'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { StatusLine } from '../shared/OpenerList.tsx'
import { MENU_TRIGGER_CLASS } from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import { useWorkingDialog } from '../shared/use-working-dialog.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { SETTINGS_ROW_CLASS } from './class-names.ts'
import {
  CONFIRM_CASES,
  caseById,
  caseIdOfTrigger,
  confirmReducer,
  initialConfirmState,
  initialFocusOf,
  triggerIdOf,
} from './confirm-model.ts'
import { ConfirmForm } from './ConfirmForm.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/**
 * Confirmation dialog, Project settings: a made-up project's settings with three confirmations. Each is a modal
 * question that names its consequence in the title and puts the verb of the action on its confirm button. Transfer
 * ownership asks plainly; Remove all members keeps its confirm off until a box is ticked; Delete project keeps it off
 * until the project's name is typed. A press on the confirm dims both buttons while it works, then the dialog closes,
 * focus returns to its opener and a line says what changed. Nothing is deleted or moved: it is a specimen.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `confirmation-dialog--project-settings`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake settings page with its three confirmations and the key of states.
 *
 * @example
 * ```tsx
 * <ProjectSettings initialState="open" />
 * ```
 */
export default function ProjectSettings({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    confirmReducer,
    initialState,
    initialConfirmState,
  )
  const cancelButton = useRef<HTMLButtonElement>(null)
  const nameField = useRef<HTMLInputElement>(null)
  const confirmCase = caseById(state.lastCase)

  // The confirm's work ends by itself; an opener raises its confirmation, and Cancel and Escape leave things as they were
  const changeOpen = useWorkingDialog({
    isWorking: state.isWorking,
    onFinish: () => {
      dispatch({ type: 'finish' })
    },
    onOpen: (triggerId) => {
      dispatch({
        type: 'open',
        caseId: caseIdOfTrigger(triggerId) ?? state.lastCase,
      })
    },
    onClose: () => {
      dispatch({ type: 'cancel' })
    },
  })

  return (
    <AlertDialog.Root
      onOpenChange={changeOpen}
      open={state.openCase !== null}
      triggerId={triggerIdOf(state.lastCase)}
    >
      <AppScreen inert={state.openCase !== null}>
        <PopupDemoPage
          lead="Press a button of the project actions. Each asks one question: Cancel and Escape leave everything as it was, and the confirm button does the action. Nothing is deleted or moved."
          states={NAMED_STATES}
          statesIntro={STATES_INTRO}
          title="Project settings"
        >
          <h2 className="text-sm font-semibold text-neutral-50">
            Ploverpip Notes, project actions
          </h2>
          <ul aria-label="Project actions" className="flex flex-col gap-3">
            {CONFIRM_CASES.map((candidate, index) => (
              <li className={SETTINGS_ROW_CLASS} key={candidate.id}>
                <div className="min-w-0 flex-1 basis-56">
                  <p className="text-sm font-medium text-neutral-50">
                    {candidate.rowTitle}
                  </p>
                  <p className="mt-1 text-sm text-neutral-300">
                    {candidate.rowText}
                  </p>
                </div>
                <AlertDialog.Trigger
                  className={MENU_TRIGGER_CLASS}
                  id={triggerIdOf(candidate.id)}
                  // The first opener is where the reader's work starts when the stage lets them in
                  {...(index === 0 ? { 'data-specimen-start': '' } : {})}
                >
                  {candidate.triggerLabel}
                </AlertDialog.Trigger>
              </li>
            ))}
          </ul>
          <StatusLine label="Last result" message={state.message} />
        </PopupDemoPage>
      </AppScreen>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={BACKDROP_CLASS} />
        <AlertDialog.Popup
          className={DIALOG_CARD_CLASS}
          data-covers-by-design="the entry is the confirmation dialog itself, and its open card lies over the page it asks about"
          data-specimen-overlay=""
          initialFocus={(openedBy) =>
            initialFocusOf(confirmCase, openedBy) === 'field'
              ? nameField.current
              : cancelButton.current
          }
        >
          <ConfirmForm
            cancelButton={cancelButton}
            confirmCase={confirmCase}
            nameField={nameField}
            onConfirm={() => {
              // The reducer starts work only when the gate is met, so a press on a confirm that looks off does nothing
              dispatch({ type: 'confirm' })
            }}
            onTick={(isTicked) => {
              dispatch({ type: 'tick', isTicked })
            }}
            onType={(text) => {
              dispatch({ type: 'type', text })
            }}
            state={state}
          />
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
