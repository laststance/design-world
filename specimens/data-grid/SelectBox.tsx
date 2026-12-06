import { useEffect, useRef } from 'react'
import type { ChangeEvent, ReactElement, ReactNode } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import { BOX_CLASS, BOX_INPUT_CLASS } from './class-names.ts'
import { focusCellOf } from './grid-dom.ts'

/** What {@link SelectBox} draws. */
interface SelectBoxProps {
  /** Whether the box is checked. */
  readonly isChecked: boolean
  /** Whether the box is mixed: some of the rows it stands for are selected, and not all. */
  readonly isMixed?: boolean
  /** The box's name for a screen reader, such as "Select Brass hinge". */
  readonly label: string
  /** Called with whether Shift was held when the box was pressed. */
  readonly onToggle: (isRange: boolean) => void
}

/**
 * Tells whether the press that changed a check box held Shift. React makes a check box's change from the click, so the
 * event carries the click's modifiers.
 *
 * @param event - The change event of the check box.
 * @returns Whether Shift was down.
 */
function isShiftPress(event: ChangeEvent<HTMLInputElement>): boolean {
  return event.nativeEvent instanceof MouseEvent && event.nativeEvent.shiftKey
}

/**
 * Gives the mark drawn in the box.
 *
 * @param isChecked - Whether the box is checked.
 * @param isMixed - Whether the box is mixed.
 * @returns A dash for mixed, a tick for checked, and nothing for the others.
 */
function markOf(isChecked: boolean, isMixed: boolean): ReactNode {
  // A mixed box says so with a dash, whatever its checked state
  if (isMixed) {
    return '–'
  }
  return isChecked ? <CheckIcon className="size-3.5" /> : ''
}

/**
 * A check box in a cell: the real input is invisible and lies over the whole cell, so that the cell is the target of a
 * finger, and a box is drawn under it. The input never keeps the focus: it hands it to its cell at once, so that the grid
 * stays one Tab stop and the arrow keys keep working after a click on the box.
 *
 * The selection cell of every row and the header's select-all cell draw it.
 *
 * @param props - Whether the box is checked or mixed, its name, and what a press does.
 * @returns The input and the box drawn for it.
 *
 * @example
 * ```tsx
 * <SelectBox isChecked={false} label="Select Brass hinge" onToggle={(isRange) => select(isRange)} />
 * ```
 */
export function SelectBox({
  isChecked,
  isMixed = false,
  label,
  onToggle,
}: SelectBoxProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null)
  // The mixed look is a property of the element and has no attribute to render
  useEffect(() => {
    // The input is there once the box is drawn
    if (inputRef.current !== null) {
      inputRef.current.indeterminate = isMixed
    }
  }, [isMixed])
  return (
    <>
      <input
        aria-label={label}
        checked={isChecked}
        className={BOX_INPUT_CLASS}
        onChange={(event): void => {
          onToggle(isShiftPress(event))
        }}
        onFocus={(event): void => {
          focusCellOf(event.currentTarget)
        }}
        ref={inputRef}
        tabIndex={-1}
        type="checkbox"
      />
      <span
        aria-hidden="true"
        className={BOX_CLASS}
        data-checked={isChecked && !isMixed ? '' : undefined}
        data-mixed={isMixed ? '' : undefined}
      >
        {markOf(isChecked, isMixed)}
      </span>
    </>
  )
}
