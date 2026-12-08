import { useEffect, useReducer, useRef } from 'react'
import type {
  FocusEvent,
  KeyboardEvent,
  ReactElement,
  SubmitEvent,
} from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  FIELDS,
  formReducer,
  initialFormState,
  isFieldDisabled,
  isFormEmpty,
  menuKeyActionOf,
  phaseNameOf,
  phaseOf,
} from './autofill-model.ts'
import type { FieldId } from './autofill-model.ts'
import {
  ACTIONS_CLASS,
  FILL_BUTTON_CLASS,
  FORM_CLASS,
  INLINE_CODE_CLASS,
  SAVED_NOTE_CLASS,
  SAVE_BUTTON_CLASS,
  TOOLBAR_BUTTON_CLASS,
  TOOLBAR_CLASS,
  WIDE_ROW_CLASS,
} from './class-names.ts'
import { FieldRow } from './FieldRow.tsx'
import { SavedSuggestion } from './SavedSuggestion.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Autofill, Contact form: a pretend checkout form whose seven fields carry the real `autocomplete` tokens, written
 * under each label. The button Fill from saved details (simulated) stands for the browser's own fill: it puts one
 * made-up person's details in every enabled field and draws each with the pale blue tint a browser gives a filled field.
 * Focusing the empty Given name field, or pressing the Down Arrow in it, makes the browser's menu of saved details
 * appear under it. Changing a filled field ends its tint, Clear all empties the form, a toggle disables the Phone field
 * (a disabled field takes nothing from a fill), and Save details refuses a form with something wrong and names each
 * field, in words and by a dashed rose border. A live region says each step, and a key under the form names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `autofill--form`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its toolbar, its form and its key.
 *
 * @example
 * ```tsx
 * <ContactForm />
 * ```
 */
export default function ContactForm(): ReactElement {
  const [state, dispatch] = useReducer(formReducer, undefined, initialFormState)
  const givenNameRef = useRef<HTMLInputElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  // While the menu is open a press anywhere outside the Given name field closes it
  useEffect(() => {
    // A menu that is shut has no press to watch
    if (!state.isSuggestionOpen) {
      return undefined
    }
    const closeOnOutsidePress = (event: PointerEvent): void => {
      // A press on the field or on the menu is not outside
      if (
        event.target instanceof Element &&
        event.target.closest('[data-field="given-name"]') !== null
      ) {
        return
      }
      dispatch({ type: 'dismiss' })
    }
    document.addEventListener('pointerdown', closeOnOutsidePress)
    return (): void => {
      document.removeEventListener('pointerdown', closeOnOutsidePress)
    }
  }, [state.isSuggestionOpen])

  const fillAndKeepFocus = (): void => {
    // The menu is gone from the page before the focus goes back to the field it stood under
    flushSync(() => {
      dispatch({ type: 'fill' })
    })
    givenNameRef.current?.focus()
  }

  const change = (id: FieldId, value: string): void => {
    dispatch({ type: 'input', id, value })
  }

  const watchFocus = (event: FocusEvent<HTMLDivElement>): void => {
    const arrivedFromInside =
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    // The menu opens when the focus comes to the field from elsewhere, not when it comes back from the menu
    if (event.target === givenNameRef.current && !arrivedFromInside) {
      dispatch({ type: 'offer' })
    }
  }

  const watchBlur = (event: FocusEvent<HTMLDivElement>): void => {
    // The menu stays while the focus is in the field or the menu, and goes when it moves to another control
    if (
      event.relatedTarget instanceof Node &&
      !event.currentTarget.contains(event.relatedTarget)
    ) {
      dispatch({ type: 'dismiss' })
    }
  }

  const watchKeys = (event: KeyboardEvent<HTMLDivElement>): void => {
    const action = menuKeyActionOf(
      event.key,
      state.isSuggestionOpen,
      event.target === givenNameRef.current,
      isFormEmpty(state),
    )
    // Only the keys the menu uses are taken
    if (action === null) {
      return
    }
    event.preventDefault()
    // Each action of the menu's keys
    if (action === 'offer') {
      dispatch({ type: 'offer' })
    } else if (action === 'enter-menu') {
      menuButtonRef.current?.focus()
    } else {
      dispatch({ type: 'dismiss' })
      givenNameRef.current?.focus()
    }
  }

  const save = (event: SubmitEvent<HTMLFormElement>): void => {
    // The page keeps the form: nothing is sent and nothing reloads
    event.preventDefault()
    dispatch({ type: 'submit' })
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Delivery contact
          </h1>
          <p data-specimen-intro className="text-sm leading-5 text-neutral-300">
            A pretend checkout form. Each field carries a real{' '}
            <code className={INLINE_CODE_CLASS}>autocomplete</code> token,
            written under its label. Nothing is saved or sent.
          </p>
        </header>
        <div className="min-h-32 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-24">
          <p className="text-xs text-neutral-300">
            State:{' '}
            <strong
              className="font-semibold text-neutral-50"
              data-autofill-phase=""
            >
              {phaseNameOf(state)}
            </strong>
          </p>
          <p className="mt-1 text-sm text-neutral-100" role="status">
            {state.message}
          </p>
        </div>
        <div className={TOOLBAR_CLASS}>
          <button
            className={FILL_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'fill' })
            }}
            type="button"
          >
            Fill from saved details (simulated)
          </button>
          <button
            className={TOOLBAR_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'clear' })
            }}
            type="button"
          >
            Clear all
          </button>
          <button
            aria-pressed={state.isPhoneDisabled}
            className={TOOLBAR_BUTTON_CLASS}
            data-pressed={state.isPhoneDisabled ? '' : undefined}
            onClick={() => {
              dispatch({
                type: 'phone-disabled',
                isDisabled: !state.isPhoneDisabled,
              })
            }}
            type="button"
          >
            Disable the phone field
            <span
              aria-hidden="true"
              className="inline-block w-5 text-center text-xs text-neutral-300"
            >
              {state.isPhoneDisabled ? 'On' : 'Off'}
            </span>
          </button>
        </div>
        <form className={FORM_CLASS} noValidate onSubmit={save}>
          {FIELDS.map((spec) => {
            const isGivenName = spec.id === 'given-name'
            const row = (
              <FieldRow
                anchorHandlers={
                  isGivenName
                    ? {
                        onBlur: watchBlur,
                        onFocus: watchFocus,
                        onKeyDown: watchKeys,
                      }
                    : undefined
                }
                controlRef={isGivenName ? givenNameRef : undefined}
                error={state.errors[spec.id]}
                field={state.fields[spec.id]}
                isDisabled={isFieldDisabled(state, spec.id)}
                key={spec.id}
                onChange={change}
                spec={spec}
              >
                {isGivenName && state.isSuggestionOpen ? (
                  <SavedSuggestion
                    buttonRef={menuButtonRef}
                    onPick={fillAndKeepFocus}
                  />
                ) : null}
              </FieldRow>
            )
            // The street address is a text area and takes both columns
            return spec.id === 'street-address' ? (
              <div className={WIDE_ROW_CLASS} key={spec.id}>
                {row}
              </div>
            ) : (
              row
            )
          })}
          <div className={ACTIONS_CLASS}>
            <button className={SAVE_BUTTON_CLASS} type="submit">
              Save details
            </button>
            {phaseOf(state) === 'saved' ? (
              <p className={SAVED_NOTE_CLASS}>
                Saved. Nothing was sent: this is a pretend form.
              </p>
            ) : null}
          </div>
        </form>
        <StateKey />
      </div>
    </AppScreen>
  )
}
