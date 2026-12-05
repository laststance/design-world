import { Button } from '@base-ui/react/button'
import type { ComponentProps, ReactElement } from 'react'

import { CARD_STATUS_WORDS } from './board-model.ts'
import type { Card, CardStatus } from './board-model.ts'
import {
  CARD_CLASS,
  CARD_TEXT_CLASS,
  GHOST_CLASS,
  GRIP_CLASS,
  STATUS_WORD_CLASS,
} from './class-names.ts'
import type { DragGhost } from './use-card-drag.ts'

/** The id of the sentence that tells how to move a card; each card names it as its description. */
export const HELP_ID = 'board-help'

/** The handlers a card takes: the key presses of the keyboard move and the pointer events of the drag. */
export type CardHandlers = Pick<
  ComponentProps<typeof Button>,
  | 'onKeyDown'
  | 'onPointerCancel'
  | 'onPointerDown'
  | 'onPointerMove'
  | 'onPointerUp'
>

/** The six dots of a grip, as the column and row each one stands in. */
const GRIP_DOTS = ['a1', 'b1', 'a2', 'b2', 'a3', 'b3'] as const

/**
 * The grip of a card: six dots, decoration for the eye. A finger drags a card by the area around them
 * (`data-grip`), and a mouse by the whole card.
 *
 * {@link CardFace} draws it on every card that can move.
 *
 * @returns The grip.
 */
function Grip(): ReactElement {
  return (
    <span aria-hidden="true" className={GRIP_CLASS} data-grip="">
      <span className="grid grid-cols-2 gap-1">
        {GRIP_DOTS.map((dot) => (
          <span className="size-1 rounded-full bg-current" key={dot} />
        ))}
      </span>
    </span>
  )
}

/** What {@link CardFace} draws. */
interface CardFaceProps {
  /** The card's title. */
  readonly title: string
  /** The word of the card's status, or `null` at rest. */
  readonly statusWord: string | null
  /** Whether the card shows a grip: a locked card has none, because nothing drags it. */
  readonly hasGrip: boolean
}

/**
 * The inside of a card: its grip, its title and the word of its status. The real card, the copy that follows a
 * dragging pointer and the samples of the state key all draw it, so that they cannot drift apart.
 *
 * @param props - The title, the status word and whether there is a grip.
 * @returns The card's content.
 *
 * @example
 * ```tsx
 * <CardFace hasGrip statusWord="Dropped" title="Pick the palette" />
 * ```
 */
export function CardFace({
  title,
  statusWord,
  hasGrip,
}: CardFaceProps): ReactElement {
  return (
    <>
      {hasGrip ? <Grip /> : null}
      <span className={`${CARD_TEXT_CLASS} ${hasGrip ? '' : 'pl-3'}`}>
        <span className="font-medium text-neutral-50">{title}</span>
        {statusWord === null ? null : (
          <span className={STATUS_WORD_CLASS}>{statusWord}</span>
        )}
      </span>
    </>
  )
}

/** What {@link BoardCard} draws. */
interface BoardCardProps {
  readonly card: Card
  /** What the card is in, which sets its word and its look. */
  readonly status: CardStatus
  /** Whether the card is where the reader's work starts when the stage lets them into the specimen. */
  readonly isStart: boolean
  /** The key and pointer handlers of the card. */
  readonly handlers: CardHandlers
}

/**
 * One card of a column: a button that a keyboard picks up with Space or Enter and a pointer drags. A locked card says
 * so in a word, is `aria-disabled` and stays in the tab order, so that a keyboard reader hears why it does not move.
 *
 * Base UI's `Button` draws it without its `disabled` prop, which would stop the key handler that says why a locked
 * card does not move. {@link BoardColumn} draws one for each card of its column.
 *
 * @param props - The card, its status, whether it is the start and its handlers.
 * @returns The card's button.
 *
 * @example
 * ```tsx
 * <BoardCard card={card} handlers={handlers} isStart={false} status="rest" />
 * ```
 */
export function BoardCard({
  card,
  status,
  isStart,
  handlers,
}: BoardCardProps): ReactElement {
  const isLocked = status === 'locked'
  return (
    <Button
      aria-describedby={HELP_ID}
      aria-disabled={isLocked ? true : undefined}
      aria-pressed={status === 'picked-up' || status === 'dragging'}
      className={CARD_CLASS}
      data-card-id={card.id}
      data-specimen-start={isStart ? '' : undefined}
      data-status={status}
      {...handlers}
    >
      <CardFace
        hasGrip={!isLocked}
        statusWord={CARD_STATUS_WORDS[status]}
        title={card.title}
      />
    </Button>
  )
}

/** What {@link BoardGhost} draws. */
interface BoardGhostProps {
  /** The copy of the dragged card: its place, its size and its card. */
  readonly ghost: DragGhost
}

/**
 * The copy of a card that follows the pointer while a card is dragged. The card itself stays in its column, dimmed, so
 * that the board keeps its shape; the copy is for the eye alone and takes no press.
 *
 * The specimen draws it beside the screen, for as long as a drag is in progress.
 *
 * @param props - The ghost's place and size, and its card.
 * @returns The copy.
 *
 * @example
 * ```tsx
 * <BoardGhost ghost={{ card, left: 120, top: 80, width: 240, height: 56 }} />
 * ```
 */
export function BoardGhost({ ghost }: BoardGhostProps): ReactElement {
  return (
    <div
      aria-hidden="true"
      className={GHOST_CLASS}
      data-ghost=""
      style={{
        height: ghost.height,
        transform: `translate(${String(ghost.left)}px, ${String(ghost.top)}px)`,
        width: ghost.width,
      }}
    >
      <CardFace hasGrip statusWord={null} title={ghost.card.title} />
    </div>
  )
}
