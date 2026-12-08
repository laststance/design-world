import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  CONTROL_ICON_FIRST_CLASS,
  CONTROLS_CLASS,
} from '../shared/transport-class-names.ts'

import { DIRECTION_NAMES, canMove } from './additive-model.ts'
import type { Direction, Point } from './additive-model.ts'
import {
  CONTROL_GROUP_CLASS,
  CONTROL_LABEL_CLASS,
  DIRECTION_PAD_CLASS,
} from './class-names.ts'

/** The directions, in the order the buttons stand. */
const DIRECTIONS: readonly Direction[] = ['left', 'up', 'down', 'right']

/** What {@link AdditiveControls} draws. */
interface AdditiveControlsProps {
  /** Where the box will be when the moves in hand are over: a button that cannot move the box from there has nothing to do. */
  readonly place: Point
  /** Called with the direction of the button that was pressed. */
  readonly onPress: (direction: Direction) => void
  /** Called by the demo button. */
  readonly onDemo: () => void
  /** Called by Reset. */
  readonly onReset: () => void
}

/**
 * The controls of the specimen: one button for each direction, a demo that presses two of them 0.4 s apart, and Reset. Each
 * is a real button 44 px tall with its name in words. A direction that cannot move the box (it is at a wall) is dashed and
 * dim but stays on the Tab path, so that the focus does not vanish at the press that brought the box to the wall.
 *
 * The specimen draws it above the two lanes, so that a phone shows the buttons and the first lane together.
 *
 * @param props - The place the box will be at, and what each button does.
 * @returns The controls.
 *
 * @example
 * ```tsx
 * <AdditiveControls onDemo={demo} onPress={press} onReset={reset} place={{ x: 0, y: 0 }} />
 * ```
 */
export function AdditiveControls({
  place,
  onPress,
  onDemo,
  onReset,
}: AdditiveControlsProps): ReactElement {
  const buttonClass = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`
  // The four direction buttons hold an arrow before their words: its side takes 2px less room than the words' side
  const arrowButtonClass = `${buttonClass} ${CONTROL_ICON_FIRST_CLASS}`
  return (
    <div className={CONTROL_GROUP_CLASS}>
      <p className={CONTROL_LABEL_CLASS}>
        Move both boxes, and press again while they are moving
      </p>
      <div className={DIRECTION_PAD_CLASS}>
        {DIRECTIONS.map((direction) => (
          <Button
            className={arrowButtonClass}
            data-specimen-start={direction === 'left' ? '' : undefined}
            disabled={!canMove(place, direction)}
            focusableWhenDisabled
            key={direction}
            onClick={() => {
              onPress(direction)
            }}
          >
            <ArrowIcon className="size-4" direction={direction} />
            {DIRECTION_NAMES[direction]}
          </Button>
        ))}
      </div>
      <div className={CONTROLS_CLASS}>
        <Button className={buttonClass} onClick={onDemo}>
          Demo: two moves, 0.4 s apart
        </Button>
        <Button className={buttonClass} onClick={onReset}>
          Reset
        </Button>
      </div>
    </div>
  )
}
