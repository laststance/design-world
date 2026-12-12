import { useEffect, useReducer, useRef, useState } from 'react'
import type { PointerEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocusWherePressed } from '../shared/hand-focus.ts'

import {
  AT_TOP_TOUCH_CLASS,
  AWAY_FROM_TOP_TOUCH_CLASS,
  BUTTON_CLASS,
  COLUMN_CLASS,
  ERROR_CLASS,
  HEADER_CLASS,
  INDICATOR_CLASS,
  INDICATOR_ICON_CLASS,
  LIST_LAYER_CLASS,
  NEW_TAG_CLASS,
  PAGE_CLASS,
  REFRESH_BUTTON_CLASS,
  ROW_CLASS,
  ROW_META_CLASS,
  ROW_TITLE_CLASS,
  SCROLLER_CLASS,
  STATUS_PANEL_CLASS,
  WINDOW_CLASS,
} from './class-names.ts'
import { DemoControls } from './DemoControls.tsx'
import {
  REFRESH_MS,
  THRESHOLD_PX,
  indicatorWordsOf,
  initialRefreshState,
  phaseNameOf,
  refreshReducer,
} from './refresh-model.ts'
import { RefreshIcon } from './RefreshIcon.tsx'
import { StateKey } from './StateKey.tsx'

/** A pull under way: the pointer that started it and where it touched down. */
interface Gesture {
  readonly pointerId: number
  readonly startY: number
}

/** The elements of the list that take a press of their own, on which no pull starts. */
const OWN_PRESS_SELECTOR = 'button, a, input, label'

/**
 * Pull to refresh: a board of made-up workshop notices in a scroller that a finger or a mouse pulls down from its top.
 * The list follows the pull at half its travel, an indicator above it turns and says "Pull down to refresh", then
 * "Release to refresh" past the threshold; a release there refreshes the board, and a release short of it springs the
 * list back. The Refresh button beside the title does the same refresh for the keyboard and the mouse. A refresh brings
 * new notices marked New, finds nothing new, or fails with Try again (a demo switch makes it fail); a status panel names
 * the phase, a live region says the outcome, and a key under the page holds every phase still.
 *
 * The specimen takes the pull from pointer events, the mouse's and the finger's alike. At the top of the list a finger
 * may slide sideways or scroll on (`touch-action: pan-x pan-down`), so that the browser leaves a downward pull to the
 * specimen and never starts its own refresh of the page; away from the top the finger scrolls the list both ways.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `pull-to-refresh--notice-board`.
 * The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its board, its demo controls and its key.
 *
 * @example
 * ```tsx
 * <PullToRefresh />
 * ```
 */
export default function PullToRefresh(): ReactElement {
  const [state, dispatch] = useReducer(
    refreshReducer,
    undefined,
    initialRefreshState,
  )
  const [isAtTop, setIsAtTop] = useState(true)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const gestureRef = useRef<Gesture | null>(null)

  // A refresh on its way holds one timer, which ends it after the wait a real request would take
  useEffect(() => {
    // At rest there is no refresh to end
    if (state.phase !== 'refreshing') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'settle' })
    }, REFRESH_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.phase])

  const isDragging = state.phase === 'pulling' || state.phase === 'armed'
  const indicatorWords = indicatorWordsOf(state.phase)

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <div className={COLUMN_CLASS}>
          <div className={HEADER_CLASS}>
            <h1 className="text-xl font-semibold text-neutral-50">
              Workshop notices
            </h1>
            <button
              className={REFRESH_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'refresh' })
              }}
              type="button"
            >
              <RefreshIcon className="size-5" />
              Refresh
            </button>
          </div>
          <p className="text-sm text-neutral-300">
            Pull the list down from its top with a finger or the mouse, and let
            go once it says Release to refresh. The Refresh button does the
            same.
          </p>
          <DemoControls
            isFailNext={state.failNext}
            onStartOver={() => {
              dispatch({ type: 'restart' })
              scrollerRef.current?.scrollTo({ top: 0 })
            }}
            onToggleFailure={() => {
              dispatch({ type: 'toggle-failure' })
            }}
          />
          <div className={STATUS_PANEL_CLASS}>
            <p className="text-neutral-300">
              State:{' '}
              <strong
                className="text-neutral-50"
                data-refresh-phase={state.phase}
              >
                {phaseNameOf(state.phase)}
              </strong>
            </p>
            <p
              aria-live="polite"
              className="mt-1 text-neutral-100"
              role="status"
            >
              {state.announcement}
            </p>
          </div>
          <div className={WINDOW_CLASS}>
            <div aria-hidden="true" className={INDICATOR_CLASS}>
              <RefreshIcon
                className={`${INDICATOR_ICON_CLASS} ${state.phase === 'refreshing' ? 'motion-safe:animate-spin' : ''}`}
                turn={
                  state.phase === 'refreshing'
                    ? 0
                    : Math.round((state.pull / THRESHOLD_PX) * 270)
                }
              />
              <span>{indicatorWords}</span>
            </div>
            <div
              aria-label="Workshop notices, pull down to refresh"
              className={`${SCROLLER_CLASS} ${isAtTop ? AT_TOP_TOUCH_CLASS : AWAY_FROM_TOP_TOUCH_CLASS}`}
              onPointerCancel={(event) => {
                // Only the pointer that started the pull ends it
                if (gestureRef.current?.pointerId === event.pointerId) {
                  gestureRef.current = null
                  dispatch({ type: 'cancel' })
                }
              }}
              onPointerDown={(event) => {
                gestureRef.current = gestureOf(event, scrollerRef.current)
              }}
              onPointerMove={(event) => {
                const gesture = gestureRef.current
                // A move of another pointer, or with no pull under way, is no pull
                if (gesture?.pointerId !== event.pointerId) {
                  return
                }
                dispatch({
                  type: 'pull',
                  distance: event.clientY - gesture.startY,
                })
              }}
              onPointerUp={(event) => {
                // Only the pointer that started the pull ends it
                if (gestureRef.current?.pointerId === event.pointerId) {
                  gestureRef.current = null
                  dispatch({ type: 'release' })
                }
              }}
              onScroll={(event) => {
                setIsAtTop(event.currentTarget.scrollTop <= 0)
              }}
              ref={scrollerRef}
              role="region"
              tabIndex={0}
            >
              <div
                className={LIST_LAYER_CLASS}
                data-dragging={isDragging ? '' : undefined}
                style={{ transform: `translateY(${String(state.pull)}px)` }}
              >
                {state.phase === 'failed' ? (
                  <div className={ERROR_CLASS}>
                    <p>
                      The refresh failed. The notices below are as they were.
                    </p>
                    <button
                      className={BUTTON_CLASS}
                      onClick={() => {
                        // Try again goes with the failure it answers, so the focus goes on to the notices and never
                        // falls to the page body (#874: Firefox on a Mac left it there after a tap)
                        handFocusWherePressed(scrollerRef.current)
                        dispatch({ type: 'refresh' })
                      }}
                      type="button"
                    >
                      Try again
                    </button>
                  </div>
                ) : null}
                <ul aria-label="Notices, newest first">
                  {state.notices.map((notice) => (
                    <li className={ROW_CLASS} key={notice.id}>
                      <div className="min-w-0">
                        <p className={ROW_TITLE_CLASS}>{notice.title}</p>
                        <p className={ROW_META_CLASS}>
                          {notice.from}, {notice.when}
                        </p>
                      </div>
                      {state.newIds.includes(notice.id) ? (
                        <span className={NEW_TAG_CLASS}>New</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}

/**
 * Starts a pull where one may start: with the main button of a mouse or with a finger, on the list and not on a control
 * of its own, while the list is at its top. A mouse's press is kept from selecting text, and the pointer is held by the
 * scroller so that a pull that leaves it still follows.
 *
 * Called by the scroller's `pointerdown`.
 *
 * @param event - The press.
 * @param scroller - The scroller, `null` before it is on the page.
 * @returns The pull it starts, or `null` where none may start.
 */
function gestureOf(
  event: PointerEvent<HTMLDivElement>,
  scroller: HTMLDivElement | null,
): Gesture | null {
  const target = event.target
  // A press on a control of the list, with another button, or below the top starts no pull
  if (
    scroller === null ||
    event.button !== 0 ||
    scroller.scrollTop > 0 ||
    (target instanceof Element && target.closest(OWN_PRESS_SELECTOR) !== null)
  ) {
    return null
  }
  // A mouse's drag would select the words it passes over
  if (event.pointerType === 'mouse') {
    event.preventDefault()
  }
  scroller.setPointerCapture(event.pointerId)
  return { pointerId: event.pointerId, startY: event.clientY }
}
