import { useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'

import { addressOf } from './cell-address.ts'
import type { CellPosition } from './cell-address.ts'
import { cellAtPoint, positionOfCell } from './sheet-dom.ts'
import type { SheetAction } from './sheet-state.ts'

/** Two taps on one cell within this many milliseconds are a double tap. */
const DOUBLE_TAP_MS = 500

/** The pointer events the grid listens to. */
export interface PointerHandlers {
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void
  readonly onClick: (event: MouseEvent<HTMLElement>) => void
  readonly onDoubleClick: (event: MouseEvent<HTMLElement>) => void
}

/** A press that began on a cell and has not ended. */
interface Press {
  /** The cell the press began on. */
  readonly origin: CellPosition
  /** The address of the cell the pointer was last over. */
  last: string
  /** Whether the pointer has left the cell it began on. */
  hasMoved: boolean
}

/**
 * Tells whether the target of an event is a text field (the cell's editor), whose presses are its own.
 *
 * @param target - The event's target.
 * @returns Whether it is a text field.
 */
function isTextField(target: EventTarget): boolean {
  return target instanceof HTMLInputElement
}

/**
 * Finds the cell an event landed on.
 *
 * @param target - The event's target.
 * @returns The cell's place, or `null` when it landed in no cell or in the editor.
 */
function cellOfTarget(target: EventTarget): CellPosition | null {
  // A press on the editor is the editor's; a press anywhere else reads the cell it is in
  return !isTextField(target) && target instanceof Element
    ? positionOfCell(target)
    : null
}

/**
 * Gives the grid its pointer behaviour: a mouse press selects a cell (with Shift it extends the block) and a drag
 * selects the block between the press and the pointer; a double click edits; a finger's tap selects, a double tap edits,
 * and a swipe scrolls and selects nothing. While Select range is on, a tap extends the selection from the active cell,
 * and a drag starts a new block at the cell it began on.
 *
 * {@link useSheetGrid} calls it and spreads the handlers over the grid's element.
 *
 * @param isRangeMode - Whether Select range is on.
 * @param act - Dispatches an action and gives the focus back to the active cell once it is drawn.
 * @returns The handlers.
 *
 * @example
 * ```tsx
 * const pointer = useSheetPointer(state.isRangeMode, act)
 * return <div role="grid" {...pointer} />
 * ```
 */
export function useSheetPointer(
  isRangeMode: boolean,
  act: (action: SheetAction) => void,
): PointerHandlers {
  const press = useRef<Press | null>(null)
  const pointerType = useRef('mouse')
  const lastTap = useRef<{ address: string; time: number } | null>(null)

  return {
    onPointerDown: (event): void => {
      pointerType.current = event.pointerType
      const position = cellOfTarget(event.target)
      // Only the main button on a cell outside the editor selects
      if (event.button !== 0 || position === null) {
        return
      }
      // A finger's taps are read from the click, so that a swipe scrolls the grid and selects nothing
      if (event.pointerType === 'touch' && !isRangeMode) {
        return
      }
      press.current = {
        origin: position,
        last: addressOf(position),
        hasMoved: false,
      }
      window.addEventListener(
        'pointerup',
        () => {
          const ended = press.current
          press.current = null
          // In Select range a press that never left its cell is a tap: it extends the selection to that cell
          if (isRangeMode && ended !== null && !ended.hasMoved) {
            act({ type: 'select', position: ended.origin, extend: true })
          }
        },
        { once: true },
      )
      window.addEventListener(
        'pointercancel',
        () => {
          press.current = null
        },
        { once: true },
      )
      // Outside Select range the press selects at once, and a drag then extends it
      if (!isRangeMode) {
        act({ type: 'select', position, extend: event.shiftKey })
      }
    },
    onPointerMove: (event): void => {
      const current = press.current
      // Only a press that began on a cell drags
      if (current === null) {
        return
      }
      const position = cellAtPoint({ x: event.clientX, y: event.clientY })
      // A move inside the cell it is in changes nothing
      if (position === null || addressOf(position) === current.last) {
        return
      }
      current.last = addressOf(position)
      // In Select range the first move away from the cell starts the block there
      if (isRangeMode && !current.hasMoved) {
        act({ type: 'start-block', position: current.origin })
      }
      current.hasMoved = true
      act({ type: 'drag-to', position })
    },
    onClick: (event): void => {
      const position = cellOfTarget(event.target)
      // A mouse selected on its press, and Select range took its taps on the press too: only a finger's tap is read here
      if (pointerType.current !== 'touch' || position === null || isRangeMode) {
        return
      }
      const address = addressOf(position)
      const previous = lastTap.current
      const isSecondTap =
        previous?.address === address &&
        event.timeStamp - previous.time < DOUBLE_TAP_MS
      lastTap.current = isSecondTap ? null : { address, time: event.timeStamp }
      // A second tap on the cell edits it; the first selects it
      if (isSecondTap) {
        act({ type: 'begin-edit', kind: 'edit', initial: null })
        return
      }
      act({ type: 'select', position, extend: false })
    },
    onDoubleClick: (event): void => {
      // A finger's double tap is read from its clicks
      if (
        pointerType.current === 'touch' ||
        cellOfTarget(event.target) === null
      ) {
        return
      }
      act({ type: 'begin-edit', kind: 'edit', initial: null })
    },
  }
}
