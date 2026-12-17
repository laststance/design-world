import { Button } from '@base-ui/react/button'
import { Dialog } from '@base-ui/react/dialog'
import { useReducer, useRef, useState } from 'react'
import type { ChangeEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ErrorIcon } from '../shared/form-icons.tsx'
import {
  BUTTON_WORDS_CLASS,
  CLOSE_ON_DARK_CLASS,
  NOTE_LINE_CLASS,
  PAGE_CLASS,
  PAGE_HEADING_CLASS,
  QUIET_BUTTON_CLASS,
  STRONG_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { Envelope } from './Envelope.tsx'
import {
  CLOSE_CORNER_CLASS,
  EMAIL_FIELD_CLASS,
  FIELD_BOX_CLASS,
  FORM_CLASS,
  FROST_BACKDROP_CLASS,
  FROST_CARD_CLASS,
  HINT_CLASS,
  HINT_WRONG_CLASS,
  ROW_CLASS,
  SENTENCE_CLASS,
  TITLE_CLASS,
} from './newsletter-class-names.ts'
import {
  EMPTY_NEWSLETTER_STATE,
  emailLookOf,
  hintOf,
  newsletterReducer,
} from './newsletter-model.ts'
import { NewsletterKey } from './NewsletterKey.tsx'

/** The page's own list, so that there is a screen for the frosted dialog to blur. */
const TODAY: readonly { readonly title: string; readonly meta: string }[] = [
  { title: 'Morning walk', meta: '7:30' },
  { title: 'Plan the week', meta: '9:00' },
  { title: 'Call the plumber', meta: '11:15' },
  { title: 'Read for an hour', meta: '16:00' },
]

/**
 * Modal, Frosted dialog with an email field: a translucent dialog centred over a blurred and dimmed page, so that the
 * page shows as colour and not as words. Its close control stands at the top-left corner, as in a desktop window; a
 * drawn envelope sits over a heading, one sentence, an email field and a Subscribe button that stays dim, dashed and
 * said so in words until the field holds a whole address. A press on the dim button, or Enter, marks an address that is
 * not whole as wrong and sends nothing; a whole address is sent and the dialog says thanks. Escape and the close
 * control shut it and focus goes back to the button that opened it. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `modal--frosted-newsletter-dialog`. The state a specimen starts in decides whether the dialog starts open.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its list, its opener and its dialog.
 *
 * @example
 * ```tsx
 * <FrostedNewsletter initialState="open" />
 * ```
 */
export default function FrostedNewsletter({
  initialState,
}: SpecimenProps): ReactElement {
  const [isOpen, setIsOpen] = useState(initialState === 'open')
  const [state, dispatch] = useReducer(
    newsletterReducer,
    EMPTY_NEWSLETTER_STATE,
  )
  const opener = useRef<HTMLButtonElement>(null)
  const look = emailLookOf(state)
  const isReady = look === 'valid'
  const isWrong = look === 'invalid'
  return (
    <Dialog.Root
      onOpenChange={(open) => {
        setIsOpen(open)
        // A dialog that opens again starts with an empty field
        if (open) {
          dispatch({ type: 'reset' })
        }
      }}
      open={isOpen}
    >
      <AppScreen inert={isOpen}>
        <div className={PAGE_CLASS}>
          <h1 className={PAGE_HEADING_CLASS}>Today</h1>
          <ul className="flex flex-col gap-2">
            {TODAY.map((item) => (
              <li className={ROW_CLASS} key={item.title}>
                <span className="font-medium">{item.title}</span>
                <span className="text-neutral-400">{item.meta}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <Dialog.Trigger
              className={QUIET_BUTTON_CLASS}
              data-specimen-start={isOpen ? undefined : ''}
              ref={opener}
            >
              <span className={BUTTON_WORDS_CLASS}>Get the newsletter</span>
            </Dialog.Trigger>
          </div>
          <p className={NOTE_LINE_CLASS} role="status">
            {state.isSubmitted && !isOpen
              ? 'Subscribed. The first note arrives next week.'
              : ''}
          </p>
          <NewsletterKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={FROST_BACKDROP_CLASS} />
        <Dialog.Popup
          className={FROST_CARD_CLASS}
          data-covers-by-design="the entry is the modal dialog itself, and its open card lies over the page it interrupts"
          data-specimen-overlay=""
          finalFocus={opener}
        >
          <Dialog.Close
            aria-label="Close"
            className={`${CLOSE_ON_DARK_CLASS} ${CLOSE_CORNER_CLASS}`}
            data-specimen-start=""
          >
            <CloseIcon className="size-4" />
          </Dialog.Close>
          <Envelope />
          <Dialog.Title className={TITLE_CLASS}>
            {state.isSubmitted
              ? 'You are on the list'
              : 'One short note a week'}
          </Dialog.Title>
          <Dialog.Description className={SENTENCE_CLASS}>
            {state.isSubmitted
              ? 'A first note will arrive next week. You can leave the list from any note.'
              : 'Join the Tarnquoll newsletter and each week we send a few lines about what changed and what is next.'}
          </Dialog.Description>
          {state.isSubmitted ? (
            <Dialog.Close
              autoFocus
              className={`${STRONG_BUTTON_CLASS} mt-6 w-full sm:w-auto`}
            >
              <span className={BUTTON_WORDS_CLASS}>Done</span>
            </Dialog.Close>
          ) : (
            <form
              className="w-full"
              noValidate
              onSubmit={(event) => {
                event.preventDefault()
                dispatch({ type: 'submit' })
              }}
            >
              <div className={FORM_CLASS}>
                <div className={FIELD_BOX_CLASS}>
                  <label className="sr-only" htmlFor="newsletter-email">
                    Email address
                  </label>
                  <input
                    aria-describedby="newsletter-hint"
                    aria-invalid={isWrong}
                    autoComplete="email"
                    className={EMAIL_FIELD_CLASS}
                    id="newsletter-email"
                    inputMode="email"
                    onBlur={() => {
                      // Leaving the field with something that is not whole is the other time it is called wrong
                      if (state.text !== '') {
                        dispatch({ type: 'check' })
                      }
                    }}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => {
                      dispatch({ type: 'type', text: event.target.value })
                    }}
                    placeholder="Your email address"
                    type="email"
                    value={state.text}
                  />
                </div>
                <Button
                  aria-disabled={!isReady}
                  className={`${STRONG_BUTTON_CLASS} w-full sm:w-auto sm:min-w-32`}
                  type="submit"
                >
                  <span className={BUTTON_WORDS_CLASS}>Subscribe</span>
                </Button>
              </div>
              <p
                className={`${HINT_CLASS} ${isWrong ? HINT_WRONG_CLASS : ''}`}
                id="newsletter-hint"
                role="status"
              >
                {isWrong ? (
                  <ErrorIcon className="mt-0.5 size-4 shrink-0" />
                ) : null}
                <span>{hintOf(look)}</span>
              </p>
            </form>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
