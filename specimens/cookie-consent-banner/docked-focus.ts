/**
 * How long after a control of a docked notice takes the focus a scroll of the page is the browser's own reveal of it,
 * in ms: WebKit's comes a moment after the focus, not in the same task (issue #724).
 */
const REVEAL_WINDOW_MS = 400

/** Inputs by which the reader moves the page themselves: the hold lets go at once, and never scrolls against them. */
const READER_MOVES = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Finds the box that scrolls the page a notice is docked in: its nearest ancestor that scrolls up and down, else the
 * document's own scrolling.
 *
 * @param element - The notice's slot.
 * @returns The scroller.
 */
function pageScrollerOf(element: Element): Element {
  const view = element.ownerDocument.defaultView
  // Each ancestor, from the nearest
  for (let box = element.parentElement; box !== null; box = box.parentElement) {
    const overflow = view?.getComputedStyle(box).overflowY ?? 'visible'
    // The first box that lets its content scroll is the page's scroller
    if (overflow === 'auto' || overflow === 'scroll') {
      return box
    }
  }
  return element.ownerDocument.scrollingElement ?? element.ownerDocument.body
}

/**
 * Keeps the page still when a control of a notice docked at the window's foot takes the focus.
 *
 * The docked notice is always in view, so a focus on its controls has nothing to reveal; its controls cancel the
 * specimen's 64px of scroll padding ({@link DOCKED_CLASS}), which ended Chromium's scroll. WebKit still scrolled the page
 * about 290px a moment after a focus on a control of the two bars that stand flush with the window's foot (`sticky` at
 * `bottom: 0`), as though they stood where the page ends: the bar stayed where it was and the shop jumped under the
 * reader (issue #724; lifted 16px off the foot, it scrolled nothing). For a moment after the focus each scroll of the
 * page is put back before it is drawn (a scroll event comes before the frame is painted); the reader's own wheel, touch,
 * press or key ends the hold at once. A focus that a pointer's press gives is left alone: no engine reveals it, and a
 * scroll that follows it is the reader's or a script's (a walk over the controls that scrolls to the next one).
 *
 * {@link ConsentPage} installs it on the slot of the first layer, and calls the returned function when it unmounts.
 *
 * @param slot - The box that holds the docked notice.
 * @returns The function that takes the listener away.
 *
 * @example
 * ```ts
 * const release = holdPageOnDockedFocus(slot)
 * ```
 */
export function holdPageOnDockedFocus(slot: HTMLElement): () => void {
  const view = slot.ownerDocument.defaultView
  const listeners = new AbortController()
  let isPointerPress = false
  slot.addEventListener(
    'pointerdown',
    () => {
      isPointerPress = true
    },
    { signal: listeners.signal },
  )
  // A press ends wherever the pointer lets go
  for (const type of ['pointerup', 'pointercancel']) {
    view?.addEventListener(
      type,
      () => {
        isPointerPress = false
      },
      { capture: true, signal: listeners.signal },
    )
  }
  slot.addEventListener(
    'focusin',
    () => {
      // A document with no window has no page to hold, and a focus that a pointer's press gives reveals nothing
      if (view === null || isPointerPress) {
        return
      }
      const scroller = pageScrollerOf(slot)
      const top = scroller.scrollTop
      const hold = new AbortController()
      const putBack = (): void => {
        // Only a scroll that moved the page is undone
        if (scroller.scrollTop !== top) {
          scroller.scrollTop = top
        }
      }
      const scrollEvents =
        scroller === slot.ownerDocument.scrollingElement ? view : scroller
      scrollEvents.addEventListener('scroll', putBack, { signal: hold.signal })
      // The reader's own move ends the hold
      for (const type of READER_MOVES) {
        view.addEventListener(
          type,
          () => {
            hold.abort()
          },
          { capture: true, once: true, signal: hold.signal },
        )
      }
      const timer = view.setTimeout(() => {
        hold.abort()
      }, REVEAL_WINDOW_MS)
      hold.signal.addEventListener('abort', () => {
        view.clearTimeout(timer)
      })
      listeners.signal.addEventListener('abort', () => {
        hold.abort()
      })
    },
    { signal: listeners.signal },
  )
  return (): void => {
    listeners.abort()
  }
}
