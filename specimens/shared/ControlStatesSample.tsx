import type { ReactElement } from 'react'

import {
  PINNED_CONTROL_CLASS,
  SAMPLE_CONTROL_CLASS,
} from './status-class-names.ts'

/**
 * The sample of a state key that shows the specimen's own control in its three looks that only a pointer or the
 * keyboard makes: lightened under a hovering pointer, darkened under a press, and ringed under the keyboard. Each is a
 * span in the look of the state, never a control, so that Tab cannot land on a picture that already looks pressed.
 *
 * The state keys of the waiting and status specimens draw it as the sample of their "Hover, press and focus" state.
 *
 * @returns Three pinned looks of a control, side by side.
 *
 * @example
 * ```tsx
 * { id: 'controls', name: 'Hover, press and focus', description: '…', sample: <ControlStatesSample /> }
 * ```
 */
export function ControlStatesSample(): ReactElement {
  return (
    <div className="grid grid-cols-3 gap-3">
      <span className={`${SAMPLE_CONTROL_CLASS} ${PINNED_CONTROL_CLASS.hover}`}>
        Hover
      </span>
      <span className={`${SAMPLE_CONTROL_CLASS} ${PINNED_CONTROL_CLASS.press}`}>
        Press
      </span>
      <span className={`${SAMPLE_CONTROL_CLASS} ${PINNED_CONTROL_CLASS.focus}`}>
        Focus
      </span>
    </div>
  )
}
