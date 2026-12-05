import type { ReactElement } from 'react'

import { STATUS_CLASS } from './class-names.ts'

/** What {@link StatusPanel} draws. */
interface StatusPanelProps {
  /** The name of the state the specimen is in. */
  readonly phaseName: string
  /** The sentence the live region says: what the last press did. */
  readonly message: string
  /** Whether the reader asked their system for less motion. */
  readonly isMotionReduced: boolean
}

/**
 * The status panel above an onboarding panel: the name of the state, whether motion is reduced, and a live region that
 * says in words what each press did, so that a reader who cannot see the panel change is told.
 *
 * Both onboarding specimens draw it under their title. It keeps room for the longest sentence, so that a sentence that
 * wraps does not push the panel away from a pointer that is about to press.
 *
 * @param props - The state's name, the live sentence and whether motion is reduced.
 * @returns The status panel.
 *
 * @example
 * ```tsx
 * <StatusPanel isMotionReduced={false} message="Moved on to Step 2 of 4." phaseName="Middle step" />
 * ```
 */
export function StatusPanel({
  phaseName,
  message,
  isMotionReduced,
}: StatusPanelProps): ReactElement {
  return (
    <div className={STATUS_CLASS}>
      <p className="text-xs text-neutral-300">
        State:{' '}
        <strong
          className="font-semibold text-neutral-50"
          data-onboarding-phase=""
        >
          {phaseName}
        </strong>
        {' · '}
        Motion:{' '}
        <strong
          className="font-semibold text-neutral-50"
          data-onboarding-motion=""
        >
          {isMotionReduced ? 'reduced' : 'allowed'}
        </strong>
      </p>
      <p className="mt-1 text-sm text-neutral-100" role="status">
        {message}
      </p>
    </div>
  )
}
