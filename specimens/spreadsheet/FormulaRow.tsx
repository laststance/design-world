import { Input } from '@base-ui/react/input'
import { useState } from 'react'
import type { FocusEvent, KeyboardEvent, ReactElement } from 'react'

import {
  FORMULA_BAR_CLASS,
  FORMULA_LABEL_CLASS,
  FORMULA_ROW_CLASS,
  NAME_BOX_CLASS,
} from './class-names.ts'

/** What {@link NameBox} needs. */
interface NameBoxProps {
  /** The address of the selection, which the box shows when nothing is typed. */
  readonly label: string
  /** Called with what was typed when Enter is pressed. */
  readonly onGoTo: (text: string) => void
}

/**
 * The name box: it shows the address of the selection (`B2`, or `B2:D4` for a block), and takes a cell or a block typed
 * into it. Enter goes there; leaving the box or pressing Escape puts the address back.
 *
 * {@link FormulaRow} draws it left of the formula bar.
 *
 * @param props - The address to show and what to do with a typed one.
 * @returns The box.
 *
 * @example
 * ```tsx
 * <NameBox label="B2:D4" onGoTo={goTo} />
 * ```
 */
function NameBox({ label, onGoTo }: NameBoxProps): ReactElement {
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <Input
      aria-label="Name box"
      autoCapitalize="characters"
      autoComplete="off"
      className={NAME_BOX_CLASS}
      data-name-box=""
      onBlur={() => {
        setTyped(null)
      }}
      onFocus={(event: FocusEvent<HTMLInputElement>) => {
        event.currentTarget.select()
      }}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        // Enter goes to what was typed; Escape puts the address back
        if (event.key === 'Enter') {
          event.preventDefault()
          onGoTo(typed ?? label)
          setTyped(null)
        } else if (event.key === 'Escape') {
          setTyped(null)
        }
      }}
      onValueChange={setTyped}
      spellCheck={false}
      value={typed ?? label}
    />
  )
}

/** What {@link FormulaRow} needs. */
interface FormulaRowProps {
  /** The address of the selection. */
  readonly label: string
  /** What the formula bar shows: what the active cell holds, or the draft while it is edited. */
  readonly text: string
  /** Whether the active cell is being edited, which the bar's look shows. */
  readonly isEditing: boolean
  /** Called with what was typed into the name box when Enter is pressed. */
  readonly onGoTo: (text: string) => void
  /** Called with the whole text on each change of the formula bar. */
  readonly onChange: (text: string) => void
  /** Called on each key press inside the formula bar. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  /** Called when the focus leaves the formula bar. */
  readonly onBlur: (event: FocusEvent<HTMLInputElement>) => void
}

/**
 * The row above the grid: the name box and the formula bar. The bar shows what the active cell holds as typed, so a
 * formula shows as a formula and not as its result, and typing into it edits that cell.
 *
 * The specimen draws it between its buttons and the grid.
 *
 * @param props - The address, the bar's text and the handlers.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <FormulaRow isEditing={false} label="E2" onBlur={stop} onChange={set} onGoTo={goTo} onKeyDown={keys} text="=SUM(B2:D2)" />
 * ```
 */
export function FormulaRow({
  label,
  text,
  isEditing,
  onGoTo,
  onChange,
  onKeyDown,
  onBlur,
}: FormulaRowProps): ReactElement {
  return (
    <div className={FORMULA_ROW_CLASS}>
      <NameBox label={label} onGoTo={onGoTo} />
      <span aria-hidden="true" className={FORMULA_LABEL_CLASS}>
        fx
      </span>
      <Input
        aria-label="Formula bar"
        autoCapitalize="off"
        autoComplete="off"
        className={FORMULA_BAR_CLASS}
        data-editing={isEditing ? '' : undefined}
        data-formula-bar=""
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        onValueChange={onChange}
        spellCheck={false}
        value={text}
      />
    </div>
  )
}
