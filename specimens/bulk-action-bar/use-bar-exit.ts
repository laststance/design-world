import { useEffect, useState } from 'react'

import { prefersReducedMotion } from '../shared/reduced-motion-query.ts'

/** How long a bar takes to leave, in milliseconds: the time it takes to enter (`duration-150` of {@link BAR_CLASS}). */
const BAR_EXIT_MS = 150

/**
 * Tells whether the focus has been left on nothing: on the page itself, or inside a bar that is leaving (`data-leaving`),
 * whose buttons the browser lets go of at its next frame, since the bar is out of reach (`inert`) while it goes.
 *
 * The lists ask it when a selection is emptied, to know whether the focus must be put back on the list's own check box.
 *
 * @returns `true` when no control the reader could go on from holds the focus.
 *
 * @example
 * ```ts
 * if (isFocusLost()) { checkbox.focus() }
 * ```
 */
export function isFocusLost(): boolean {
  const focused = document.activeElement
  return (
    focused === document.body ||
    (focused instanceof Element && focused.closest('[data-leaving]') !== null)
  )
}

/** What {@link useBarExit} hands back. */
interface BarExit<Snapshot> {
  /** What the bar draws: the value it was last drawn from while it is open, and while it leaves; `null` once it is gone. */
  readonly shown: Snapshot | null
  /** Whether the bar has been asked to go and is still on its way out. */
  readonly isLeaving: boolean
}

/**
 * Keeps a bar on the page while it leaves. A bar that fades and rises in when it is wanted must fade and sink out when it
 * is not, and a node that is taken off the page at once has no frame to fade in. So the hook holds the value the bar was
 * last drawn from, hands it back for {@link BAR_EXIT_MS} after the bar is no longer wanted, and then lets it go. A bar
 * wanted again while it leaves is the same node, so its transition turns round in the middle. A reader who asked for
 * reduced motion gets no exit: the bar is gone at once, as the CSS also plays it without a transition.
 *
 * The floating bar and the parcel list's bar call it.
 *
 * @param current - The value the bar is drawn from now (the list's state).
 * @param isOpen - Whether the bar is wanted: something is ticked.
 * @returns The value to draw the bar from, or `null` when no bar is on the page, and whether it is leaving.
 *
 * @example
 * ```tsx
 * const { shown, isLeaving } = useBarExit(state, state.selectedIds.length > 0)
 * ```
 */
export function useBarExit<Snapshot>(
  current: Snapshot,
  isOpen: boolean,
): BarExit<Snapshot> {
  const [held, setHeld] = useState<Snapshot | null>(isOpen ? current : null)
  const [isLeaving, setIsLeaving] = useState(false)
  // The bar is wanted: hold what it is drawn from, and turn a leaving bar round. These are set while rendering, so that
  // the frame that asks the bar to go already draws the held value and the node never leaves the page
  if (isOpen) {
    // The held value follows the list while the bar is open
    if (held !== current) {
      setHeld(current)
    }
    // A bar that was leaving is wanted again
    if (isLeaving) {
      setIsLeaving(false)
    }
  } else if (held !== null && !isLeaving) {
    // No exit for a reader who asked for reduced motion: the bar goes at once
    if (prefersReducedMotion()) {
      setHeld(null)
    } else {
      setIsLeaving(true)
    }
  }
  // The leaving bar goes when its transition has run
  useEffect(() => {
    // Only a bar on its way out has a timer
    if (!isLeaving) {
      return undefined
    }
    const timer = setTimeout(() => {
      setHeld(null)
      setIsLeaving(false)
    }, BAR_EXIT_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [isLeaving])
  return { shown: isOpen ? current : held, isLeaving }
}
