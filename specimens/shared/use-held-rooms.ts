import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

import type { HeldRoom } from './held-rooms.ts'

/** How long a finger's removal keeps the room of its item, in milliseconds: a finger has no leaving to wait for. */
const TOUCH_HOLD_MS = 1500

/** No room held. */
const NO_ROOMS: readonly HeldRoom[] = []

/**
 * Starts the pause after which the rooms of a finger's presses are let go.
 *
 * {@link useHeldRooms} calls it for a list whose last press was a finger's.
 *
 * @param letGo - What lets the rooms go.
 * @returns What stops the pause, which an effect returns as its cleanup.
 *
 * @example
 * ```ts
 * const stop = letGoAfterPause(() => { setRooms([]) })
 * ```
 */
function letGoAfterPause(letGo: () => void): () => void {
  const pause = window.setTimeout(letGo, TOUCH_HOLD_MS)
  return (): void => {
    window.clearTimeout(pause)
  }
}

/** What {@link useHeldRooms} hands the list. */
interface HeldRooms {
  /** The rooms the list holds now. */
  readonly rooms: readonly HeldRoom[]
  /** Holds the room of an item that a press has just removed. */
  readonly holdRoom: (room: HeldRoom) => void
  /** Drops all held rooms at once, such as when a whole list is cleared or replaced. */
  readonly clearRooms: () => void
  /** The handlers to spread on the box that holds the list: they tell how the pointer pressed and when it leaves. */
  readonly boxProps: {
    readonly onPointerDown: (event: PointerEvent) => void
    readonly onPointerLeave: (event: PointerEvent) => void
  }
}

/**
 * Keeps the rooms of the items a press has removed until the pointer has left the box that holds the list, or, for a
 * finger, which never leaves, 1.5 seconds after its last press. An item removed with the keyboard holds no room: the
 * focus has moved to its neighbour, and Enter there removes that one, as the reader asked.
 *
 * Specimens with destructive removal buttons in a flow (resource lists, chip rows, rule editors) call it once for the
 * box that holds their items.
 *
 * @returns The rooms held, how to hold or clear them, and the handlers for the box.
 *
 * @example
 * ```tsx
 * const { rooms, holdRoom, clearRooms, boxProps } = useHeldRooms()
 * ```
 */
export function useHeldRooms(): HeldRooms {
  const [rooms, setRooms] = useState(NO_ROOMS)
  const lastPointerType = useRef('mouse')
  const hasRooms = rooms.length > 0

  // A finger never leaves "over" anything, so its rooms are let go after a pause in its presses
  useEffect(() => {
    // Rooms of a mouse wait for the pointer to leave; a list with none, or a mouse's, has no timer
    if (hasRooms && lastPointerType.current === 'touch') {
      return letGoAfterPause(() => {
        setRooms(NO_ROOMS)
      })
    }
    return undefined
  }, [rooms, hasRooms])

  return {
    rooms,
    holdRoom: (room): void => {
      setRooms((held) => [...held, room])
    },
    clearRooms: (): void => {
      setRooms(NO_ROOMS)
    },
    boxProps: {
      onPointerDown: (event): void => {
        lastPointerType.current = event.pointerType
      },
      onPointerLeave: (event): void => {
        // A finger's lift is a leaving too, which the timer answers instead
        if (event.pointerType !== 'touch') {
          setRooms(NO_ROOMS)
        }
      },
    },
  }
}
