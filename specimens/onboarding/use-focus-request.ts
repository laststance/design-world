import { useEffect } from 'react'
import type { RefObject } from 'react'

import { handFocusWherePressed } from '../shared/hand-focus.ts'

/** The selector of the one element of the specimen that takes focus after a press moves the panel on. */
const FOCUS_TARGET = '[data-onboarding-focus]'

/**
 * Moves focus to the marked heading (or the button that brings the panel back) each time the specimen asks for it, so
 * that a keyboard and a screen reader user who pressed Next land on the new step instead of on a button that has gone.
 *
 * Both onboarding specimens call it with the `focusRequest` counter of their state. The counter is 0 until the reader's
 * first press, so the page does not take focus when it opens. Exactly one element carries the mark at a time: the open
 * step's heading, the notice's heading, or the Show checklist button.
 *
 * @param containerRef - The ref of the element that holds the panel.
 * @param request - The state's `focusRequest`: it grows by one each time focus has to move.
 *
 * @example
 * ```tsx
 * useFocusRequest(rootRef, state.focusRequest)
 * ```
 */
export function useFocusRequest(
  containerRef: RefObject<HTMLElement | null>,
  request: number,
): void {
  useEffect(() => {
    // The first draw is no request: a page that opens with focus on a heading would skip what stands before it
    if (request === 0) {
      return
    }
    // The press that asked keeps the page where it stands; a key brings the target into view
    handFocusWherePressed(
      containerRef.current?.querySelector<HTMLElement>(FOCUS_TARGET),
    )
  }, [containerRef, request])
}
