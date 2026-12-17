import { Dialog } from '@base-ui/react/dialog'
import { useReducer, useState } from 'react'
import type { ReactElement, SubmitEvent } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { EmailFields } from './EmailFields.tsx'
import {
  INITIAL_PROVIDER_STATE,
  PROVIDER_DELAY_MS,
  providerLine,
  providerReducer,
} from './provider-model.ts'
import type { ProviderId } from './provider-model.ts'
import { ProviderButton } from './ProviderButton.tsx'
import {
  INITIAL_EMAIL_FORM,
  emailFormReducer,
  isFormValid,
} from './providers-model.ts'
import { ProvidersKey } from './ProvidersKey.tsx'
import {
  BACKDROP_PAGE_CLASS,
  CARD_ERROR_MARK_CLASS,
  DARK_PROVIDER_CLASS,
  DIALOG_BACKDROP_CLASS,
  DIALOG_BRAND_CLASS,
  DIALOG_CLOSE_CLASS,
  DIALOG_HEADING_CLASS,
  DIALOG_LINE_CLASS,
  DIALOG_POPUP_CLASS,
  DIVIDER_CAPTION_CLASS,
  DIVIDER_CLASS,
  DIVIDER_RULE_CLASS,
  OPENER_CLASS,
  PROVIDERS_CLASS,
} from './social-class-names.ts'

/** The two answers the provider can give, as the radio row offers them. */
const ANSWER_CHOICES = [
  { value: 'agrees', label: 'Agrees' },
  { value: 'refuses', label: 'Refuses' },
] as const

/** The two provider buttons of the row, with the one verb that every button of the row shares. */
const PROVIDERS: readonly {
  readonly id: ProviderId
  readonly label: string
}[] = [
  { id: 'chertwhorl', label: 'Continue with Chertwhorl' },
  { id: 'sso', label: 'Continue with single sign-on' },
]

/**
 * Social login, Providers above email: a made-up workspace's log-in dialog. The two provider buttons are the loudest
 * things in it, and the email form stands under a labelled divider as the fallback, with the one coloured button of
 * the dialog. A press on a provider turns its mark into a ring and dims its label, and no button of the row takes a
 * second press; the provider agrees (the dialog closes and the page says so) or refuses (the dialog says so in words
 * and stays). Escape and the cross close it, the page behind is inert while it is open, and the focus comes back to
 * "Log in". Nothing is sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `social-login--providers-above-email`. Started open, the dialog is open (which the still shows); started closed, the
 * page waits for "Log in".
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the dialog, the control that picks the provider's answer and the key of states.
 *
 * @example
 * ```tsx
 * <ProvidersAboveEmail initialState="open" />
 * ```
 */
export default function ProvidersAboveEmail({
  initialState,
}: SpecimenProps): ReactElement {
  const [isOpen, setIsOpen] = useState(initialState === 'open')
  const [provider, dispatchProvider] = useReducer(
    providerReducer,
    INITIAL_PROVIDER_STATE,
  )
  const [form, dispatchForm] = useReducer(emailFormReducer, INITIAL_EMAIL_FORM)
  const [message, setMessage] = useState('Nothing has been sent.')
  const isLoading = provider.phase === 'loading'
  /**
   * Closes the dialog and starts the next opening from rest: the hand-off and the form are forgotten.
   *
   * @param said - What the page behind says of the last step, or `null` to leave its words as they are.
   */
  function close(said: string | null): void {
    setIsOpen(false)
    dispatchProvider({ type: 'reset' })
    dispatchForm({ type: 'clear' })
    // A close that has something to report writes it on the page behind
    if (said !== null) {
      setMessage(said)
    }
  }

  // The hand-off ends by itself, once: a refusal stays in the dialog as words, and an agreement ends the dialog
  usePendingTask(
    isLoading,
    () => {
      // A provider that refuses is answered inside the dialog, which stays open
      if (provider.willRefuse) {
        dispatchProvider({ type: 'finish' })
        return
      }
      close(providerLine({ ...provider, phase: 'handedOff' }))
    },
    PROVIDER_DELAY_MS,
  )

  /**
   * Tries the email route: the form is judged, and a good one ends the dialog.
   *
   * @param event - The form's submit event.
   */
  function logIn(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault()
    dispatchForm({ type: 'try' })
    // Only a form with both boxes right goes through
    if (isFormValid(form)) {
      close('Logged in with email. A real page opens your workspace here.')
    }
  }

  return (
    <Dialog.Root
      onOpenChange={(open) => {
        // Escape, the cross and a press outside all close it, and the next opening starts from rest
        if (open) {
          setIsOpen(true)
        } else {
          close(null)
        }
      }}
      open={isOpen}
    >
      <AppScreen inert={isOpen}>
        <div className={BACKDROP_PAGE_CLASS}>
          <h1 className="text-xl font-semibold text-neutral-50">
            Hazelmoor workspace
          </h1>
          <p className="text-sm text-neutral-300">
            You are signed out. Log in to open your notes.
          </p>
          <Dialog.Trigger className={OPENER_CLASS} data-specimen-start="">
            Log in
          </Dialog.Trigger>
          <RadioRow
            choices={ANSWER_CHOICES}
            label="Provider"
            onChange={(value) => {
              dispatchProvider({
                type: 'outcome',
                willRefuse: value === 'refuses',
              })
            }}
            value={provider.willRefuse ? 'refuses' : 'agrees'}
          />
          <p className={STATUS_LINE_CLASS}>
            <span className={STATUS_LABEL_CLASS}>Last step: </span>
            <span role="status">{message}</span>
          </p>
          <ProvidersKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={DIALOG_BACKDROP_CLASS} />
        <Dialog.Popup className={DIALOG_POPUP_CLASS} data-specimen-overlay="">
          <Dialog.Close aria-label="Close" className={DIALOG_CLOSE_CLASS}>
            <svg
              aria-hidden="true"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </Dialog.Close>
          <p className={DIALOG_BRAND_CLASS}>
            <svg aria-hidden="true" className="size-7" viewBox="0 0 24 24">
              <rect fill="#d9f99d" height="20" rx="6" width="20" x="2" y="2" />
              <path
                d="M8 7v10M16 7v10M8 12h8"
                fill="none"
                stroke="#0a0a0a"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.2"
              />
            </svg>
            Hazelmoor
          </p>
          <Dialog.Title className={DIALOG_HEADING_CLASS}>
            Welcome back
          </Dialog.Title>
          <div className={PROVIDERS_CLASS}>
            {PROVIDERS.map((entry) => (
              <ProviderButton
                className={DARK_PROVIDER_CLASS}
                isBlocked={isLoading}
                isLoading={isLoading && provider.provider === entry.id}
                key={entry.id}
                label={entry.label}
                onPress={() => {
                  dispatchProvider({ type: 'press', provider: entry.id })
                }}
                provider={entry.id}
              />
            ))}
          </div>
          <p className={DIALOG_LINE_CLASS} role="status">
            {/* A refusal has a cross, so that it is not told by words in colour alone */}
            {provider.phase === 'refused' ? (
              <ErrorIcon className={CARD_ERROR_MARK_CLASS} />
            ) : null}
            {providerLine(provider)}
          </p>
          <div className={DIVIDER_CLASS}>
            <span aria-hidden="true" className={DIVIDER_RULE_CLASS} />
            <p className={DIVIDER_CAPTION_CLASS}>Or log in with email</p>
            <span aria-hidden="true" className={DIVIDER_RULE_CLASS} />
          </div>
          <form noValidate onSubmit={logIn}>
            <EmailFields
              form={form}
              onForgot={() => {
                close(
                  'A real page opens the steps for a forgotten password here.',
                )
              }}
              onType={(field, value) => {
                dispatchForm({ type: field, value })
              }}
            />
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
