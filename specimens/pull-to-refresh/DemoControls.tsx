import type { ReactElement } from 'react'

import {
  BUTTON_CLASS,
  DEMO_BOX_CLASS,
  SWITCH_BOX_CLASS,
  SWITCH_LABEL_CLASS,
} from './class-names.ts'

/** What {@link DemoControls} shows and what its two controls ask for. */
interface DemoControlsProps {
  /** Whether the next refresh is set to fail. */
  readonly isFailNext: boolean
  /** Turns the failure of the next refresh on or off. */
  readonly onToggleFailure: () => void
  /** Puts the board back as it opened. */
  readonly onStartOver: () => void
}

/**
 * The dashed box of demo controls above the board, which are no part of the pattern: a switch that makes the next
 * refresh fail, so that the failure and Try again can be seen, and Start over.
 *
 * Drawn by the specimen's main component.
 *
 * @param props - The switch's state and the two requests.
 * @returns The box.
 *
 * @example
 * ```tsx
 * <DemoControls isFailNext={false} onStartOver={restart} onToggleFailure={toggle} />
 * ```
 */
export function DemoControls({
  isFailNext,
  onToggleFailure,
  onStartOver,
}: DemoControlsProps): ReactElement {
  return (
    <div className={DEMO_BOX_CLASS}>
      <label className={SWITCH_LABEL_CLASS}>
        <input
          checked={isFailNext}
          className={SWITCH_BOX_CLASS}
          onChange={onToggleFailure}
          type="checkbox"
        />
        Make the next refresh fail
      </label>
      <button className={BUTTON_CLASS} onClick={onStartOver} type="button">
        Start over
      </button>
    </div>
  )
}
