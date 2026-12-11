import { useLayoutEffect, useReducer, useRef } from 'react'
import type { FocusEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  ATTRIBUTE_CODE_CLASS,
  DEVICE_CLASS,
  FIELDS_CLASS,
  HIDE_BUTTON_CLASS,
  KEYBOARD_BAR_CLASS,
  KEYBOARD_BAR_TEXT_CLASS,
  KEYBOARD_PLACEHOLDER_CLASS,
  KEYBOARD_ZONE_CLASS,
  LAST_KEY_CLASS,
  SIZE_NOTE_CLASS,
} from './class-names.ts'
import { whenFacesAreIn } from './faces-in.ts'
import { FieldRow } from './FieldRow.tsx'
import { FIELDS, fieldOf, layoutFor } from './keyboard-layouts.ts'
import type { FieldId, Key } from './keyboard-layouts.ts'
import { KeyboardPad } from './KeyboardPad.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { scrollDeltaToClearKeyboard } from './scroll-delta.ts'
import {
  initialTypingState,
  returnOutcome,
  typingReducer,
} from './typing-model.ts'

/**
 * Virtual keyboard, Contact card: a made-up on-screen keyboard that types into the fields of a contact card. Each field is
 * real and carries a real `inputmode` and `enterkeyhint`, which are shown under it; focusing a field raises the keyboard
 * its kind asks for (letters, an email or web address layout, a number pad, a phone pad), with a return key that says
 * what the field's enterkeyhint says. The keys have a shift key (off, once, caps lock), delete, a numbers layer and a
 * symbols layer, and the key under a finger is magnified above it. A mouse or a finger on a key does not take the focus
 * from the field. The keys are one Tab stop with arrow-key movement, and a physical keyboard types into the field as it
 * does anywhere. Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `virtual-keyboard--contact-card`.
 * The state it starts in is the keyboard's: `open` has it raised with the number pad for the PIN field, `closed` has it
 * put away.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the card, the keyboard, the status lines and the key of states.
 *
 * @example
 * ```tsx
 * <OnScreenKeyboard initialState="open" />
 * ```
 */
export default function OnScreenKeyboard({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    typingReducer,
    initialState === 'open',
    initialTypingState,
  )
  // The real fields, so that a key can read where the caret is and put it back after an edit
  const inputs = useRef(
    new Map<FieldId, HTMLInputElement | HTMLTextAreaElement>(),
  )
  // The zone of the keyboard, which sticks to the foot of the scroller while it is raised
  const zoneRef = useRef<HTMLElement>(null)
  // Set while the specimen puts the focus back in a field itself, so that the focus does not raise the keyboard again
  const isRestoringFocus = useRef(false)
  const activeField =
    state.activeField === null ? null : fieldOf(state.activeField)
  const text = activeField === null ? '' : state.values[activeField.id]
  const layout =
    activeField === null
      ? null
      : layoutFor({
          inputMode: activeField.inputMode,
          layer: state.layer,
          shift: state.shift,
          enterKeyHint: activeField.enterKeyHint,
          hasText: text.trim() !== '',
        })

  // The keyboard sticks to the foot of the screen, as a device's does, and lies over the fields behind it: a field that it
  // covers is scrolled out from behind it, and a field in view stays where it is, under the pointer that pressed it
  useLayoutEffect(() => {
    const zone = zoneRef.current
    const scroller = zone?.closest('main')
    const field =
      state.activeField === null
        ? undefined
        : inputs.current.get(state.activeField)
    // Nothing is raised, or the zone is not on the page
    if (!field || !zone || !scroller) {
      return undefined
    }
    // A raise that has been put away, or another that has taken its place, is no longer this one's to scroll for
    let isCurrent = true
    // The page's own faces are in before the field is measured: with the machine's face in their place the card above the
    // keys is a pixel or more higher or lower, and the scroll came out differently on each machine
    void whenFacesAreIn(document).then(() => {
      // The raise ended while the faces were on their way
      if (!isCurrent) {
        return
      }
      scroller.scrollTop += scrollDeltaToClearKeyboard(
        field.getBoundingClientRect().bottom,
        zone.getBoundingClientRect().top,
      )
    })
    return (): void => {
      isCurrent = false
    }
  }, [state.activeField])

  // After an edit by a key the caret goes where the edit left it, as it does in a field typed in by hand
  useLayoutEffect(() => {
    const { caret } = state
    // Nothing has been edited by a key yet
    if (caret === null) {
      return
    }
    inputs.current
      .get(caret.field)
      ?.setSelectionRange(caret.position, caret.position)
  }, [state.caret])

  /**
   * Puts the keyboard away and puts the focus back in the field it was raised for, so that a reader at the keyboard
   * keeps their place after the keys have gone.
   *
   * @param fieldId - The field the keyboard was raised for.
   */
  const putAway = (fieldId: FieldId): void => {
    const input = inputs.current.get(fieldId)
    // The focus is back in the field without raising the keyboard again, and with no scroll: the field stands above the
    // keys, and the browser's scroll to it moved the card 92 to 459px under the pointer (#657)
    if (input !== undefined && document.activeElement !== input) {
      isRestoringFocus.current = true
      input.focus({ preventScroll: true })
    }
    dispatch({ type: 'hide' })
  }

  const press = (key: Key): void => {
    // Keys are drawn only while the keyboard is raised
    if (activeField === null) {
      return
    }
    const input = inputs.current.get(activeField.id)
    const selection = {
      start: input?.selectionStart ?? text.length,
      end: input?.selectionEnd ?? text.length,
    }
    dispatch({ type: 'press', key, selection })
    // A return key that says next moves to the next field, which raises its own keyboard when it takes the focus
    if (key.action.type === 'return') {
      const outcome = returnOutcome(activeField, text)
      // Next takes the focus to the field after this one, where it stands
      if (outcome.kind === 'next') {
        inputs.current.get(outcome.nextField)?.focus({ preventScroll: true })
      }
      // A done key puts the keys away, and the reader keeps their place
      if (outcome.kind === 'hide') {
        putAway(activeField.id)
      }
    }
  }

  const raise = (fieldId: FieldId): void => {
    // The specimen put the focus back itself: the keyboard stays away
    if (isRestoringFocus.current) {
      isRestoringFocus.current = false
      return
    }
    dispatch({ type: 'raise', field: fieldId })
  }

  const handleBlur = (event: FocusEvent<HTMLDivElement>): void => {
    const next = event.relatedTarget
    // The focus left the card and its keyboard: the keyboard is put away, as a device does
    if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
      dispatch({ type: 'hide' })
    }
  }

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Focus a field and the keyboard it asks for rises below it: letters, an email or web address layout, a number pad or a phone pad. Press the keys with a mouse or a finger, or Tab to them and use the arrow keys, Enter and Space. A physical keyboard types into the field as usual. A real phone also raises its own keyboard for these same fields. Nothing is saved or sent."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Contact card"
      >
        <div
          className={DEVICE_CLASS}
          data-own-shape="a phone device frame's own rounded corner"
          onBlur={handleBlur}
        >
          <div className={FIELDS_CLASS}>
            {FIELDS.map((field, index) => (
              <FieldRow
                field={field}
                isRaised={state.activeField === field.id}
                isStart={index === 0}
                key={field.id}
                onChangeText={(value) => {
                  dispatch({ type: 'change', field: field.id, value })
                }}
                onRaise={() => {
                  raise(field.id)
                }}
                register={(element) => {
                  // The map holds the fields that are on the page
                  if (element === null) {
                    inputs.current.delete(field.id)
                  } else {
                    inputs.current.set(field.id, element)
                  }
                }}
                value={state.values[field.id]}
              />
            ))}
          </div>
          <section
            aria-label="On-screen keyboard"
            className={KEYBOARD_ZONE_CLASS}
            data-raised={activeField === null ? undefined : ''}
            ref={zoneRef}
          >
            {activeField === null || layout === null ? (
              <p className={KEYBOARD_PLACEHOLDER_CLASS}>
                Keyboard hidden. Focus a field to raise it.
              </p>
            ) : (
              <>
                <div className={KEYBOARD_BAR_CLASS}>
                  <p className={KEYBOARD_BAR_TEXT_CLASS}>
                    For {activeField.label},{' '}
                    <code className={ATTRIBUTE_CODE_CLASS}>
                      inputmode=&quot;{activeField.inputMode}&quot;
                    </code>
                  </p>
                  <button
                    className={HIDE_BUTTON_CLASS}
                    onClick={() => {
                      putAway(activeField.id)
                    }}
                    // The press must not take the focus from the field: a browser that gives a button no focus on a
                    // press would blur the field with nothing to go to, and the card would put the keys away
                    // before the click lands
                    onMouseDown={(event) => {
                      event.preventDefault()
                    }}
                    type="button"
                  >
                    Hide keyboard
                  </button>
                </div>
                <KeyboardPad layout={layout} onPress={press} />
              </>
            )}
          </section>
        </div>
        <p className={SIZE_NOTE_CLASS}>
          Smallest honest size: on a 390&nbsp;px phone ten letter keys share
          about 324&nbsp;px, so a letter key is about 32&nbsp;px wide and
          48&nbsp;px tall, under the 44&nbsp;px of a lone button. The keys
          touch, so no press falls between two of them, and the key under a
          finger is magnified above it. The number pad and the phone pad have
          keys more than 90&nbsp;px wide.
        </p>
        <p className={LAST_KEY_CLASS}>
          <span className={STATUS_LABEL_CLASS}>Last key: </span>
          {state.lastKey ?? 'none yet'}
        </p>
        <p
          className={STATUS_LINE_CLASS}
          data-open-by-design="the entry is the raised keyboard itself: the page arrives with a field focused and the keyboard up"
          role="status"
        >
          <span className={STATUS_LABEL_CLASS}>Status: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
