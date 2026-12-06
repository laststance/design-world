import { useEffect, useState } from 'react'

import { WHEEL_MOVE_MS } from './wheel-model.ts'

/** What the wheel needs to draw its items: whether they are in the page at all, and where they stand. */
interface WheelPresence {
  /** Whether the menu is in the page: while the wheel is open, and while its items go back after it closes. */
  readonly isMounted: boolean
  /** Whether the items stand in their places; they start on the centre and travel out, and travel back as it closes. */
  readonly isOut: boolean
}

/**
 * Works out when the wheel's menu is in the page, so that it leaves as it enters: the items travel out and fade in when
 * the wheel opens, and travel back to the centre and fade out when it closes, and only then is the menu taken away.
 * Under reduced motion there is no trip either way: the items are out the moment the wheel opens and gone the moment it
 * closes.
 *
 * The wheel calls it on every draw.
 *
 * @param isOpen - Whether the wheel is open.
 * @param isMotionReduced - Whether the person asked their system for less motion.
 * @returns Whether the menu is in the page and whether its items stand in their places.
 *
 * @example
 * ```tsx
 * const { isMounted, isOut } = useWheelPresence(state.isOpen, false)
 * ```
 */
export function useWheelPresence(
  isOpen: boolean,
  isMotionReduced: boolean,
): WheelPresence {
  const [wasOpen, setWasOpen] = useState(isOpen)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isOutAfterFrame, setIsOutAfterFrame] = useState(false)

  // The draw that closes the wheel keeps its menu in the page while the items go back, where motion is welcome
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    setIsLeaving(!isOpen && !isMotionReduced)
  }

  useEffect(() => {
    // Nothing is going back, so there is nothing to wait for
    if (!isLeaving) {
      return undefined
    }
    const timer = setTimeout(() => {
      setIsLeaving(false)
    }, WHEEL_MOVE_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [isLeaving])

  useEffect(() => {
    // Closing puts the items back, so that the next opening makes the trip again
    if (!isOpen) {
      setIsOutAfterFrame(false)
      return undefined
    }
    // The items start on the centre and leave one frame later, which is what lets the browser draw the trip
    const frame = requestAnimationFrame(() => {
      setIsOutAfterFrame(true)
    })
    return (): void => {
      cancelAnimationFrame(frame)
    }
  }, [isOpen])

  return {
    isMounted: isOpen || isLeaving,
    isOut: isMotionReduced ? isOpen : isOpen && isOutAfterFrame,
  }
}
