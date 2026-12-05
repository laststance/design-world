import type { Dispatch, KeyboardEvent, ReactElement, RefObject } from 'react'

import {
  WELL_CLASS,
  WELL_INPUT_CLASS,
  WELL_LABEL_CLASS,
} from './class-names.ts'
import type { WellHandlers } from './use-well-intake.ts'
import {
  ACCEPTED_TYPES,
  phaseOf,
  wellAttributes,
  wellName,
} from './well-model.ts'
import type { WellAction, WellState } from './well-model.ts'
import { WellFace } from './WellFace.tsx'

/** What {@link PictureWell} draws. */
interface PictureWellProps {
  /** The well's state. */
  readonly state: WellState
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<WellAction>
  /** The drag and choose handlers from {@link useWellIntake}. */
  readonly handlers: WellHandlers
  /** The ids of what describes the well: its ways in, and the sentence of a file that was turned away. */
  readonly describedBy: string
  /** The file input, which the Choose a file button presses. */
  readonly inputRef: RefObject<HTMLInputElement | null>
}

/**
 * The well itself: a square box that shows the picture and takes the drag of files, with one real `<input type="file">`
 * filling it. The input is the control: it stays in the tab order and the accessibility tree, so Enter or Space opens the
 * file picker with no script, a press anywhere on the well presses it, and Delete or Backspace on it removes the picture.
 * The face over it is hidden from assistive technology, which hears the input's name and description.
 *
 * The page draws it once, beside the buttons.
 *
 * @param props - The state, the dispatch, the handlers, the ids of what describes the well, and the input's ref.
 * @returns The well.
 *
 * @example
 * ```tsx
 * <PictureWell describedBy="ways" dispatch={dispatch} handlers={handlers} inputRef={inputRef} state={state} />
 * ```
 */
export function PictureWell({
  state,
  dispatch,
  handlers,
  describedBy,
  inputRef,
}: PictureWellProps): ReactElement {
  const { picture } = state

  const pressKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Delete or Backspace takes the picture away, as it does from an image well in a desktop application
    if (
      picture !== null &&
      (event.key === 'Delete' || event.key === 'Backspace')
    ) {
      event.preventDefault()
      dispatch({ type: 'remove' })
    }
  }

  return (
    <div
      onDragEnter={handlers.onDragEnter}
      onDragLeave={handlers.onDragLeave}
      onDragOver={handlers.onDragOver}
      onDrop={handlers.onDrop}
      {...wellAttributes(state)}
      className={WELL_CLASS}
      role="group"
    >
      <WellFace phase={phaseOf(state)} picture={picture} />
      {/* The label is the box that draws the invisible input, so that its focus and its place are the well's */}
      <label className={WELL_LABEL_CLASS}>
        <input
          accept={ACCEPTED_TYPES.join(',')}
          aria-describedby={describedBy}
          aria-label={wellName(picture)}
          className={WELL_INPUT_CLASS}
          data-specimen-start=""
          onChange={handlers.onChoose}
          onKeyDown={pressKey}
          ref={inputRef}
          type="file"
        />
      </label>
    </div>
  )
}
