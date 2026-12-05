import { useEffect, useEffectEvent, useReducer, useRef } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react'

import type { SpecimenState } from '../../lib/specimen-states.ts'
import { isEscapeOfPage } from '../escape-key.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  SLIDE_MS,
  initialOffCanvasState,
  offCanvasReducer,
  wrapTabIndex,
} from './off-canvas-model.ts'
import type { OffCanvasState } from './off-canvas-model.ts'

/** The controls of the panel that Tab can reach, which the trap goes round. */
const PANEL_CONTROL_SELECTOR = 'button:not([disabled]), a[href]'

/** What {@link useOffCanvas} gives the specimen. */
export interface OffCanvasControls {
  /** The panel's state: its phase, and whether focus was given back. */
  readonly state: OffCanvasState
  /** Asks the panel to open: the menu button calls it. */
  readonly open: () => void
  /** Asks the panel to close: the Close button, the scrim, a destination and Escape call it. */
  readonly close: () => void
  /** The menu button, where focus goes back to. */
  readonly triggerRef: RefObject<HTMLButtonElement | null>
  /** The panel's own element, whose controls the Tab trap goes round. */
  readonly panelRef: RefObject<HTMLDivElement | null>
  /** The Close button, where focus goes when the panel opens. */
  readonly closeButtonRef: RefObject<HTMLButtonElement | null>
  /** The panel's key handler: it keeps Tab inside the panel while the panel is a modal one. */
  readonly onPanelKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void
}

/**
 * Holds the off canvas panel of the phone layout: its phase and the slide timer, Escape, the focus that moves into the
 * panel and back to the menu button, and the Tab trap that keeps the keyboard in the panel while it is open.
 *
 * The phone layout calls it once when it renders.
 *
 * @param initialState - The state the specimen starts in: `open` draws the panel open, `closed` draws it away.
 * @returns The panel's state, its two requests and the refs of its elements.
 *
 * @example
 * ```tsx
 * const panel = useOffCanvas('closed')
 * <button onClick={panel.open} ref={panel.triggerRef}>Menu</button>
 * ```
 */
export function useOffCanvas(initialState: SpecimenState): OffCanvasControls {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(offCanvasReducer, undefined, () =>
    initialOffCanvasState(initialState === 'open', isMotionReduced),
  )
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  // A slide ends when its time is up; the style sheet's duration is the same number
  useEffect(() => {
    // Only a slide in progress has a timer
    if (state.phase !== 'opening' && state.phase !== 'closing') {
      return undefined
    }
    const timer = window.setTimeout(() => {
      dispatch({ type: 'settled' })
    }, SLIDE_MS)
    return (): void => {
      window.clearTimeout(timer)
    }
  }, [state.phase])

  const closeOnEscape = useEffectEvent((event: KeyboardEvent): void => {
    // Every other key is the page's
    if (isEscapeOfPage(event)) {
      dispatch({ type: 'close' })
    }
  })

  useEffect(() => {
    // A panel that is closed, or on its way out, has nothing to close
    if (state.phase !== 'open' && state.phase !== 'opening') {
      return undefined
    }
    document.addEventListener('keydown', closeOnEscape)
    return (): void => {
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [state.phase])

  const moveFocus = useEffectEvent((): void => {
    // The panel asks for focus on its Close button, and a closed panel asks for it back on the menu button
    if (state.focusRequest === 'panel') {
      closeButtonRef.current?.focus()
    } else if (state.focusRequest === 'trigger') {
      triggerRef.current?.focus()
    }
  })

  useEffect(() => {
    // The first render makes no request, and the reader's focus stays where it is
    if (state.focusRequestCount > 0) {
      moveFocus()
    }
  }, [state.focusRequestCount])

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    // Only a Tab press is the trap's
    if (event.key !== 'Tab' || panelRef.current === null) {
      return
    }
    const controls = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(PANEL_CONTROL_SELECTOR),
    )
    const target = wrapTabIndex(
      controls.findIndex((control) => control === document.activeElement),
      controls.length,
      event.shiftKey,
    )
    // The browser's own move stays inside the panel, so only a wrap is taken over
    if (target !== null) {
      event.preventDefault()
      controls[target]?.focus()
    }
  }

  return {
    state,
    open: (): void => {
      dispatch({ type: 'open' })
    },
    close: (): void => {
      dispatch({ type: 'close' })
    },
    triggerRef,
    panelRef,
    closeButtonRef,
    onPanelKeyDown,
  }
}
