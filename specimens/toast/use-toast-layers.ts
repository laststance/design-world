import { useEffect, useState } from 'react'

import type { UndoToast } from './undo-model.ts'

/** How long a toast takes to come in and to go out, in milliseconds: the time of `duration-200` in the card's class. */
const TOAST_MOVE_MS = 200

/** Where a toast is in its short life: coming in, standing in its place, or going out. */
export type ToastPhase = 'entering' | 'shown' | 'leaving'

/** One toast the page draws: the toast and where it is in its life. */
interface ToastLayer {
  /** The toast. */
  readonly toast: UndoToast
  /** Whether it is coming in, standing, or going out. */
  readonly phase: ToastPhase
}

/**
 * Keeps a toast on the page while it goes out, and draws a toast that replaces another over the one that leaves, so that
 * a toast comes and goes as a move and never in one frame. A toast that arrives is out of its place for one frame and then
 * fades and rises in; a toast that is closed, ends by itself or is replaced fades and sinks out while it is `inert`, and is
 * taken away when the move is over. A toast that is in the page when the specimen opens stands in its place with no
 * entrance, so that axe, the hit areas and the stills read a settled page. For a reader who asked for less motion a toast
 * is in place the moment it comes and gone the moment it goes (`DESIGN.md`, "A part that arrives and a part that leaves
 * cross-fade").
 *
 * The undo toast specimen calls it on every draw.
 *
 * @param toast - The toast that is wanted now, or `null` when none is.
 * @param isMotionReduced - Whether the person asked their system for less motion.
 * @returns The toasts to draw, the ones that are going out first and the one that is wanted last.
 *
 * @example
 * ```tsx
 * const layers = useToastLayers(state.toast, false)
 * ```
 */
export function useToastLayers(
  toast: UndoToast | null,
  isMotionReduced: boolean,
): readonly ToastLayer[] {
  const [current, setCurrent] = useState(toast)
  const [leaving, setLeaving] = useState<readonly UndoToast[]>([])
  const [isInPlace, setIsInPlace] = useState(true)

  // The draw that brings another toast, or none, settles what the hook keeps, so that its first frame is already right
  if (toast?.serial !== current?.serial) {
    setCurrent(toast)
    // The toast that was there goes out through a move, except for a person who asked for less motion
    if (current !== null && !isMotionReduced) {
      setLeaving([...leaving, current])
    }
    // A toast that comes stands out of its place for one frame, which is what lets the browser draw the trip in
    setIsInPlace(toast === null || isMotionReduced)
  }

  useEffect(() => {
    // A toast that is away or already in its place has nothing to come to
    if (current === null || isInPlace) {
      return undefined
    }
    const frame = requestAnimationFrame(() => {
      setIsInPlace(true)
    })
    return (): void => {
      cancelAnimationFrame(frame)
    }
  }, [current, isInPlace])

  useEffect(() => {
    // Nothing is going out, so there is nothing to wait for
    if (leaving.length === 0) {
      return undefined
    }
    const timer = setTimeout(() => {
      setLeaving([])
    }, TOAST_MOVE_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [leaving])

  const layers: ToastLayer[] = leaving.map((gone) => ({
    toast: gone,
    phase: 'leaving',
  }))
  // The toast that is wanted stands last, over the ones that go
  if (current !== null) {
    layers.push({ toast: current, phase: isInPlace ? 'shown' : 'entering' })
  }
  return layers
}
