import { Button } from '@base-ui/react/button'
import { useEffect, useId, useReducer, useRef } from 'react'
import type { FocusEvent, KeyboardEvent, ReactElement } from 'react'

import type { SpecimenState } from '../../lib/specimen-states.ts'
import { isEscapeOfPage } from '../escape-key.ts'
import { handFocus } from '../shared/hand-focus.ts'
import { canHover } from '../shared/pointer-kind.ts'

import { PRODUCT_DESTINATIONS } from './bar-content.ts'
import {
  arrowStop,
  hasScrolledAway,
  initialBarMenuState,
  LEAVE_GRACE_MS,
  nextBarMenuState,
} from './bar-menu-model.ts'
import {
  BAR_DROPDOWN_ITEM_CLASS,
  DESTINATION_CLASS,
  GIVE_CLASS,
  PANEL_FACE_CLASS,
  PANEL_FRAME_CLASS,
} from './class-names.ts'

/**
 * An area that takes the focus only for a press on it and takes no press of its own: the fake application's main,
 * `tabIndex={-1}` (`popover-focus.ts` reads such an area the same way).
 */
const PRESS_ONLY_FOCUS =
  '[tabindex="-1"]:not(a[href], button, input, select, textarea, summary)'

/** What {@link BarDropdown} needs. */
interface BarDropdownProps {
  /** The state the specimen starts in: `open` starts with the panel showing. */
  readonly initialState: SpecimenState
}

/**
 * The bar's "Product" dropdown: a button with `aria-expanded` that opens a panel of four destinations, each a title
 * over one line. It opens when a mouse or a pen hovers it, and on a press, a tap, Enter or Space; a hover that is
 * followed by a press pins it at the moment of the press (a mouse button that goes down on the trigger, wherever it
 * comes up), so that the reader is not shut out of what they were reading. It stays open while the
 * pointer crosses the gap into the panel, and closes on Escape and when a destination is chosen (the focus going back to
 * the button, never to the page body), on a press elsewhere, when the page scrolls, and when the focus leaves. While it
 * is open, ArrowDown and ArrowUp move the focus from the trigger through the destinations and back, and scroll nothing:
 * every focus it moves stands in the sticky bar, in view, so none asks the browser to scroll (issue #875).
 *
 * The bar renders it as the first item of its list at 768px and above.
 *
 * @param props - The state the specimen starts in.
 * @returns The trigger with its panel.
 *
 * @example
 * ```tsx
 * <BarDropdown initialState="closed" />
 * ```
 */
export function BarDropdown({ initialState }: BarDropdownProps): ReactElement {
  const [state, dispatch] = useReducer(
    nextBarMenuState,
    initialState,
    initialBarMenuState,
  )
  const frameRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const leaveTimer = useRef<number | undefined>(undefined)
  // Whether the press that is under the pointer now has pinned the panel already: set at its start, read by the click that ends it
  const pinnedByThisPress = useRef(false)
  const panelId = useId()

  // A press anywhere else on the page, or a scroll of it, puts the panel away; the listeners stand only while the panel does
  useEffect(() => {
    // A closed panel has nothing to put away
    if (!state.isOpen) {
      return undefined
    }
    const closeOnOutsidePress = (event: PointerEvent): void => {
      // A press on the trigger or the panel belongs to them
      if (
        event.target instanceof Node &&
        frameRef.current?.contains(event.target) === true
      ) {
        return
      }
      dispatch('outside-press')
    }
    // The page scrolls inside the screen's main area; where it stood when the panel opened is the place to measure from
    const scroller = frameRef.current?.closest('main') ?? null
    const topWhenOpened = scroller?.scrollTop ?? 0
    // A scroll does not bubble, so it is taken in the capture phase; only a real move of the page puts the panel away
    const closeOnScroll = (): void => {
      // A page that moved a few px (a browser bringing a control into view) leaves the panel where it is
      if (hasScrolledAway(topWhenOpened, scroller?.scrollTop ?? 0)) {
        dispatch('scroll')
      }
    }
    document.addEventListener('pointerdown', closeOnOutsidePress)
    document.addEventListener('scroll', closeOnScroll, {
      capture: true,
      passive: true,
    })
    return (): void => {
      document.removeEventListener('pointerdown', closeOnOutsidePress)
      document.removeEventListener('scroll', closeOnScroll, true)
    }
  }, [state.isOpen])

  // A grace period that is still running when the bar goes must not fire into nothing
  useEffect(
    () => (): void => {
      window.clearTimeout(leaveTimer.current)
    },
    [],
  )

  const enter = (pointerType: string): void => {
    // A finger comes and goes with its tap: only a mouse or a pen hovers
    if (!canHover(pointerType)) {
      return
    }
    window.clearTimeout(leaveTimer.current)
    dispatch('hover-enter')
  }

  const leave = (pointerType: string): void => {
    // A finger comes and goes with its tap: only a mouse or a pen hovers
    if (!canHover(pointerType)) {
      return
    }
    leaveTimer.current = window.setTimeout(() => {
      dispatch('hover-leave')
    }, LEAVE_GRACE_MS)
  }

  const pinOnPress = (pointerType: string): void => {
    // Only a mouse or a pen that hovered the panel open pins it by a press: a closed panel or a pinned one waits for the click
    pinnedByThisPress.current =
      canHover(pointerType) && state.isOpen && !state.isPinned
    // A press on a panel that only the hover opened holds it open, whether or not the button comes up on the trigger
    if (pinnedByThisPress.current) {
      dispatch('press')
    }
  }

  const toggleOnClick = (): void => {
    // The click that ends a press that pinned the panel has nothing left to do: a second press would close it
    if (pinnedByThisPress.current) {
      pinnedByThisPress.current = false
      return
    }
    dispatch('press')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // A key starts something new: a press that was let go elsewhere has no click left to swallow
    pinnedByThisPress.current = false
    // An arrow in the open panel walks its stops and scrolls nothing
    if (state.isOpen && moveByArrow(event)) {
      return
    }
    // Only an Escape of the page, with something to close, is the dropdown's
    if (!isEscapeOfPage(event.nativeEvent) || !state.isOpen) {
      return
    }
    dispatch('escape')
    // The bar is sticky: a focus that scrolled its button into view would move the page under the bar (issue #875)
    handFocus(triggerRef.current, { preventScroll: true })
  }

  const moveByArrow = (event: KeyboardEvent<HTMLDivElement>): boolean => {
    const stops = [
      triggerRef.current,
      ...(frameRef.current?.querySelectorAll('a') ?? []),
    ]
    const next = arrowStop(
      event.key,
      stops.findIndex((stop) => stop === document.activeElement),
      stops.length,
    )
    // A key that is no arrow, or an arrow with a modifier, is left to the page
    if (next === null || event.altKey || event.ctrlKey || event.metaKey) {
      return false
    }
    event.preventDefault()
    // Every stop stands in the sticky bar, in view: a focus that scrolled it into view would move the page under the bar,
    // which Chromium and WebKit do for a stuck control inside the 64px scroll padding (issue #875)
    stops[next]?.focus({ preventScroll: true })
    return true
  }

  const closeWhenFocusLeaves = (event: FocusEvent<HTMLDivElement>): void => {
    const next = event.relatedTarget
    // A focus that goes to another control outside the dropdown closes it. One that goes nowhere, or to an area that takes
    // the focus only for a press on it (the screen's main, where Safari puts the focus of a press on a destination, which
    // it never focuses), is a press, which the press's own listener answers: closed here, the panel was gone before the
    // click of a pick (issue #594)
    if (
      next instanceof Element &&
      !event.currentTarget.contains(next) &&
      !next.matches(PRESS_ONLY_FOCUS)
    ) {
      dispatch('focus-left')
    }
  }

  return (
    <div
      className="relative"
      onBlur={closeWhenFocusLeaves}
      onKeyDown={handleKeyDown}
      onPointerEnter={(event) => {
        enter(event.pointerType)
      }}
      onPointerLeave={(event) => {
        leave(event.pointerType)
      }}
      ref={frameRef}
    >
      <Button
        aria-controls={panelId}
        aria-expanded={state.isOpen}
        className={BAR_DROPDOWN_ITEM_CLASS}
        data-popup-open={state.isOpen ? '' : undefined}
        data-specimen-start=""
        onClick={toggleOnClick}
        onPointerDown={(event) => {
          pinOnPress(event.pointerType)
        }}
        ref={triggerRef}
      >
        <span className={GIVE_CLASS}>
          Product
          <svg
            aria-hidden="true"
            className="size-4 shrink-0 fill-none stroke-current stroke-2 motion-safe:transition-transform motion-safe:duration-150 group-data-popup-open:rotate-180"
            viewBox="0 0 24 24"
          >
            <path
              d="m7 10 5 5 5-5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </Button>
      <div
        className={PANEL_FRAME_CLASS}
        data-open={state.isOpen ? '' : undefined}
        data-specimen-overlay=""
        id={panelId}
        inert={!state.isOpen}
      >
        <div className={PANEL_FACE_CLASS}>
          <ul aria-label="Product pages" className="grid">
            {PRODUCT_DESTINATIONS.map((destination) => (
              <li key={destination.id}>
                <a
                  className={DESTINATION_CLASS}
                  href="#article"
                  onClick={(event) => {
                    // A pick leads nowhere in a picture of a site and closes the panel, which goes inert: the focus goes
                    // back to Product, never to the page body (a jump to the article would take it off again; issue #594)
                    event.preventDefault()
                    dispatch('choose')
                    handFocus(triggerRef.current, { preventScroll: true })
                  }}
                >
                  <span className="text-sm font-medium text-neutral-50 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]">
                    {destination.title}
                  </span>
                  <span className="text-sm text-neutral-300">
                    {destination.text}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
