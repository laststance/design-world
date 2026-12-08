import type { ReactElement } from 'react'

import { STATUS_CLASS } from './class-names.ts'
import { PHASE_NAMES } from './search-state.ts'
import type { SearchPhase } from './search-state.ts'

/** What {@link StatusPanel} draws. */
interface StatusPanelProps {
  /** The results area's state. */
  readonly phase: SearchPhase
  /** The sentence the live region says; empty while a search is on its way. */
  readonly message: string
}

/**
 * The status panel: the name of the results area's state, and the live region that says how many posts the settled
 * search found. The live region is empty while a search is on its way, and the sentence arrives once the form has held
 * still, so that one sentence is read for a burst of changes. The panel keeps its height, so that the page does not
 * move when the sentence comes.
 *
 * The specimen draws it between the applied filters and the form.
 *
 * @param props - The phase and the sentence.
 * @returns The status panel.
 *
 * @example
 * ```tsx
 * <StatusPanel message="3 results." phase="results" />
 * ```
 */
export function StatusPanel({
  phase,
  message,
}: StatusPanelProps): ReactElement {
  return (
    <div className={STATUS_CLASS}>
      <p className="text-xs text-neutral-300">
        State:{' '}
        <strong className="font-semibold text-neutral-50" data-search-phase="">
          {PHASE_NAMES[phase]}
        </strong>
      </p>
      <p className="mt-1 text-sm text-neutral-100 tabular-nums" role="status">
        {message}
      </p>
    </div>
  )
}
