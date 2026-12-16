import { useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import { focusCard } from './board-dom.ts'
import {
  boardReducer,
  initialBoardState,
  isKeyHandled,
  PHASE_NAMES,
  phaseOf,
} from './board-model.ts'
import type { Card } from './board-model.ts'
import { BoardGhost } from './BoardCard.tsx'
import type { CardHandlers } from './BoardCard.tsx'
import { BoardColumn } from './BoardColumn.tsx'
import { BoardHeader } from './BoardHeader.tsx'
import { BOARD_SCROLLER_CLASS, COLUMNS_CLASS } from './class-names.ts'
import { StateKey } from './StateKey.tsx'
import { useCardDrag } from './use-card-drag.ts'

/**
 * Tells whether a key press is the repeat of a key held down that must act once: picking up and dropping happen once
 * per press, while an arrow held down keeps moving the card.
 *
 * @param event - The key press.
 * @returns Whether to ignore it.
 */
function isRepeatToIgnore(event: KeyboardEvent<HTMLElement>): boolean {
  return event.repeat && !event.key.startsWith('Arrow')
}

/**
 * Kanban board, Columns: three named columns of cards in a fake application. A card moves by mouse, by finger (by its
 * grip, so that the page still scrolls under a finger anywhere else) and by keyboard (Space or Enter picks it up, the
 * arrows move it, Space or Enter drops it, Escape puts it back). Every pick up, move, drop and cancel is said in a live
 * region, a card that cannot move says Locked, and a key under the board names each state. The columns scroll sideways
 * on a phone, and the board scrolls by itself while a dragged card is near its edge.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `kanban-board--columns`. The
 * state a specimen starts in makes no difference to a board, so it takes no props.
 *
 * @returns The fake application with its board.
 *
 * @example
 * ```tsx
 * <Columns />
 * ```
 */
export default function Columns(): ReactElement {
  const [state, dispatch] = useReducer(
    boardReducer,
    undefined,
    initialBoardState,
  )
  const boardRef = useRef<HTMLDivElement>(null)
  const drag = useCardDrag(boardRef, dispatch, state.held === null)

  const pressKey = (event: KeyboardEvent<HTMLElement>, card: Card): void => {
    // A key the board does not take stays the page's (the arrows scroll, Escape leaves the stage)
    if (!isKeyHandled(state, event.key)) {
      return
    }
    event.preventDefault()
    // Picking up and dropping happen once per press, however long the key is held
    if (isRepeatToIgnore(event)) {
      return
    }
    // The card lands in another element when it changes column, so the render is done before focus goes back to it
    flushSync(() => {
      dispatch({ type: 'key', key: event.key, cardId: card.id })
    })
    focusCard(boardRef.current, state.held?.cardId ?? card.id)
  }

  const handlersOf = (card: Card): CardHandlers => ({
    ...drag.pointerPropsOf(card),
    onKeyDown: (event): void => {
      pressKey(event, card)
    },
  })

  return (
    <>
      <AppScreen>
        <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
          <BoardHeader
            message={state.message}
            phaseName={PHASE_NAMES[phaseOf(state)]}
          />
          {/* While a card is in hand the board takes Escape: the stage's frame must not read it as "leave" */}
          <div
            className={BOARD_SCROLLER_CLASS}
            data-dragging={drag.ghost === null ? undefined : ''}
            data-open={state.held === null ? undefined : ''}
            data-specimen-overlay=""
            ref={boardRef}
            // The board scrolls sideways on a phone, and Firefox makes a box that scrolls a Tab stop of its own before
            // the cards in it: the cards are the stops (#1102)
            tabIndex={-1}
          >
            <div className={COLUMNS_CLASS}>
              {state.columns.map((column) => (
                <BoardColumn
                  column={column}
                  handlersOf={handlersOf}
                  key={column.id}
                  state={state}
                />
              ))}
            </div>
          </div>
          <StateKey />
        </div>
      </AppScreen>
      {drag.ghost === null ? null : <BoardGhost ghost={drag.ghost} />}
    </>
  )
}
