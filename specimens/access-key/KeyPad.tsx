import { useRef } from 'react'
import type { ActionDispatch, ReactElement } from 'react'

import { changeAndFocusInPlace } from '../shared/focus-in-place.ts'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
} from '../shared/transport-class-names.ts'

import { KEYPAD_CLASS } from './class-names.ts'
import { keyPadLetters } from './mnemonic-model.ts'
import type { MnemonicAction, MnemonicState } from './mnemonic-model.ts'

/** What {@link KeyPad} draws. */
interface KeyPadProps {
  /** The editor's state: which menu is open and whether the on-screen Alt is held. */
  readonly state: MnemonicState
  /** Sends a press to the editor's reducer. */
  readonly dispatch: ActionDispatch<[action: MnemonicAction]>
}

/**
 * The on-screen keys: Alt (which stays held for the next letter, as a sticky key does), the letters that reach something
 * in what is open now and one that reaches nothing, Escape and Reset. They give a mouse or a finger the same keys that
 * the physical keyboard has, with no other way into the demonstration. A letter that runs an item closes its menu, and
 * the pad then offers the menus' letters: the pressed key is gone, and the key now in its place takes the focus.
 *
 * The specimen draws it under the key strip.
 *
 * @param props - The editor's state and its dispatch.
 * @returns The row of keys.
 *
 * @example
 * ```tsx
 * <KeyPad dispatch={dispatch} state={state} />
 * ```
 */
export function KeyPad({ state, dispatch }: KeyPadProps): ReactElement {
  const buttonClass = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`
  const padRef = useRef<HTMLDivElement>(null)
  return (
    <section aria-labelledby="keys-heading" className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-neutral-50" id="keys-heading">
        On-screen keys
      </h2>
      <div className={KEYPAD_CLASS} ref={padRef}>
        <button
          aria-pressed={state.isAltLatched}
          className={buttonClass}
          data-pressed={state.isAltLatched ? '' : undefined}
          onClick={() => {
            dispatch({ type: 'toggle-alt' })
          }}
          type="button"
        >
          Alt
        </button>
        <button
          className={buttonClass}
          onClick={() => {
            dispatch({ type: 'escape' })
          }}
          type="button"
        >
          Esc
        </button>
        <button
          className={buttonClass}
          onClick={() => {
            dispatch({ type: 'reset' })
          }}
          type="button"
        >
          Reset
        </button>
        {keyPadLetters(state.openMenu).map((letter) => (
          <button
            aria-label={`Key ${letter.toUpperCase()}`}
            className={`${buttonClass} min-w-11`}
            key={letter}
            onClick={(event) => {
              changeAndFocusInPlace(event.currentTarget, padRef.current, () => {
                dispatch({ type: 'key', letter, hasModifier: false })
              })
            }}
            type="button"
          >
            {letter.toUpperCase()}
          </button>
        ))}
      </div>
    </section>
  )
}
