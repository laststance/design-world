import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  DIALOG_ACTIONS_CLASS,
  DIALOG_BODY_CLASS,
  DIALOG_CARD_CLASS,
  DIALOG_DANGER_BUTTON_CLASS,
  DIALOG_DESCRIPTION_CLASS,
  DIALOG_NUDGE_TEXT,
  DIALOG_NUDGED_CLASS,
  DIALOG_QUIET_BUTTON_CLASS,
  DIALOG_STATUS_CLASS,
  DIALOG_STRONG_BUTTON_CLASS,
  DIALOG_TITLE_CLASS,
} from '../shared/dialog-class-names.ts'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { OpenerList, StatusLine } from '../shared/OpenerList.tsx'
import { MENU_TRIGGER_CLASS } from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import { useWorkingDialog } from '../shared/use-working-dialog.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  ALERT_CASES,
  alertReducer,
  caseById,
  caseIdOfTrigger,
  initialAlertState,
  triggerIdOf,
} from './alert-model.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/**
 * Alert dialog, Error and discard: a made-up notes app with three interruptions. Each one is a modal dialog with the
 * role `alertdialog`, so a screen reader reads its title and its words as soon as it opens. Focus lands on the safe
 * answer, Tab and Escape stay inside, a press on the dimmed page is ignored (the card says so), and focus returns to
 * the opener. One is an error with one button; the other two are questions whose second button cannot be taken back,
 * and pressing it dims both buttons while it works. Nothing is saved or discarded: it is a specimen.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `alert-dialog--error-and-discard`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its three alert dialogs and the key of states.
 *
 * @example
 * ```tsx
 * <ErrorAndDiscard initialState="open" />
 * ```
 */
export default function ErrorAndDiscard({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    alertReducer,
    initialState,
    initialAlertState,
  )
  const safeButton = useRef<HTMLButtonElement>(null)
  const alertCase = caseById(state.lastCase)
  const hasDangerButton = alertCase.dangerLabel !== null

  // The danger answer's work ends by itself; an opener raises its interruption, and Escape gives the safe answer
  const changeOpen = useWorkingDialog({
    isWorking: state.isWorking,
    onFinish: () => {
      dispatch({ type: 'finish-danger' })
    },
    onOpen: (triggerId) => {
      dispatch({
        type: 'open',
        caseId: caseIdOfTrigger(triggerId) ?? state.lastCase,
      })
    },
    onClose: (reason) => {
      dispatch({
        type: 'close',
        via: reason === 'escape-key' ? 'escape' : 'safe',
      })
    },
  })

  // The words a screen reader hears in the card's live region: the work that runs, else the ignored press outside
  let statusWords = ''
  // The danger answer's work shows its own line while it runs
  if (state.isWorking) {
    statusWords = alertCase.workingLine
  } else if (state.isNudged) {
    statusWords = DIALOG_NUDGE_TEXT
  }

  return (
    <AlertDialog.Root
      onOpenChange={changeOpen}
      open={state.openCase !== null}
      triggerId={triggerIdOf(state.lastCase)}
    >
      <AppScreen inert={state.openCase !== null}>
        <PopupDemoPage
          lead="Press an opener. Each dialog needs an answer: the buttons and Escape close it, and a press on the dimmed page does not. Nothing is saved or discarded."
          states={NAMED_STATES}
          statesIntro={STATES_INTRO}
          title="Notes"
        >
          <OpenerList
            items={ALERT_CASES.map((candidate, index) => ({
              id: candidate.id,
              caption: candidate.caption,
              trigger: (
                <AlertDialog.Trigger
                  className={MENU_TRIGGER_CLASS}
                  id={triggerIdOf(candidate.id)}
                  // The first opener is where the reader's work starts when the stage lets them in
                  {...(index === 0 ? { 'data-specimen-start': '' } : {})}
                >
                  {candidate.triggerLabel}
                </AlertDialog.Trigger>
              ),
            }))}
            label="Interruptions"
          />
          <StatusLine label="Last answer" message={state.message} />
        </PopupDemoPage>
      </AppScreen>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop
          className={BACKDROP_CLASS}
          onPointerDown={() => {
            dispatch({ type: 'outside-press' })
          }}
        />
        <AlertDialog.Popup
          className={`${DIALOG_CARD_CLASS} ${DIALOG_NUDGED_CLASS}`}
          data-nudged={state.isNudged ? '' : undefined}
          data-specimen-overlay=""
          initialFocus={safeButton}
        >
          <div className={DIALOG_BODY_CLASS}>
            <AlertDialog.Title className={DIALOG_TITLE_CLASS}>
              {alertCase.title}
            </AlertDialog.Title>
            <AlertDialog.Description className={DIALOG_DESCRIPTION_CLASS}>
              {alertCase.description}
            </AlertDialog.Description>
          </div>
          <p className={DIALOG_STATUS_CLASS} role="status">
            {statusWords}
          </p>
          <div className={DIALOG_ACTIONS_CLASS}>
            <AlertDialog.Close
              aria-disabled={state.isWorking ? true : undefined}
              className={
                hasDangerButton
                  ? DIALOG_QUIET_BUTTON_CLASS
                  : DIALOG_STRONG_BUTTON_CLASS
              }
              ref={safeButton}
            >
              {alertCase.safeLabel}
            </AlertDialog.Close>
            {/* An error has one button; a question adds the answer that cannot be taken back */}
            {hasDangerButton ? (
              <button
                aria-busy={state.isWorking}
                aria-disabled={state.isWorking ? true : undefined}
                className={DIALOG_DANGER_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'start-danger' })
                }}
                type="button"
              >
                {state.isWorking
                  ? alertCase.workingLabel
                  : alertCase.dangerLabel}
              </button>
            ) : null}
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
