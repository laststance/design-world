import type { ReactElement } from 'react'

import { longestMessage } from './board-model.ts'
import { HELP_ID } from './BoardCard.tsx'

/** The longest sentence the board says, drawn unseen in the room that the status panel keeps. */
const LONGEST_MESSAGE = longestMessage()

/** What {@link BoardHeader} draws. */
interface BoardHeaderProps {
  /** The name of the board's state: Rest, Picked up, Drag in progress, Drop target or After drop. */
  readonly phaseName: string
  /** The sentence the live region says: what the last pick up, move, drop or cancel did. */
  readonly message: string
}

/**
 * The top of the board: its title, the sentence that says how to move a card (each card names it as its description),
 * and a status panel with the name of the board's state and the live region that says each move in words. The panel is
 * only as tall as its own words, and stands in a cell as tall as the panel would be with the longest sentence the board
 * says (an unseen, `aria-hidden` copy of the panel sets it): a message that wraps never moves the columns under a
 * dragging pointer, and no part of the panel is empty. The room the cell keeps lies under the panel, not in it.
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
        <p
          data-specimen-intro
          className="text-sm text-neutral-300"
          id={HELP_ID}
        >
          Drag a card by its grip, or focus a card and press Space or Enter to
          pick it up. Arrow keys move it, Space or Enter drops it, Escape
          cancels.
        </p>
      </header>
      <div className="grid">
        <div className="col-start-1 row-start-1 self-start rounded-lg border border-white/10 bg-neutral-900 px-3 py-2">
          <p className="text-xs text-neutral-300">
            State:{' '}
            <strong
              className="font-semibold text-neutral-50"
              data-board-phase=""
            >
              {phaseName}
            </strong>
          </p>
          <p className="mt-1 text-sm text-neutral-100" role="status">
            {message}
          </p>
        </div>
        {/* The room: the panel with the longest sentence, unseen, in the same cell, which is as tall as the taller of the two */}
        <div
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 border border-transparent px-3 py-2"
        >
          <p className="text-xs">State:</p>
          <p className="mt-1 text-sm">{LONGEST_MESSAGE}</p>
        </div>
      </div>
    </>
  )
}
