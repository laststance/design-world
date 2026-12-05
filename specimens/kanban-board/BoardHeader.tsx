import type { ReactElement } from 'react'

import { HELP_ID } from './BoardCard.tsx'

/** What {@link BoardHeader} draws. */
interface BoardHeaderProps {
  /** The name of the board's state: Rest, Picked up, Drag in progress, Drop target or After drop. */
  readonly phaseName: string
  /** The sentence the live region says: what the last pick up, move, drop or cancel did. */
  readonly message: string
}

/**
 * The top of the board: its title, the sentence that says how to move a card (each card names it as its description),
 * and a status panel with the name of the board's state and the live region that says each move in words. The panel
 * keeps room for the longest message, so that a message that wraps never moves the columns under a dragging pointer.
 *
 * The specimen draws it above the columns.
 *
 * @param props - The state's name and the message of the live region.
 * @returns The header and the status panel.
 *
 * @example
 * ```tsx
 * <BoardHeader message="Ready." phaseName="Rest" />
 * ```
 */
export function BoardHeader({
  phaseName,
  message,
}: BoardHeaderProps): ReactElement {
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-neutral-50">Launch board</h1>
        <p className="text-sm text-neutral-300" id={HELP_ID}>
          Drag a card by its grip, or focus a card and press Space or Enter to
          pick it up. Arrow keys move it, Space or Enter drops it, Escape
          cancels.
        </p>
      </header>
      <div className="min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20">
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong className="font-semibold text-neutral-50" data-board-phase="">
            {phaseName}
          </strong>
        </p>
        <p className="mt-1 text-sm text-neutral-100" role="status">
          {message}
        </p>
      </div>
    </>
  )
}
