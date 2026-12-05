import { useEffect, useReducer } from 'react'
import type { Dispatch, RefObject } from 'react'

import { SLIDE_MS, headerReducer, initialHeaderState } from './header-model.ts'
import type { HeaderAction, HeaderState } from './header-model.ts'

/**
 * Connects the header's rules to the page: it listens to the scroll container's scroll, to focus entering and leaving
 * the header, and to the person's motion setting, feeds each to the reducer, and ends the slide the reducer starts
 * after {@link SLIDE_MS}. The menu's open and close reach the reducer through the dispatch it returns.
 *
 * The specimen calls it once, with the two elements it draws.
 *
 * @param scrollerRef - The scroll container, whose scroll offset the rules follow.
 * @param headerRef - The header, whose focus the rules follow.
 * @param isMotionReduced - Whether the person asked their system for less motion.
 * @returns The header's state and the dispatch that takes the menu's actions.
 *
 * @example
 * ```tsx
 * const [state, dispatch] = useScrollHeader(scrollerRef, headerRef, false)
 * ```
 */
export function useScrollHeader(
  scrollerRef: RefObject<HTMLElement | null>,
  headerRef: RefObject<HTMLElement | null>,
  isMotionReduced: boolean,
): [HeaderState, Dispatch<HeaderAction>] {
  const [state, dispatch] = useReducer(
    headerReducer,
    isMotionReduced,
    initialHeaderState,
  )

  // Each scroll of the container reports its offset and how far the page can go
  useEffect(() => {
    const scroller = scrollerRef.current
    // Nothing to follow before the container is on the page
    if (scroller === null) {
      return undefined
    }
    const report = (): void => {
      dispatch({
        type: 'scroll',
        top: scroller.scrollTop,
        maxTop: scroller.scrollHeight - scroller.clientHeight,
      })
    }
    scroller.addEventListener('scroll', report, { passive: true })
    return (): void => {
      scroller.removeEventListener('scroll', report)
    }
  }, [scrollerRef])

  // Focus is inside the header from the moment it enters a control until it leaves for something outside
  useEffect(() => {
    const header = headerRef.current
    // Nothing to follow before the header is on the page
    if (header === null) {
      return undefined
    }
    const enter = (): void => {
      dispatch({ type: 'focus', isInside: true })
    }
    const leave = (event: FocusEvent): void => {
      const isStillInside =
        event.relatedTarget instanceof Node &&
        header.contains(event.relatedTarget)
      // Moving from one control of the header to another is still inside
      if (!isStillInside) {
        dispatch({ type: 'focus', isInside: false })
      }
    }
    header.addEventListener('focusin', enter)
    header.addEventListener('focusout', leave)
    return (): void => {
      header.removeEventListener('focusin', enter)
      header.removeEventListener('focusout', leave)
    }
  }, [headerRef])

  // A change of the person's motion setting reaches the rules while the page is open
  useEffect(() => {
    dispatch({ type: 'motion', isReduced: isMotionReduced })
  }, [isMotionReduced])

  // A slide ends after its duration; each new slide restarts the wait
  useEffect(() => {
    // With no slide on its way there is nothing to wait for
    if (!state.isSliding) {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'slid' })
    }, SLIDE_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.isSliding, state.slideCount])

  return [state, dispatch]
}
