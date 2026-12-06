import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import type { ArrowDirection } from '../shared/popup-icons.tsx'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  CONTROL_ICON_FIRST_CLASS,
  CONTROLS_CLASS,
} from '../shared/transport-class-names.ts'

import { CONTROL_GROUP_CLASS, CONTROL_LABEL_CLASS } from './class-names.ts'
import { canStep } from './tilt-model.ts'
import type { Tilt, TiltKey } from './tilt-model.ts'

/** One button of the row: the key it stands for, the arrow on it and its name. */
interface TiltButton {
  /** The key the button does the work of. */
  readonly key: TiltKey
  /** The way the arrow drawn before the name points, or `null` for a button with no arrow. */
  readonly direction: ArrowDirection | null
  /** The words on the button. */
  readonly name: string
}

/** The buttons, in the order they stand. */
const BUTTONS: readonly TiltButton[] = [
  { key: 'ArrowLeft', direction: 'left', name: 'Face left' },
  { key: 'ArrowUp', direction: 'up', name: 'Face up' },
  { key: 'ArrowDown', direction: 'down', name: 'Face down' },
  { key: 'ArrowRight', direction: 'right', name: 'Face right' },
  { key: 'Escape', direction: null, name: 'Lay flat' },
]

/** What {@link TiltControls} draws. */
interface TiltControlsProps {
  /** How far the card is turned: a button that would change nothing has nothing to do. */
  readonly tilt: Tilt
  /** Called with the key of the button that was pressed. */
  readonly onKey: (key: TiltKey) => void
}

/**
 * The buttons that do what the arrow keys do, for the reader who has no keyboard focus on the card or no keyboard: Face
 * left, up, down and right turn the card a step toward that side, and Lay flat puts it back. Each is a real button 44 px
 * tall with its name in words. One that would change nothing (the card is at the limit that way, or flat) is dashed and dim
 * but stays on the Tab path.
 *
 * The specimen draws it under the card's readout.
 *
 * @param props - The tilt and the press handler.
 * @returns The controls.
 *
 * @example
 * ```tsx
 * <TiltControls onKey={turn} tilt={{ rotateX: 0, rotateY: 0 }} />
 * ```
 */
export function TiltControls({ tilt, onKey }: TiltControlsProps): ReactElement {
  const buttonClass = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`
  // A button that draws an arrow before its words gives up 2px on the arrow's side
  const arrowButtonClass = `${buttonClass} ${CONTROL_ICON_FIRST_CLASS}`
  return (
    <div className={CONTROL_GROUP_CLASS}>
      <p className={CONTROL_LABEL_CLASS}>
        Turn the card without a pointer (the arrow keys do the same on the card)
      </p>
      <div className={CONTROLS_CLASS}>
        {BUTTONS.map((button) => (
          <Button
            className={
              button.direction === null ? buttonClass : arrowButtonClass
            }
            disabled={!canStep(tilt, button.key)}
            focusableWhenDisabled
            key={button.key}
            onClick={() => {
              onKey(button.key)
            }}
          >
            {/* A drawn arrow, never a typed one: the machine's own face draws the character at its own width */}
            {button.direction === null ? null : (
              <ArrowIcon className="size-4" direction={button.direction} />
            )}
            {button.name}
          </Button>
        ))}
      </div>
    </div>
  )
}
