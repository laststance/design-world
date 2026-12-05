import { useId } from 'react'
import type { Dispatch, KeyboardEvent, ReactElement } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import { HEX_ERROR_CLASS, HEX_INPUT_CLASS } from './class-names.ts'
import type { HexField as HexFieldState, PickerAction } from './picker-model.ts'

/** What {@link HexField} draws. */
interface HexFieldProps {
  /** The colour as hex text, which the field shows while it follows the colour and the copy button copies. */
  readonly hex: string
  /** What the field holds: following the colour, a draft being typed, or a text that is no colour. */
  readonly field: HexFieldState
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<PickerAction>
}

/**
 * The hex box and the copy button. The box follows the colour until the reader types; Enter or a click elsewhere then
 * commits the text, and a text that is no colour is marked invalid (`aria-invalid`, a rose edge and a sentence under
 * the box that says what is wrong), the colour stays as it was, and Escape puts the box back on the colour. The copy
 * button writes the hex to the clipboard and says whether it could.
 *
 * The picker specimen draws it once, beside the preview.
 *
 * @param props - The hex, what the field holds and the dispatch.
 * @returns The box, its sentence when it is invalid, and the button.
 *
 * @example
 * ```tsx
 * <HexField dispatch={dispatch} field={state.hexField} hex="#2f7ed8" />
 * ```
 */
export function HexField({
  hex,
  field,
  dispatch,
}: HexFieldProps): ReactElement {
  const errorId = useId()
  const isInvalid = field.kind === 'invalid'

  const pressKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Enter commits the text, as it does in any field
    if (event.key === 'Enter') {
      dispatch({ type: 'commit-hex' })
      return
    }
    // Escape puts a text that is being typed away, and leaves a field that follows the colour alone
    if (isEscapeOfPage(event.nativeEvent) && field.kind !== 'synced') {
      dispatch({ type: 'revert-hex' })
    }
  }

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(hex)
      dispatch({ type: 'copied' })
    } catch {
      // A page that may not use the clipboard, or a browser without it, says so
      dispatch({ type: 'copy-failed' })
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input
          aria-describedby={isInvalid ? errorId : undefined}
          aria-invalid={isInvalid}
          aria-label="Hex value"
          autoCapitalize="off"
          autoComplete="off"
          className={HEX_INPUT_CLASS}
          onBlur={() => {
            dispatch({ type: 'commit-hex' })
          }}
          onChange={(event) => {
            dispatch({ type: 'type-hex', text: event.currentTarget.value })
          }}
          onKeyDown={pressKey}
          spellCheck={false}
          type="text"
          value={field.kind === 'synced' ? hex : field.text}
        />
        <button
          aria-label={`Copy ${hex}`}
          className={QUIET_BUTTON_CLASS}
          onClick={() => {
            void copy()
          }}
          type="button"
        >
          Copy
        </button>
      </div>
      {isInvalid ? (
        <p className={HEX_ERROR_CLASS} id={errorId}>
          <span aria-hidden="true" className="font-bold">
            !
          </span>
          Use 3 or 6 hex digits, such as #3a7bd5. Escape puts the colour back.
        </p>
      ) : null}
    </div>
  )
}
