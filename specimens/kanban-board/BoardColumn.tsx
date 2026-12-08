import type { ReactElement } from 'react'

import {
  cardOf,
  cardStatusOf,
  dropTargetOf,
  gapAt,
  START_CARD_ID,
} from './board-model.ts'
import type { BoardState, Card, Column } from './board-model.ts'
import { BoardCard } from './BoardCard.tsx'
import type { CardHandlers } from './BoardCard.tsx'
import {
  CARD_ROW_CLASS,
  COLUMN_CLASS,
  EMPTY_SLOT_CLASS,
  GAP_AFTER_CLASS,
  GAP_BEFORE_CLASS,
} from './class-names.ts'

/** What {@link BoardColumn} draws. */
interface BoardColumnProps {
  readonly column: Column
  /** The whole board: the column reads the card in hand, the card dropped last and the drop target from it. */
  readonly state: BoardState
  /** Gives the handlers of one card. */
  readonly handlersOf: (card: Card) => CardHandlers
}

/**
 * Says how many cards a column holds, in words.
 *
 * @param count - The number of cards.
 * @returns For example `1 card` or `3 cards`.
 */
function countWords(count: number): string {
  return count === 1 ? '1 card' : `${String(count)} cards`
}

/** What {@link ColumnCards} draws. */
interface ColumnCardsProps {
  readonly column: Column
  /** Where the line that shows the landing place goes: in front of this card's index, or last. `null` for none. */
  readonly gap: number | null
  readonly state: BoardState
  readonly handlersOf: (card: Card) => CardHandlers
}

/**
 * The cards of a column that has cards, each in its own row. The line that shows where a dragged card would land is
 * drawn inside the row it goes in front of (or after the last one), as a bar that takes no room: the rows never change
 * their order while a pointer drags, so the card in hand keeps its element and its pointer capture, and showing the
 * line moves no card, so the drop target does not flicker under a still pointer.
 *
 * @param props - The column, where the line goes, the board and the handlers of each card.
 * @returns The list.
 */
function ColumnCards({
  column,
  gap,
  state,
  handlersOf,
}: ColumnCardsProps): ReactElement {
  const lastIndex = column.cardIds.length - 1
  return (
    <ul>
      {column.cardIds.map((cardId, index) => {
        const card = cardOf(cardId)
        // A row of a card the board does not have draws nothing
        if (card === undefined) {
          return null
        }
        return (
          <li className={CARD_ROW_CLASS} key={card.id}>
            {gap === index ? (
              <span
                aria-hidden="true"
                className={GAP_BEFORE_CLASS}
                data-gap=""
              />
            ) : null}
            <BoardCard
              card={card}
              handlers={handlersOf(card)}
              isStart={card.id === START_CARD_ID}
              status={cardStatusOf(card, state)}
            />
            {gap === column.cardIds.length && index === lastIndex ? (
              <span
                aria-hidden="true"
                className={GAP_AFTER_CLASS}
                data-gap=""
              />
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * One column of the board: its name, how many cards it holds, and its cards. A column without cards shows a dashed
 * place to drop one, which says "Drop here" while a dragged card is over it. The column under a dragged card is the
 * drop target and lights up.
 *
 * The specimen draws one for each column of the board.
 *
 * @param props - The column, the board and the handlers of each card.
 * @returns The column.
 *
 * @example
 * ```tsx
 * <BoardColumn column={state.columns[0]} handlersOf={handlersOf} state={state} />
 * ```
 */
export function BoardColumn({
  column,
  state,
  handlersOf,
}: BoardColumnProps): ReactElement {
  const headingId = `column-${column.id}-title`
  const target = dropTargetOf(state)
  const isTarget = target?.columnId === column.id
  const targetMark = isTarget ? '' : undefined
  return (
    <section
      aria-labelledby={headingId}
      className={COLUMN_CLASS}
      data-column-id={column.id}
      data-target={targetMark}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-neutral-50" id={headingId}>
          {column.title}
        </h2>
        <span className="text-xs text-neutral-300 tabular-nums">
          {countWords(column.cardIds.length)}
        </span>
      </div>
      {column.cardIds.length === 0 ? (
        <p
          className={EMPTY_SLOT_CLASS}
          data-empty-column=""
          data-target={targetMark}
        >
          {isTarget ? 'Drop here' : 'No cards. Drop one here.'}
        </p>
      ) : (
        <ColumnCards
          column={column}
          gap={gapAt(column, state.held?.cardId ?? '', target)}
          handlersOf={handlersOf}
          state={state}
        />
      )}
    </section>
  )
}
