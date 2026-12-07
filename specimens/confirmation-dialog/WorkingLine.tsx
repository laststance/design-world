import type { ReactElement } from 'react'

import {
  WORKING_LINE_CLASS,
  WORKING_LINE_RESERVE_CLASS,
  WORKING_LINE_ROOM_CLASS,
} from './class-names.ts'

/** What {@link WorkingLine} draws. */
interface WorkingLineProps {
  /** What the line says while the work runs; the room of the line is the height of this sentence. */
  readonly sentence: string
  /** Whether the work runs: the line says the sentence, and says nothing before and after. */
  readonly isWorking: boolean
}

/**
 * The line under a confirmation's buttons that says what the dialog is doing while its answer's work runs. It is a live
 * region that is on the page and empty until the work starts, over an invisible copy of its sentence that gives it its
 * height from the first frame, so that the press that starts the work moves nothing under the pointer.
 *
 * The two confirmation forms draw it under their buttons.
 *
 * @param props - The sentence and whether the work runs.
 * @returns The line, with its room.
 *
 * @example
 * ```tsx
 * <WorkingLine isWorking={state.phase === 'working'} sentence="Deleting ledger-notes. Please wait." />
 * ```
 */
export function WorkingLine({
  sentence,
  isWorking,
}: WorkingLineProps): ReactElement {
  return (
    <div className={WORKING_LINE_ROOM_CLASS}>
      <span
        aria-hidden="true"
        className={WORKING_LINE_RESERVE_CLASS}
        data-sentence={sentence}
      />
      <p className={WORKING_LINE_CLASS} role="status">
        {isWorking ? sentence : ''}
      </p>
    </div>
  )
}
