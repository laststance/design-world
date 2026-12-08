import { Button } from '@base-ui/react/button'
import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  BUTTON_WORDS_CLASS,
  PAGE_CLASS,
  PAGE_HEADING_CLASS,
  QUIET_BUTTON_CLASS,
  STRONG_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import { useTextClock } from '../shared/use-text-clock.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BAR_CLASS,
  BAR_CONTROLS_CLASS,
  COUNTER_CLASS,
  COUNTER_NUMBER_CLASS,
  COUNTERS_CLASS,
  DASHBOARD_CLASS,
  DASHBOARD_FACE_CLASS,
  HINT_CLASS,
  LIST_ROW_CLASS,
  OVERLAY_CLASS,
  STATE_BLOCK_CLASS,
  WORD_CLASS,
  WORD_TRYING_CLASS,
} from './class-names.ts'
import { NoSignalIcon, RetryIcon } from './ConnectionIcons.tsx'
import {
  delayOf,
  initialReconnectState,
  phaseWord,
  reconnectReducer,
  RECONNECT_HINT,
} from './reconnect-model.ts'
import { ReconnectKey } from './ReconnectKey.tsx'

/** The counters of the made-up build dashboard behind the overlay. */
const COUNTERS: readonly { readonly label: string; readonly value: number }[] =
  [
    { label: 'Deployed', value: 18 },
    { label: 'Failed', value: 0 },
    { label: 'Waiting', value: 4 },
  ]

/** The rows of the dashboard's list. */
const BUILDS: readonly { readonly name: string; readonly result: string }[] = [
  { name: 'web-shell', result: 'Deployed in 41 s' },
  { name: 'api-gateway', result: 'Deployed in 38 s' },
  { name: 'worker-pool', result: 'Waiting for a slot' },
]

/**
 * Offline indicator, Blurred overlay while reconnecting: a made-up build dashboard (three counters and a short list)
 * whose connection to its data drops and comes back by itself. While it is down, an overlay blurs and dims the whole
 * dashboard past reading and holds one state block in the middle: a cut-signal icon and "Disconnected", or a turning
 * icon and "Connecting…" a step dimmer, with one constant hint underneath. The page tries again about every three
 * seconds with no button needed; the third try connects and the overlay leaves. A button, Try again now, starts a try at
 * once. The dashboard behind is inert while the overlay shows, and a live region says each change in words. A control
 * outside the overlay pauses and plays the loop, and another cuts the connection by hand. A reader who asked for less
 * motion starts with the loop stopped and the icon still. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `offline-indicator--blurred-reconnect-overlay`. The state a specimen starts in decides whether the page starts
 * disconnected (`open`) or connected.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its dashboard, its overlay and its key.
 *
 * @example
 * ```tsx
 * <ReconnectOverlay initialState="open" />
 * ```
 */
export default function ReconnectOverlay({
  initialState,
}: SpecimenProps): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    reconnectReducer,
    { initialState, isReducedMotion },
    initialReconnectState,
  )
  const dropButton = useRef<HTMLButtonElement>(null)
  const hadFocusInOverlay = useRef(false)
  // The loop ticks on one clock, which a pause stops and a change of the motion setting answers
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'tick',
    delayMs: delayOf(state),
    restartKey: state,
  })
  const isConnected = state.phase === 'connected'
  const isTrying = state.phase === 'connecting'
  // Focus that was on the overlay's button goes to the bar when the overlay leaves, never to the page's body
  useEffect(() => {
    // Only a reconnection that took the focus off the overlay's button hands it on
    if (
      isConnected &&
      hadFocusInOverlay.current &&
      document.activeElement === document.body
    ) {
      hadFocusInOverlay.current = false
      dropButton.current?.focus()
    }
  }, [isConnected])
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <div className={BAR_CLASS}>
          <h1 className={PAGE_HEADING_CLASS}>Deploy board</h1>
          <div className={BAR_CONTROLS_CLASS}>
            <Button
              className={QUIET_BUTTON_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'toggle' })
              }}
            >
              <span className={BUTTON_WORDS_CLASS}>
                {state.isPlaying ? 'Pause the loop' : 'Play the loop'}
              </span>
            </Button>
            <Button
              aria-disabled={!isConnected}
              className={QUIET_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'drop' })
              }}
              ref={dropButton}
            >
              <span className={BUTTON_WORDS_CLASS}>Cut the connection</span>
            </Button>
          </div>
        </div>
        <div className={DASHBOARD_CLASS}>
          <div className={DASHBOARD_FACE_CLASS} inert={!isConnected}>
            <ul className={COUNTERS_CLASS}>
              {COUNTERS.map((counter) => (
                <li className={COUNTER_CLASS} key={counter.label}>
                  <span className={COUNTER_NUMBER_CLASS}>{counter.value}</span>
                  <span className="text-sm text-neutral-300">
                    {counter.label}
                  </span>
                </li>
              ))}
            </ul>
            <ul>
              {BUILDS.map((build) => (
                <li className={LIST_ROW_CLASS} key={build.name}>
                  <span className="font-medium text-neutral-50">
                    {build.name}
                  </span>
                  <span>{build.result}</span>
                </li>
              ))}
            </ul>
          </div>
          {/* The overlay covers the dashboard only, so the controls above it stay in reach */}
          {isConnected ? null : (
            <div
              className={OVERLAY_CLASS}
              data-covers-by-design="the blurred reconnect overlay covers the inert dashboard while disconnected"
              data-phase={state.phase}
            >
              <div aria-hidden="true" className={STATE_BLOCK_CLASS}>
                {isTrying ? (
                  <RetryIcon className="size-10 text-neutral-300" />
                ) : (
                  <NoSignalIcon className="size-10 text-neutral-50" />
                )}
                <p className={isTrying ? WORD_TRYING_CLASS : WORD_CLASS}>
                  {phaseWord(state.phase)}
                </p>
                <p className={HINT_CLASS}>{RECONNECT_HINT}</p>
              </div>
              <Button
                aria-disabled={isTrying}
                className={STRONG_BUTTON_CLASS}
                onBlur={(event) => {
                  // Focus that moved to another control is no longer the overlay's
                  if (event.relatedTarget !== null) {
                    hadFocusInOverlay.current = false
                  }
                }}
                onClick={() => {
                  dispatch({ type: 'try-now' })
                }}
                onFocus={() => {
                  hadFocusInOverlay.current = true
                }}
              >
                <span className={BUTTON_WORDS_CLASS}>Try again now</span>
              </Button>
            </div>
          )}
        </div>
        {/* A live region that is on the page before it speaks: it says every change of the connection in words */}
        <p
          className="sr-only"
          data-open-by-design="the entry is the overlay that a lost connection raises, so the page arrives disconnected"
          role="status"
        >
          {isConnected ? 'Connected.' : phaseWord(state.phase)}
        </p>
        <ReconnectKey />
      </div>
    </AppScreen>
  )
}
