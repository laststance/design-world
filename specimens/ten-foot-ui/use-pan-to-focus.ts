import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'

import { SCREEN_WIDTH, tileOf } from './tv-data.ts'
import type { TvState } from './tv-model.ts'
import { panTargetFor } from './tv-pan.ts'
import type { PanView } from './tv-pan.ts'

/** The box the opened screen covers: the whole frame, which the window centres, so that its words are in view. */
const WHOLE_SCREEN = { leftUnits: 0, widthUnits: SCREEN_WIDTH } as const

/**
 * Keeps the focused tile in view of the window the TV screen scrolls in: after a press moves the ring, scrolls a row, or
 * opens a screen, it scrolls the window to the tile (to the middle of the screen while one is open), and does not scroll
 * when the tile is in view already or when the window is as wide as the screen.
 *
 * The move is smooth where the window's CSS says so (`scroll-behavior`, under no preference for reduced motion) and at
 * once otherwise. The first scroll, as the specimen opens, is at once, so that the screen is never seen coming from the
 * left. It scrolls the window and no other box: `scrollIntoView` would scroll the page as well.
 *
 * The TV screen calls it with its state.
 *
 * @param state - The TV's state: where the ring is, how far its row is scrolled, and whether a screen is open.
 * @returns The ref to put on the window, the box that scrolls (the grid, `overflow-x-auto`).
 *
 * @example
 * ```tsx
 * const windowRef = usePanToFocus(state)
 * // <div ref={windowRef} className="overflow-x-auto">…</div>
 * ```
 */
export function usePanToFocus(
  state: TvState,
): RefObject<HTMLDivElement | null> {
  const windowRef = useRef<HTMLDivElement | null>(null)
  const isFirstPan = useRef(true)
  const focused = tileOf(state.focusedId)
  // The tile stands where its row has scrolled to, in units: the model's place, not the browser's, which eases over 150ms
  const leftUnits = focused.x - state.scrolls[focused.row]
  const widthUnits = focused.width
  const isScreenOpen = state.openedId !== null

  useLayoutEffect(() => {
    const scroller = windowRef.current
    // Nothing is drawn yet
    if (scroller === null) {
      return
    }
    const view: PanView = {
      // An open screen covers the whole frame, and its words stand in the middle
      ...(isScreenOpen ? WHOLE_SCREEN : { leftUnits, widthUnits }),
      windowPx: scroller.clientWidth,
      framePx: scroller.scrollWidth,
      scrollPx: scroller.scrollLeft,
    }
    scroller.scrollTo({
      left: panTargetFor(view),
      // The first scroll is at once; the next ones follow the window's own `scroll-behavior`
      behavior: isFirstPan.current ? 'instant' : 'auto',
    })
    isFirstPan.current = false
  }, [leftUnits, widthUnits, isScreenOpen])

  return windowRef
}
