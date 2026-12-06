import { useEffect, useRef, useState } from 'react'
import type {
  Dispatch,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react'
import { flushSync } from 'react-dom'

import { focusGrip, readOtherMiddles } from './list-dom.ts'
import { targetIndexAt } from './list-model.ts'
import type { ListAction } from './list-model.ts'

/** How far a pressed pointer must travel before the press becomes a drag, so that a click is no drag. */
const DRAG_START_DISTANCE_PX = 4

/** The copy of a dragged row: which task, where it is drawn and how big. */
interface RowGhost {
  /** The id of the dragged task. */
  readonly id: string
  /** The copy's left edge on the page. */
  readonly left: number
  /** The copy's top edge on the page. */
  readonly top: number
  /** The copy's width, that of the row. */
  readonly width: number
  /** The copy's height, that of the row. */
  readonly height: number
}

/** What {@link useRowDrag} gives back. */
interface RowDrag {
  /** The copy that follows the pointer, or `null` while no row is dragged. */
  readonly ghost: RowGhost | null
  /** Handles the press of a pointer on the grip of a task; the grip's `onPointerDown`. */
  readonly beginPress: (
    event: ReactPointerEvent<HTMLElement>,
    id: string,
  ) => void
}

/**
 * Drags a row of the list by its grip with a pointer: a mouse, a finger or a pen. A press on the grip becomes a drag after
 * it travels a few pixels, the list is told where the row would land on every move, and the row is dropped where the
 * pointer is released. Escape calls the drag off. The row stays in its place as a dashed slot while a copy follows the
 * pointer.
 *
 * The moves, the release and Escape are heard on the window for as long as the press lasts and one controller removes
 * them all, so that nothing is left listening when a drag ends or the page goes. The grip's `touch-action` is none, so a
 * finger that starts on it drags and does not scroll the page.
 *
 * The specimen calls it once and gives each grip its `beginPress`.
 *
 * @param listRef - The element that holds the slots.
 * @param dispatch - The page's dispatch.
 * @param isHandFree - Whether no row is in hand: a row lifted by the keyboard keeps the list until it is dropped.
 * @returns The copy to draw while a row is dragged, and the handler of a press.
 *
 * @example
 * ```tsx
 * const drag = useRowDrag(listRef, dispatch, state.held === null)
 * <button onPointerDown={(event) => { drag.beginPress(event, 'invoice') }} />
 * ```
 */
export function useRowDrag(
  listRef: RefObject<HTMLElement | null>,
  dispatch: Dispatch<ListAction>,
  isHandFree: boolean,
): RowDrag {
  const [ghost, setGhost] = useState<RowGhost | null>(null)
  const listeners = useRef<AbortController | null>(null)

  // A drag that is still on when the page goes leaves no listener behind
  useEffect(
    () => (): void => {
      listeners.current?.abort()
    },
    [],
  )

  const beginPress = (
    press: ReactPointerEvent<HTMLElement>,
    id: string,
  ): void => {
    // Only the primary button of a mouse, or a finger or a pen, and only with no row in hand
    if (!press.isPrimary || press.button !== 0 || !isHandFree) {
      return
    }
    const rect = (
      press.currentTarget.closest('[data-item-row]') ?? press.currentTarget
    ).getBoundingClientRect()
    const grabOffset = {
      x: press.clientX - rect.left,
      y: press.clientY - rect.top,
    }
    const controller = new AbortController()
    listeners.current = controller
    let isDragging = false

    // Ends the press: what a drag began is dropped or put back, and no listener stays
    const end = (action: 'drop' | 'cancel'): void => {
      controller.abort()
      // A press that never became a drag has nothing to end
      if (!isDragging) {
        return
      }
      // The row lands in another place of the page, so the render is done before the focus returns to its grip
      flushSync(() => {
        setGhost(null)
        dispatch({ type: action })
      })
      focusGrip(listRef.current, id)
    }

    window.addEventListener(
      'pointermove',
      (move) => {
        // Another pointer, or a press that has not travelled yet (still a click)
        if (
          move.pointerId !== press.pointerId ||
          (!isDragging &&
            Math.hypot(
              move.clientX - press.clientX,
              move.clientY - press.clientY,
            ) < DRAG_START_DISTANCE_PX)
        ) {
          return
        }
        // The first move that counts: the list takes the row in hand
        if (!isDragging) {
          isDragging = true
          dispatch({ type: 'grab', id, by: 'pointer' })
        }
        setGhost({
          id,
          left: move.clientX - grabOffset.x,
          top: move.clientY - grabOffset.y,
          width: rect.width,
          height: rect.height,
        })
        dispatch({
          type: 'aim',
          targetIndex: targetIndexAt(
            readOtherMiddles(listRef.current ?? document, id),
            move.clientY,
          ),
        })
      },
      { signal: controller.signal },
    )
    window.addEventListener(
      'pointerup',
      (up) => {
        // Only the pointer that went down ends the drag
        if (up.pointerId === press.pointerId) {
          end('drop')
        }
      },
      { signal: controller.signal },
    )
    window.addEventListener(
      'pointercancel',
      (cancel) => {
        // The browser took the pointer away (a scroll, a call): the row goes back
        if (cancel.pointerId === press.pointerId) {
          end('cancel')
        }
      },
      { signal: controller.signal },
    )
    window.addEventListener(
      'keydown',
      (key) => {
        // Escape puts a dragged row back, wherever the focus is: Safari does not focus a button a mouse presses
        if (key.key === 'Escape') {
          end('cancel')
        }
      },
      { signal: controller.signal },
    )
  }

  return { ghost, beginPress }
}
