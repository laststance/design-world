import type { ReactElement, ReactNode } from 'react'

import {
  FORMS,
  PHASE_NAMES,
  outcomeNoteOf,
  phaseOf,
  toneOf,
} from './authentication-model.ts'
import type { AuthState, FormId } from './authentication-model.ts'
import {
  ASSIST_CLASS,
  BUTTON_CLASS,
  CARD_CLASS,
  CARD_TITLE_CLASS,
  FORM_STATUS_CLASS,
  SIGNED_IN_PANEL_CLASS,
  SUBMIT_BUTTON_CLASS,
  VERDICT_CLASS,
} from './class-names.ts'

/** What {@link FormCard} draws. */
interface FormCardProps {
  /** Which form the card is. */
  readonly form: FormId
  /** The page's state. */
  readonly state: AuthState
  /** The words on the Sign in button. */
  readonly submitLabel: string
  /** Called when the form is submitted, by the button or by Enter in a field. */
  readonly onSubmit: () => void
  /** Called when Start again is pressed in the signed-in panel. */
  readonly onReset: () => void
  /** The form's fields and what stands between them. */
  readonly children: ReactNode
}

/**
 * The card of one sign-in form: its heading and the line that says what it leaves the person with, what it asks and why,
 * the name of the form's state, the form itself with its Sign in button (or, once signed in, a panel with Start again), a
 * live region that says what the last press did, and a line about what a browser or a password manager can do here.
 *
 * The three forms are each drawn in one of these around their own fields.
 *
 * @param props - The form, the state, the handlers and the fields.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <FormCard form="allowed" onReset={reset} onSubmit={submit} state={state} submitLabel="Sign in">…fields…</FormCard>
 * ```
 */
export function FormCard({
  form,
  state,
  submitLabel,
  onSubmit,
  onReset,
  children,
}: FormCardProps): ReactElement {
  const spec = FORMS[form]
  const outcome = state.outcomes[form]
  return (
    <section
      aria-labelledby={`${form}-title`}
      className={CARD_CLASS}
      data-form={form}
    >
      <header>
        <h2 className={CARD_TITLE_CLASS} id={`${form}-title`}>
          {spec.title}
        </h2>
        <p className={VERDICT_CLASS}>{spec.verdict}</p>
      </header>
      <p className="text-sm text-neutral-300">{spec.why}</p>
      <p className="text-xs text-neutral-300">
        State:{' '}
        <strong className="font-semibold text-neutral-50" data-form-phase="">
          {PHASE_NAMES[phaseOf(state, form)]}
        </strong>
      </p>
      {outcome === 'signed-in' ? (
        <div
          className={SIGNED_IN_PANEL_CLASS}
          data-signed-in={form}
          tabIndex={-1}
        >
          <h3 className="text-base font-semibold">Signed in</h3>
          <p>Welcome back, mina@example.test. Nothing was sent anywhere.</p>
          <button
            aria-label={`Start again (${spec.name})`}
            className={BUTTON_CLASS}
            onClick={onReset}
            type="button"
          >
            Start again
          </button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          {children}
          <button
            aria-label={`${submitLabel} (${spec.name})`}
            className={SUBMIT_BUTTON_CLASS}
            type="submit"
          >
            {submitLabel}
          </button>
        </form>
      )}
      <p
        className={FORM_STATUS_CLASS}
        data-tone={toneOf(outcome)}
        id={`${form}-status`}
        role="status"
      >
        {outcomeNoteOf(outcome, form)}
      </p>
      <p className={ASSIST_CLASS}>
        <strong className="font-semibold text-neutral-50">
          What a browser or a password manager can do here:
        </strong>{' '}
        {spec.assist}
      </p>
    </section>
  )
}
