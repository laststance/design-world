import type { ReactElement } from 'react'

import {
  KEYPAD_CLASS,
  KEY_CLASS,
  WORD_KEY_CLASS,
} from './credential-class-names.ts'
import type { KeypadKey } from './credential-model.ts'

/** The digits in the order a phone's keypad stands: three to a row, 0 in the middle of the last row. */
const DIGIT_KEYS: readonly KeypadKey[] = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
]

/** What {@link Keypad} draws. */
interface KeypadProps {
  /** The id of the keypad's panel, which its opening button points to. */
  readonly id: string
  /** The words that name the panel for assistive technology: whose keypad it is. */
  readonly label: string
  /** Called with the key pressed. */
  readonly onKey: (key: KeypadKey) => void
  /** Called when the reader presses the keypad's own Close. */
  readonly onClose: () => void
}

/**
 * The on-page keypad of a credential block: twelve keys, the ten digits, Delete and Close. It types into the box that
 * opened it, so that a reader can enter digits without the device's keyboard.
 *
 * The credential blocks specimen draws one under the box whose keypad button was pressed.
 *
 * @param props - The panel's id and name, and what a key and Close do.
 * @returns The keypad.
 *
 * @example
 * ```tsx
 * <Keypad id="keypad" label="Keypad for account number" onClose={close} onKey={press} />
 * ```
 */
export function Keypad({
  id,
  label,
  onKey,
  onClose,
}: KeypadProps): ReactElement {
  return (
    <div aria-label={label} className={KEYPAD_CLASS} id={id} role="group">
      {DIGIT_KEYS.map((key) => (
        <button
          aria-label={`Digit ${key}`}
          className={KEY_CLASS}
          key={key}
          onClick={() => {
            onKey(key)
          }}
          type="button"
        >
          {key}
        </button>
      ))}
      <button
        className={WORD_KEY_CLASS}
        onClick={() => {
          onKey('delete')
        }}
        type="button"
      >
        Delete
      </button>
      <button
        aria-label="Digit 0"
        className={KEY_CLASS}
        onClick={() => {
          onKey('0')
        }}
        type="button"
      >
        0
      </button>
      <button className={WORD_KEY_CLASS} onClick={onClose} type="button">
        Close
      </button>
    </div>
  )
}
