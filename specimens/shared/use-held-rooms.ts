import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

import type { HeldRoom } from './held-rooms.ts'
import { holdHeight, releaseHeight } from './hold-height.ts'

/** No room held. */
const NO_ROOMS: readonly HeldRoom[] = []

/** The values of `overflow-y` of a box that scrolls its own content, and so keeps its size whatever its content does. */
const SCROLLS = /^(?:auto|scroll)$/u

/**
 * Lets the rooms go once a press that landed outside the box has done its work: a finger never leaves "over" anything,
 * so the press it makes elsewhere is the first sign that it is done with the list. A timer of 1.5 seconds let them go
 * before (#920), and the list closed up under whatever the finger was tapping then: the next row's Remove, or the field
 * below. The rooms go at the press's click, after its own handlers, so that a press that puts an item back (Undo) fills
 * the item's room before the others close up: letting them go as the press began took the list 56px up and back.
 *
 * {@link useHeldRooms} calls it while the list holds a room.
 *
 * @param isInside - Says whether a press began inside the box, a pop-up that one of its rows opened included.
 * @param letGo - What lets the rooms go.
 * @returns What stops the watch, which an effect returns as its cleanup.
 *
 * @example
 * ```ts
 * const stop = letGoAfterPressOutside((event) => event === pressedInside, () => { setRooms([]) })
 * ```
 */
function letGoAfterPressOutside(
  isInside: (event: Event) => boolean,
  letGo: () => void,
): () => void {
  let isPressOutside = false
  // The document hears a press once the box has heard it: React's handlers on the page's root run first
  const onPressStart = (event: Event): void => {
    isPressOutside = !isInside(event)
  }
  const onPressEnd = (event: Event): void => {
    // Only the click of a press that began outside lets go: a key's click has no press (a scroll's press ends in no click)
    if (isPressOutside && event instanceof MouseEvent && event.detail > 0) {
      letGo()
    }
    isPressOutside = false
  }
  document.addEventListener('pointerdown', onPressStart)
  document.addEventListener('click', onPressEnd)
  return (): void => {
    document.removeEventListener('pointerdown', onPressStart)
    document.removeEventListener('click', onPressEnd)
  }
}

/**
 * Keeps the box as tall as it is now, so that the rooms closing up later moves nothing below it. A box that scrolls its
 * own content keeps its size by itself, and is left alone.
 *
 * {@link useHeldRooms} calls it when a press holds a room.
 *
 * @param box - The box that holds the list, as its last press found it; nothing happens when there is none.
 *
 * @example
 * ```ts
 * holdBoxHeight(document.querySelector('section'))
 * ```
 */
function holdBoxHeight(box: HTMLElement | null): void {
  // Only a box that stands in the page's flow pushes what lies below it
  if (box !== null && !SCROLLS.test(getComputedStyle(box).overflowY)) {
    holdHeight(box)
  }
}

/** What {@link useHeldRooms} hands the list. */
interface HeldRooms {
  /** The rooms the list holds now. */
  readonly rooms: readonly HeldRoom[]
  /** Holds the room of an item that a press has just removed, and the box's height with it. */
  readonly holdRoom: (room: HeldRoom) => void
  /** Drops all held rooms at once, and the box's height, such as when a whole list is cleared or replaced. */
  readonly clearRooms: () => void
  /** The handlers to spread on the box that holds the list: they tell how and where the pointer pressed and when it leaves. */
  readonly boxProps: {
    readonly onPointerDown: (event: PointerEvent) => void
    readonly onPointerLeave: (event: PointerEvent) => void
  }
}

/**
 * Keeps the rooms of the items a press has removed until a mouse that pressed leaves the box that holds the list, or,
 * for a finger or a pen, which leave as they lift, until their next press outside the box has done its work. The box keeps the height it had for the
 * press until the list is cleared, so that the rooms closing up moves nothing below it (#914, #920). An item removed
 * with the keyboard holds no room: the focus has moved to its neighbour, and Enter there removes that one, as the
 * reader asked.
 *
 * A press inside the box keeps the rooms, a press in a pop-up that one of its rows opened too (React tells the box of a
 * press in its portals). So does the leave of a mouse that WebKit sends when the page scrolls under the point that a
 * finger touched: a box whose last press was a finger's lets its rooms go at a press alone.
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
  const box = useRef<HTMLElement | null>(null)
  const pressInside = useRef<Event | null>(null)
  const hasRooms = rooms.length > 0

  // The rooms wait for a press outside the box, which a finger makes where a mouse would leave
  useEffect(() => {
    // A list with no room has nothing to let go
    if (!hasRooms) {
      return undefined
    }
    return letGoAfterPressOutside(
      (event) => event === pressInside.current,
      () => {
        setRooms(NO_ROOMS)
      },
    )
  }, [hasRooms])

  return {
    rooms,
    holdRoom: (room): void => {
      holdBoxHeight(box.current)
      setRooms((held) => [...held, room])
    },
    clearRooms: (): void => {
      releaseHeight(box.current)
      setRooms(NO_ROOMS)
    },
    boxProps: {
      onPointerDown: (event): void => {
        lastPointerType.current = event.pointerType
        pressInside.current = event.nativeEvent
        box.current =
          event.currentTarget instanceof HTMLElement
            ? event.currentTarget
            : null
      },
      onPointerLeave: (event): void => {
        // A mouse that pressed lets its rooms go as it leaves; a finger's or a pen's lift, and a leave after their press, do not
        if (
          event.pointerType === 'mouse' &&
          lastPointerType.current === 'mouse'
        ) {
          setRooms(NO_ROOMS)
        }
      },
    },
  }
}
