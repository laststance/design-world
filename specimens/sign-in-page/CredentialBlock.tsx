import { Field } from '@base-ui/react/field'
import { useRef } from 'react'
import type { ReactElement, Ref } from 'react'
import { flushSync } from 'react-dom'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { handFocus } from '../shared/hand-focus.ts'
import { ReservedLines } from '../shared/ReservedLines.tsx'

import {
  BADGE_CLASS,
  BLOCK_CLASS,
  BLOCK_LABEL_CLASS,
  BOX_CLASS,
  BOX_ROW_CLASS,
  KEYPAD_BUTTON_CLASS,
  KEYPAD_SLOT_CLASS,
  PASSWORD_BOX_CLASS,
  RULES_CLASS,
  SHOW_BUTTON_CLASS,
} from './credential-class-names.ts'
import { EyeIcon, EyeOffIcon } from './credential-icons.tsx'
import { BLOCKS, KEYPAD_FIELDS } from './credential-model.ts'
import type { CredentialField, KeypadKey } from './credential-model.ts'
import { Keypad } from './Keypad.tsx'

/** The browser's `autocomplete` token of each box, so that a password manager knows what to fill. */
const AUTOCOMPLETE: Readonly<Record<CredentialField, string>> = {
  branch: 'off',
  account: 'username',
  password: 'current-password',
}

/** What {@link RevealControl} draws. */
interface RevealControlProps {
  /** Whether the password shows its letters now. */
  readonly isRevealed: boolean
  /** Called when the reader presses the control. */
  readonly onReveal: () => void
}

/**
 * The Show or Hide control inside the password box: an eye and the word, 44 px high in a box of 48. Its accessible name
 * holds the words it shows and one more ("Show password"), so that voice control can say what it sees.
 *
 * The password block draws it at the end of the box.
 *
 * @param props - Whether the password shows, and what a press does.
 * @returns The control.
 *
 * @example
 * ```tsx
 * <RevealControl isRevealed={false} onReveal={toggle} />
 * ```
 */
function RevealControl({
  isRevealed,
  onReveal,
}: RevealControlProps): ReactElement {
  return (
    <button className={SHOW_BUTTON_CLASS} onClick={onReveal} type="button">
      {isRevealed ? <EyeOffIcon /> : <EyeIcon />}
      <span>
        {isRevealed ? 'Hide' : 'Show'}
        <span className="sr-only"> password</span>
      </span>
    </button>
  )
}

/** What {@link KeypadSection} draws. */
interface KeypadSectionProps {
  /** The box the keypad belongs to. */
  readonly field: CredentialField
  /** Whether the keypad is open. */
  readonly isOpen: boolean
  /** Called when the reader presses the keypad button. */
  readonly onToggle: () => void
  /** Called with each key of the keypad. */
  readonly onKey: (key: KeypadKey) => void
  /** Called when the keypad's own Close is pressed. */
  readonly onClose: () => void
}

/**
 * The outlined button that opens a block's on-page keypad, and the keypad under it while it is open. The button says
 * with `aria-expanded` whether the panel is there.
 *
 * The account and password blocks draw it under their boxes.
 *
 * @param props - The box, whether the keypad is open, and what each control does.
 * @returns The button and, while open, the keypad.
 *
 * @example
 * ```tsx
 * <KeypadSection field="account" isOpen={false} onClose={close} onKey={press} onToggle={toggle} />
 * ```
 */
function KeypadSection({
  field,
  isOpen,
  onToggle,
  onKey,
  onClose,
}: KeypadSectionProps): ReactElement {
  const toggleRef = useRef<HTMLButtonElement>(null)
  return (
    <div
      className={KEYPAD_SLOT_CLASS}
      onBlur={(event) => {
        // The focus left the button and the keypad for another control: the keypad lies over it, so it folds away
        if (
          isOpen &&
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          onClose()
        }
      }}
    >
      <button
        aria-controls={`keypad-${field}`}
        aria-expanded={isOpen}
        className={KEYPAD_BUTTON_CLASS}
        onClick={onToggle}
        ref={toggleRef}
        type="button"
      >
        On-page keypad
      </button>
      {isOpen ? (
        <Keypad
          id={`keypad-${field}`}
          label={`Keypad for ${BLOCKS[field].label.toLowerCase()}`}
          onClose={() => {
            flushSync(onClose)
            // The keypad's Close goes with the keypad: the button that opened it takes the focus where it stands, which
            // fell to the page body (DESIGN.md, "Focus never falls to the page body"; #657)
            handFocus(toggleRef.current, { preventScroll: true })
          }}
          onKey={onKey}
        />
      ) : null}
    </div>
  )
}

/** What {@link CredentialBlock} draws. */
interface CredentialBlockProps {
  /** The box this block holds. */
  readonly field: CredentialField
  /** What the box holds. */
  readonly value: string
  /** Whether the box is wrong and shows its error. */
  readonly isWrong: boolean
  /** Whether the password shows its letters; it matters for the password block only. */
  readonly isRevealed: boolean
  /** Whether the keypad of this block is open. */
  readonly isKeypadOpen: boolean
  /** Called with the new text on each change of the box. */
  readonly onValueChange: (value: string) => void
  /** Called when the reader presses Show or Hide. */
  readonly onReveal: () => void
  /** Called when the reader presses the keypad button. */
  readonly onKeypad: () => void
  /** Called with each key of the keypad. */
  readonly onKey: (key: KeypadKey) => void
  /** Called when the keypad's own Close is pressed. */
  readonly onCloseKeypad: () => void
  /** Keeps the box, so that the page can put the focus on a wrong one. */
  readonly boxRef: Ref<HTMLInputElement>
}

/**
 * One ruled block of the sign-in: the label with its Required badge, the rules above the box, the box, an error under
 * it, and for the account and password boxes the button that opens an on-page keypad. The password block has its Show
 * control inside the box.
 *
 * The credential blocks specimen draws one for each box.
 *
 * @param props - The box, its value, its state and what each control does.
 * @returns The block.
 *
 * @example
 * ```tsx
 * <CredentialBlock field="branch" isWrong={false} value="" {...handlers} />
 * ```
 */
export function CredentialBlock({
  field,
  value,
  isWrong,
  isRevealed,
  isKeypadOpen,
  onValueChange,
  onReveal,
  onKeypad,
  onKey,
  onCloseKeypad,
  boxRef,
}: CredentialBlockProps): ReactElement {
  const words = BLOCKS[field]
  const isPassword = field === 'password'
  return (
    <div className={BLOCK_CLASS}>
      <Field.Root invalid={isWrong} name={field}>
        <Field.Label className={BLOCK_LABEL_CLASS}>
          {words.label}
          <span className={BADGE_CLASS}>Required</span>
        </Field.Label>
        <Field.Description className={RULES_CLASS}>
          {words.rules.map((rule) => (
            <span className="block" key={rule}>
              {rule}
            </span>
          ))}
        </Field.Description>
        <div className={BOX_ROW_CLASS}>
          <Field.Control
            autoComplete={AUTOCOMPLETE[field]}
            className={isPassword ? PASSWORD_BOX_CLASS : BOX_CLASS}
            data-specimen-start={field === 'branch' ? '' : undefined}
            inputMode={isPassword ? 'text' : 'numeric'}
            maxLength={words.maxLength}
            onValueChange={onValueChange}
            ref={boxRef}
            type={isPassword && !isRevealed ? 'password' : 'text'}
            value={value}
          />
          {/* Only the password box has a show control inside it */}
          {isPassword ? (
            <RevealControl isRevealed={isRevealed} onReveal={onReveal} />
          ) : null}
        </div>
        {/* The error's line is held from the start, so that a Sign in that shows it and a fill that takes it away move
            nothing below the box: the sample fill lifted the page 20px under the pointer (#657) */}
        <ReservedLines lines={[[`Error: ${words.error}`]]}>
          <Field.Error className={FIELD_ERROR_CLASS} match={isWrong}>
            <ErrorIcon className={ERROR_ICON_CLASS} />
            <span>Error: {words.error}</span>
          </Field.Error>
        </ReservedLines>
      </Field.Root>
      {/* The keypad button stands under the boxes that have a keypad */}
      {KEYPAD_FIELDS.includes(field) ? (
        <KeypadSection
          field={field}
          isOpen={isKeypadOpen}
          onClose={onCloseKeypad}
          onKey={onKey}
          onToggle={onKeypad}
        />
      ) : null}
    </div>
  )
}
