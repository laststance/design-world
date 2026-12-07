import type { ActionDispatch, ReactElement } from 'react'

import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
} from '../shared/transport-class-names.ts'

import { REMOTE_BUTTON_CLASS, REMOTE_GRID_CLASS } from './class-names.ts'
import type { TvAction } from './tv-model.ts'

/** One button of the remote: where it stands in the cross, what it says, and what it sends. */
interface RemoteButton {
  /** The button's name for assistive technology, and its words in the page. */
  readonly name: string
  /** The glyph drawn on it. */
  readonly glyph: string
  /** The grid cell it stands in. */
  readonly cell: string
  /** What a press sends. */
  readonly action: TvAction
}

/** The buttons of the remote: the d-pad cross with OK in its middle, and Back below it. */
const BUTTONS: readonly RemoteButton[] = [
  {
    name: 'Up',
    glyph: '▲',
    cell: 'col-start-2 row-start-1',
    action: { type: 'move', direction: 'up' },
  },
  {
    name: 'Left',
    glyph: '◀',
    cell: 'col-start-1 row-start-2',
    action: { type: 'move', direction: 'left' },
  },
  {
    name: 'OK',
    glyph: 'OK',
    cell: 'col-start-2 row-start-2',
    action: { type: 'select' },
  },
  {
    name: 'Right',
    glyph: '▶',
    cell: 'col-start-3 row-start-2',
    action: { type: 'move', direction: 'right' },
  },
  {
    name: 'Down',
    glyph: '▼',
    cell: 'col-start-2 row-start-3',
    action: { type: 'move', direction: 'down' },
  },
  {
    name: 'Back',
    glyph: '↩',
    cell: 'col-start-1 row-start-3',
    action: { type: 'back' },
  },
]

/** What {@link Remote} draws. */
interface RemoteProps {
  /** Sends a press to the TV's reducer. */
  readonly dispatch: ActionDispatch<[action: TvAction]>
}

/**
 * The remote on the screen: the d-pad's four arrows, OK in the middle, and Back, as real buttons of 48 px. They send what
 * the same keys of the keyboard send, so a mouse, a finger and a screen reader reach everything that the arrow keys do.
 *
 * The remote variant draws it beside the TV.
 *
 * @param props - The dispatch.
 * @returns The remote's cross of buttons.
 *
 * @example
 * ```tsx
 * <Remote dispatch={dispatch} />
 * ```
 */
export function Remote({ dispatch }: RemoteProps): ReactElement {
  return (
    <div
      aria-label="Remote"
      className={REMOTE_GRID_CLASS}
      data-placed-by-hand="the pad of a remote: its arrows stand in a cross round OK, and Back under the down arrow"
      data-remote=""
      role="group"
    >
      {BUTTONS.map((button) => (
        <button
          aria-label={button.name}
          className={`${CONTROL_BASE_CLASS} ${CONTROL_CLASS} ${REMOTE_BUTTON_CLASS} ${button.cell}`}
          key={button.name}
          onClick={() => {
            dispatch(button.action)
          }}
          type="button"
        >
          <span aria-hidden="true">{button.glyph}</span>
        </button>
      ))}
    </div>
  )
}
