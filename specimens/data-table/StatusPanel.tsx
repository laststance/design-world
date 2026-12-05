import type { ReactElement } from 'react'

import { STATUS_PANEL_CLASS } from './class-names.ts'
import type { StateName } from './table-model.ts'

/** What {@link StatusPanel} draws. */
interface StatusPanelProps {
  /** The names of the states the table is in. */
  readonly states: readonly StateName[]
  /** The sentence the live region says: what the last change did. */
  readonly message: string
}

/**
 * The status panel above the table: the names of the states the table is in, and the live region that says each sort,
 * filter, selection, page change and load in words. The panel keeps room for the longest message, so that a message
 * that wraps never moves the table under a pointer.
 *
 * The specimen draws it under its title.
 *
 * @param props - The state names and the message.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <StatusPanel message="Ready." states={['Rest']} />
 * ```
 */
export function StatusPanel({
  states,
  message,
}: StatusPanelProps): ReactElement {
  return (
    <div className={STATUS_PANEL_CLASS}>
      <p className="text-sm text-neutral-300">
        State:{' '}
        <strong className="font-semibold text-neutral-50" data-table-states="">
          {states.join(', ')}
        </strong>
      </p>
      <p className="mt-1 text-sm text-neutral-100" role="status">
        {message}
      </p>
    </div>
  )
}
