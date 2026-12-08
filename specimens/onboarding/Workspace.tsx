import type { Dispatch, ReactElement, SubmitEvent } from 'react'

import {
  FIELD_IDS,
  MAX_NAME_LENGTH,
  MAX_NOTES,
  isEmailShape,
} from './checklist-model.ts'
import type { ChecklistAction, ChecklistState } from './checklist-model.ts'
import {
  APP_CARD_CLASS,
  APP_CARD_TITLE_CLASS,
  FIELD_CLASS,
  FIELD_ERROR_CLASS,
  FIELD_LABEL_CLASS,
  NOTE_CLASS,
  PRIMARY_CLASS,
  QUIET_CLASS,
  SWITCH_CLASS,
  SWITCH_TRACK_CLASS,
} from './class-names.ts'

/**
 * Reads one text field of a submitted form.
 *
 * @param form - The form that was submitted.
 * @param name - The field's `name`.
 * @returns The field's text, or an empty string when the field holds none.
 */
function textOf(form: HTMLFormElement, name: string): string {
  const value = new FormData(form).get(name)
  return typeof value === 'string' ? value : ''
}

/** What the cards of the application draw. */
interface WorkspaceProps {
  /** The checklist's state, which also holds what the reader did in the application. */
  readonly state: ChecklistState
  /** Where the cards send what the reader did. */
  readonly dispatch: Dispatch<ChecklistAction>
}

/**
 * The made-up application's four cards: the notebook's name, the notes, the team and the daily reminder. Each is a real
 * control, so that the checklist fills when the reader uses it, whether they got there by the Show me button or by
 * themselves. Forms submit on Enter, errors are said in words under their field, and nothing is saved or sent.
 *
 * The specimen draws it beside the checklist.
 *
 * @param props - The state and the dispatch of the checklist's reducer.
 * @returns The four cards.
 *
 * @example
 * ```tsx
 * <Workspace dispatch={dispatch} state={state} />
 * ```
 */
export function Workspace({ state, dispatch }: WorkspaceProps): ReactElement {
  const saveName = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault()
    dispatch({ type: 'rename', name: textOf(event.currentTarget, 'name') })
  }
  const sendInvite = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const form = event.currentTarget
    const email = textOf(form, 'email')
    dispatch({ type: 'invite', email })
    // A good address leaves the field empty for the next one, and a bad one stays so that it can be mended
    if (isEmailShape(email.trim())) {
      form.reset()
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="card-notebook" className={APP_CARD_CLASS}>
        <h2 className={APP_CARD_TITLE_CLASS} id="card-notebook">
          Notebook: <span data-onboarding-name="">{state.notebookName}</span>
        </h2>
        <form className="flex flex-col gap-2" noValidate onSubmit={saveName}>
          <label className={FIELD_LABEL_CLASS} htmlFor={FIELD_IDS.name}>
            Notebook name
          </label>
          <input
            aria-describedby={
              state.nameError === null ? undefined : 'name-error'
            }
            aria-invalid={state.nameError === null ? undefined : true}
            autoComplete="off"
            className={FIELD_CLASS}
            id={FIELD_IDS.name}
            maxLength={MAX_NAME_LENGTH}
            name="name"
            placeholder="Allotment ideas"
            type="text"
          />
          <div className="grid">
            <span
              aria-hidden="true"
              className={`${FIELD_ERROR_CLASS} invisible col-start-1 row-start-1 before:content-[attr(data-sentence)]`}
              data-sentence="Type a name first, so there is something to save."
            />
            {state.nameError === null ? null : (
              <p
                className={`${FIELD_ERROR_CLASS} col-start-1 row-start-1`}
                id="name-error"
              >
                {state.nameError}
              </p>
            )}
          </div>
          <div>
            <button className={QUIET_CLASS} type="submit">
              Save name
            </button>
          </div>
        </form>
      </section>
      <section aria-labelledby="card-notes" className={APP_CARD_CLASS}>
        <h2 className={APP_CARD_TITLE_CLASS} id="card-notes">
          Notes ({state.notes.length})
        </h2>
        {state.notes.length === 0 ? (
          <p className="flex min-h-[2.375rem] items-center text-sm text-neutral-300">
            No notes yet. The first one ticks an item.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {state.notes.map((note) => (
              <li className={NOTE_CLASS} key={note}>
                {note}
              </li>
            ))}
          </ul>
        )}
        <div>
          <button
            aria-disabled={state.notes.length >= MAX_NOTES}
            className={QUIET_CLASS}
            id={FIELD_IDS.note}
            onClick={() => {
              dispatch({ type: 'add-note' })
            }}
            type="button"
          >
            New note
          </button>
        </div>
      </section>
      <section aria-labelledby="card-team" className={APP_CARD_CLASS}>
        <h2 className={APP_CARD_TITLE_CLASS} id="card-team">
          Team ({state.invited.length} invited)
        </h2>
        <form className="flex flex-col gap-2" noValidate onSubmit={sendInvite}>
          <label className={FIELD_LABEL_CLASS} htmlFor={FIELD_IDS.invite}>
            Teammate email
          </label>
          <input
            aria-describedby={
              state.inviteError === null ? undefined : 'invite-error'
            }
            aria-invalid={state.inviteError === null ? undefined : true}
            autoComplete="off"
            className={FIELD_CLASS}
            id={FIELD_IDS.invite}
            name="email"
            placeholder="name@example.org"
            type="email"
          />
          <div className="grid">
            <span
              aria-hidden="true"
              className={`${FIELD_ERROR_CLASS} invisible col-start-1 row-start-1 before:content-[attr(data-sentence)]`}
              data-sentence="Enter an address like name@example.org."
            />
            {state.inviteError === null ? null : (
              <p
                className={`${FIELD_ERROR_CLASS} col-start-1 row-start-1`}
                id="invite-error"
              >
                {state.inviteError}
              </p>
            )}
          </div>
          <div>
            <button className={PRIMARY_CLASS} type="submit">
              Send invite
            </button>
          </div>
        </form>
        {state.invited.length === 0 ? null : (
          <ul className="flex flex-col gap-2">
            {state.invited.map((email) => (
              <li className={NOTE_CLASS} key={email}>
                {email}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="card-reminders" className={APP_CARD_CLASS}>
        <h2 className={APP_CARD_TITLE_CLASS} id="card-reminders">
          Reminders
        </h2>
        <label className={SWITCH_CLASS}>
          <input
            checked={state.isReminderOn}
            className="peer absolute inset-0 size-full cursor-pointer opacity-0"
            id={FIELD_IDS.reminder}
            onChange={(event) => {
              dispatch({ type: 'reminder', isOn: event.currentTarget.checked })
            }}
            role="switch"
            type="checkbox"
          />
          <span aria-hidden="true" className={SWITCH_TRACK_CLASS} />
          Daily reminder at 9:00
        </label>
      </section>
    </div>
  )
}
