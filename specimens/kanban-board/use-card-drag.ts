import { useEffect, useRef, useState } from 'react'
import type {
  Dispatch,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react'
import { flushSync } from 'react-dom'

import { focusCard, readColumnBoxes } from './board-dom.ts'
import { scrollStepAt, targetAt } from './board-model.ts'
import type { BoardAction, Card } from './board-model.ts'

/** How far a pressed pointer must travel before the press becomes a drag, so that a click is no drag. */
const DRAG_START_DISTANCE_PX = 4

/** A place on the page, in the units of a pointer event's `clientX` and `clientY`. */
interface Point {
  readonly x: number
  readonly y: number
}

/** The copy of a dragged card: where it is drawn and how big. */
export interface DragGhost {
  /** The dragged card. */
  readonly card: Card
  /** The copy's left edge on the page. */
  readonly left: number
  /** The copy's top edge on the page. */
  readonly top: number
  readonly width: number
  readonly height: number
}

/** A pointer that is down on a card: where it went down and where on the card, until it is up. */
interface Press {
  readonly pointerId: number
  readonly card: Card
  readonly start: Point
  /** Where inside the card the pointer took hold, so that the copy keeps that spot under the pointer. */
  readonly grabOffset: Point
  readonly width: number
  readonly height: number
  /** Whether the press has travelled far enough to be a drag. */
  isDragging: boolean
}

/** The pointer handlers one card takes. */
interface CardPointerProps {
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
  readonly onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
}

/**
 * Tells whether a pointer press starts a drag of a card: the primary button of a mouse anywhere on the card, or a
 * finger or a pen on the card's grip. A finger anywhere else on the card scrolls the page, as it does everywhere.
 *
 * @param event - The pointer press.
 * @returns Whether the press may become a drag.
 */
function isDragPress(event: ReactPointerEvent<HTMLElement>): boolean {
  const isGrip =
    event.target instanceof Element &&
    event.target.closest('[data-grip]') !== null
  return (
    event.isPrimary &&
    event.button === 0 &&
    (event.pointerType === 'mouse' || isGrip)
  )
}

/**
 * Tells whether a press has travelled far enough from where it went down to be a drag.
 *
 * @param press - The press.
 * @param point - The pointer's place now.
 * @returns Whether the distance is at least {@link DRAG_START_DISTANCE_PX}.
 */
function hasTravelled(press: Press, point: Point): boolean {
  return (
    Math.hypot(point.x - press.start.x, point.y - press.start.y) >=
    DRAG_START_DISTANCE_PX
  )
}

/**
 * Aims the dragged card at what is under the pointer: reads the columns' rectangles from the page and tells the board
 * which column and index the pointer is over, or none.
 *
 * @param board - The scroller that holds the columns, or `null` before it is on the page.
 * @param cardId - The dragged card.
 * @param point - The pointer's place.
 * @param dispatch - The board's dispatch.
 */
function aimAt(
  board: HTMLElement | null,
  cardId: string,
  point: Point,
  dispatch: Dispatch<BoardAction>,
): void {
  // The board is not on the page yet: nothing to aim at
  if (board === null) {
    return
  }
  dispatch({
    type: 'aim',
    target: targetAt(readColumnBoxes(board, cardId), point),
  })
}

/** What {@link useCardDrag} gives back. */
interface CardDrag {
  /** The copy that follows the pointer, or `null` while no card is dragged. */
  readonly ghost: DragGhost | null
  /** Gives the pointer handlers of one card. */
  readonly pointerPropsOf: (card: Card) => CardPointerProps
}

/**
 * Drags a card with a pointer: a mouse, a finger or a pen. A press becomes a drag after it travels a few pixels, the
 * board is told the drop target on every move, and the card is dropped where the pointer is released. The board
 * scrolls sideways while the pointer is near its edge, so that on a phone a column beyond the edge can be reached, and
 * Escape calls the drag off. A card stays in its column while it is dragged; a copy follows the pointer.
 *
 * Pointer capture keeps the drag on the card's own element, so that the moves and the release arrive wherever the
 * pointer goes. The specimen calls it once and gives each card the handlers it returns.
 *
 * @param boardRef - The scroller that holds the columns.
 * @param dispatch - The board's dispatch.
 * @param isHandFree - Whether no card is in hand: a card picked up by keyboard keeps the board until it is dropped.
 * @returns The copy to draw while a card is dragged, and the handlers of each card.
 *
 * @example
 * ```tsx
 * const drag = useCardDrag(boardRef, dispatch, state.held === null)
 * <BoardCard handlers={{ ...drag.pointerPropsOf(card) }} />
 * ```
 */
export function useCardDrag(
  boardRef: RefObject<HTMLElement | null>,
  dispatch: Dispatch<BoardAction>,
  isHandFree: boolean,
): CardDrag {
  const press = useRef<Press | null>(null)
  const pointer = useRef<Point>({ x: 0, y: 0 })
  const [ghost, setGhost] = useState<DragGhost | null>(null)
  const draggedCardId = ghost?.card.id ?? null

  // While a card is dragged the board scrolls towards the edge the pointer is near, and the target follows the scroll
  useEffect(() => {
    const board = boardRef.current
    // No drag, or no board: nothing to scroll
    if (draggedCardId === null || board === null) {
      return undefined
    }
    let frame = 0
    const scrollOnFrame = (): void => {
      const step = scrollStepAt(
        pointer.current.x,
        board.getBoundingClientRect(),
      )
      // The pointer is away from both edges: the board stays
      if (step !== 0) {
        board.scrollLeft += step
        aimAt(board, draggedCardId, pointer.current, dispatch)
      }
      frame = requestAnimationFrame(scrollOnFrame)
    }
    frame = requestAnimationFrame(scrollOnFrame)
    return (): void => {
      cancelAnimationFrame(frame)
    }
  }, [boardRef, dispatch, draggedCardId])

  // While a card is dragged Escape puts it back, wherever the focus is: Safari does not focus a button a mouse presses
  useEffect(() => {
    // No drag: Escape is not the board's
    if (draggedCardId === null) {
      return undefined
    }
    const listener = new AbortController()
    window.addEventListener(
      'keydown',
      (event) => {
        // Only Escape calls a drag off
        if (event.key === 'Escape') {
          press.current = null
          setGhost(null)
          dispatch({ type: 'cancel' })
        }
      },
      { signal: listener.signal },
    )
    return (): void => {
      listener.abort()
    }
  }, [dispatch, draggedCardId])

  const beginPress = (
    event: ReactPointerEvent<HTMLElement>,
    card: Card,
  ): void => {
    // Not a press that drags, or a card is already in hand by keyboard
    if (!isDragPress(event) || !isHandFree) {
      return
    }
    // A locked card is not dragged: the press tells the board, which says why
    if (card.locked) {
      dispatch({ type: 'grab', cardId: card.id })
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    press.current = {
      pointerId: event.pointerId,
      card,
      start: { x: event.clientX, y: event.clientY },
      grabOffset: { x: event.clientX - rect.left, y: event.clientY - rect.top },
      width: rect.width,
      height: rect.height,
      isDragging: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const movePress = (event: ReactPointerEvent<HTMLElement>): void => {
    const current = press.current
    // Not the pointer that is down on a card
    if (current?.pointerId !== event.pointerId) {
      return
    }
    pointer.current = { x: event.clientX, y: event.clientY }
    // A press that has not travelled yet is still a click
    if (!current.isDragging && !hasTravelled(current, pointer.current)) {
      return
    }
    // The first move that counts: the board takes the card in hand
    if (!current.isDragging) {
      current.isDragging = true
      dispatch({ type: 'grab', cardId: current.card.id })
    }
    setGhost({
      card: current.card,
      left: event.clientX - current.grabOffset.x,
      top: event.clientY - current.grabOffset.y,
      width: current.width,
      height: current.height,
    })
    aimAt(boardRef.current, current.card.id, pointer.current, dispatch)
  }

  const endPress = (
    event: ReactPointerEvent<HTMLElement>,
    action: 'release' | 'cancel',
  ): void => {
    const current = press.current
    // Not the pointer that is down on a card
    if (current?.pointerId !== event.pointerId) {
      return
    }
    press.current = null
    // A press that never became a drag has nothing to end
    if (!current.isDragging) {
      return
    }
    // The card lands in another element, so the render is done before focus returns to it
    flushSync(() => {
      setGhost(null)
      dispatch({ type: action })
    })
    focusCard(boardRef.current, current.card.id)
  }

  return {
    ghost,
    pointerPropsOf: (card) => ({
      onPointerDown: (event): void => {
        beginPress(event, card)
      },
      onPointerMove: movePress,
      onPointerUp: (event): void => {
        endPress(event, 'release')
      },
      onPointerCancel: (event): void => {
        endPress(event, 'cancel')
      },
    }),
  }
}
