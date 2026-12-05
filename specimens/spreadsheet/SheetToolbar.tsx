import { Button } from '@base-ui/react/button'
import { Toggle } from '@base-ui/react/toggle'
import type { ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import { RANGE_BUTTON_ON_CLASS, TOOLBAR_CLASS } from './class-names.ts'

/** What {@link SheetToolbar} needs. */
interface SheetToolbarProps {
  /** Whether Select range is on. */
  readonly isRangeMode: boolean
  /** Called when Select range is pressed. */
  readonly onRangeModeChange: (isOn: boolean) => void
  /** Called when Copy is pressed. */
  readonly onCopy: () => void
  /** Called when Paste is pressed. */
  readonly onPaste: () => void
}

/**
 * The buttons above the grid, for a reader with no keyboard: Select range makes a tap or a drag extend the selection
 * from the active cell, and Copy and Paste do what Control or Command with C and V do. Each is 44 px tall on a device
 * with a touch screen.
 *
 * The specimen draws it above the formula bar.
 *
 * @param props - Whether Select range is on and what each button does.
 * @returns The row of buttons.
 *
 * @example
 * ```tsx
 * <SheetToolbar isRangeMode={false} onCopy={copy} onPaste={paste} onRangeModeChange={setMode} />
 * ```
 */
export function SheetToolbar({
  isRangeMode,
  onRangeModeChange,
  onCopy,
  onPaste,
}: SheetToolbarProps): ReactElement {
  return (
    <div aria-label="Sheet tools" className={TOOLBAR_CLASS} role="group">
      <Toggle
        className={`${QUIET_BUTTON_CLASS} ${RANGE_BUTTON_ON_CLASS}`}
        onPressedChange={onRangeModeChange}
        pressed={isRangeMode}
      >
        Select range
      </Toggle>
      <Button className={QUIET_BUTTON_CLASS} onClick={onCopy}>
        Copy
      </Button>
      <Button className={QUIET_BUTTON_CLASS} onClick={onPaste}>
        Paste
      </Button>
    </div>
  )
}
