import { useEffect, useState } from 'react'

/** How long a notice takes to leave, in milliseconds: the time it takes to come in (`duration-200` of {@link DOCKED_CLASS}). */
export const NOTICE_MOVE_MS = 200

/** What {@link useNoticePresence} hands back. */
interface NoticePresence {
  /** Whether the notice is in the page: while the first layer shows, and while the notice goes out. */
  readonly isMounted: boolean
  /** Whether the notice stands in its place; it is out of it while it goes and for the frame before it comes back. */
  readonly isInPlace: boolean
}

/**
 * Works out when the first layer is in the page, so that it leaves as it comes: it fades and sinks out when the reader
 * answers, and only then is it taken away, and it fades and rises in when "Cookie settings" brings it back. A specimen
 * that arrives with the notice open draws it in place at once, with no entrance. Under reduced motion there is no trip
 * either way: the notice is in place the moment it comes and gone the moment it goes. A notice wanted again while it
 * leaves is the same node, so its transition turns round from where it is.
 *
 * The page that holds the first layer calls it on every draw.
 *
 * @param isShown - Whether the first layer is wanted: before an answer, or after "Cookie settings".
 * @param isMotionReduced - Whether the person asked their system for less motion.
 * @returns Whether the notice is in the page and whether it stands in its place.
 *
 * @example
 * ```tsx
 * const { isMounted, isInPlace } = useNoticePresence(isFirstLayerShown(state), false)
 * ```
 */
export function useNoticePresence(
  isShown: boolean,
  isMotionReduced: boolean,
): NoticePresence {
  const [wasShown, setWasShown] = useState(isShown)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isInPlace, setIsInPlace] = useState(isShown)

  // The draw that hides or shows the notice settles what the hook keeps, so that its first frame is already right
  if (isShown !== wasShown) {
    setWasShown(isShown)
    // A notice goes out through a transition, except for a person who asked for less motion
    setIsLeaving(!isShown && !isMotionReduced)
    // A notice that goes leaves its place at once; one that comes back is in place from its first frame only without motion
    setIsInPlace(isShown && isMotionReduced)
  }

  useEffect(() => {
    // Nothing is going out, so there is nothing to wait for
    if (!isLeaving) {
      return undefined
    }
    const timer = setTimeout(() => {
      setIsLeaving(false)
    }, NOTICE_MOVE_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [isLeaving])

  useEffect(() => {
    // A notice that is away or already in place has nothing to come to
    if (!isShown || isInPlace) {
      return undefined
    }
    // The notice is drawn out of its place for one frame, which is what lets the browser draw the trip in
    const frame = requestAnimationFrame(() => {
      setIsInPlace(true)
    })
    return (): void => {
      cancelAnimationFrame(frame)
    }
  }, [isShown, isInPlace])

  return { isMounted: isShown || isLeaving, isInPlace }
}
