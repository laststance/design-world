import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { prefersReducedMotion } from '../shared/reduced-motion-query.ts'

import { readOffsets } from './stack-dom.ts'
import { STACK_CARDS, statusesOf } from './stack-model.ts'
import type { CardStatus } from './stack-model.ts'

/** What the hook gives the pile. */
interface StackStatuses {
  /** Where each card stands, in the pile's order. */
  readonly statuses: readonly CardStatus[]
  /** The scroll box's scroll handler. */
  readonly onScroll: () => void
  /** Scrolls the box back to its first card: smoothly, unless the reader asked for reduced motion. */
  readonly backToFirstCard: () => void
}

/**
 * Tells whether two lists of statuses say the same, so that a scroll that changes no card's status renders nothing.
 *
 * @param first - One list.
 * @param second - The other.
 * @returns Whether every place holds the same status.
 */
function isSame(
  first: readonly CardStatus[],
  second: readonly CardStatus[],
): boolean {
  return (
    first.length === second.length &&
    first.every((status, index) => status === second[index])
  )
}

/**
 * Keeps the status of each card of the pile (arriving, stuck, covered) up to date as the scroll box scrolls. The scroll
 * handler waits for the next frame before it reads the positions, so that a fast scroll reads them once a frame and
 * never more.
 *
 * The stacking cards specimen calls it once, with the ref of its scroll box.
 *
 * @param scrollerRef - The scroll box.
 * @returns The statuses, the scroll handler and the control that goes back to the first card.
 *
 * @example
 * ```tsx
 * const stack = useStackStatuses(scrollerRef)
 * return <div onScroll={stack.onScroll} ref={scrollerRef}>…</div>
 * ```
 */
export function useStackStatuses(
  scrollerRef: RefObject<HTMLElement | null>,
): StackStatuses {
  const [statuses, setStatuses] = useState<readonly CardStatus[]>(() =>
    // At the start of the scroll the first card is where it sticks and the rest are on their way
    STACK_CARDS.map((_, index) => (index === 0 ? 'stuck' : 'arriving')),
  )
  const frame = useRef(0)

  const read = useCallback((): void => {
    frame.current = 0
    const scroller = scrollerRef.current
    // A box that is gone has nothing to read
    if (scroller === null) {
      return
    }
    const next = statusesOf(readOffsets(scroller))
    // A scroll that moved no card across its place changes nothing to draw
    setStatuses((current) => (isSame(current, next) ? current : next))
  }, [scrollerRef])

  const onScroll = useCallback((): void => {
    // A frame is already on its way to read the positions
    if (frame.current !== 0) {
      return
    }
    frame.current = requestAnimationFrame(read)
  }, [read])

  const backToFirstCard = useCallback((): void => {
    scrollerRef.current?.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    })
  }, [scrollerRef])

  // A page that goes away drops the frame it was waiting for
  useEffect(
    () => (): void => {
      cancelAnimationFrame(frame.current)
    },
    [],
  )

  return { statuses, onScroll, backToFirstCard }
}
