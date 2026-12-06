import type { ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import { OFF_BUTTON_CLASS } from './class-names.ts'

/** What {@link WellButtons} draws. */
interface WellButtonsProps {
  /** Whether the well holds a picture: with none, Remove picture is off. */
  readonly hasPicture: boolean
  /** Called when Choose a file is pressed: it opens the well's file picker. */
  readonly onChoose: () => void
  /** Called when Draw a sample picture is pressed. */
  readonly onSample: () => void
  /** Called when Remove picture is pressed. */
  readonly onRemove: () => void
}

/**
 * The buttons beside the well, for a reader who would rather press than drag: Choose a file opens the picker, Draw a
 * sample picture gives the well a picture the page draws, and Remove picture empties it (and is off, dimmed with a
 * dashed edge and out of the tab order, while the well is empty). Each is 44 px tall on a device with a touch screen.
 *
 * The page draws it beside the well.
 *
 * @param props - Whether there is a picture and what each button does.
 * @returns The row of buttons.
 *
 * @example
 * ```tsx
 * <WellButtons hasPicture onChoose={choose} onRemove={remove} onSample={sample} />
 * ```
 */
export function WellButtons({
  hasPicture,
  onChoose,
  onSample,
  onRemove,
}: WellButtonsProps): ReactElement {
  return (
    <div className="flex flex-wrap gap-2 max-[30rem]:[&>*]:grow">
      <button className={QUIET_BUTTON_CLASS} onClick={onChoose} type="button">
        Choose a file
      </button>
      <button className={QUIET_BUTTON_CLASS} onClick={onSample} type="button">
        Draw a sample picture
      </button>
      <button
        className={`${QUIET_BUTTON_CLASS} ${OFF_BUTTON_CLASS}`}
        disabled={!hasPicture}
        onClick={onRemove}
        type="button"
      >
        Remove picture
      </button>
    </div>
  )
}
