import { Button } from '@base-ui/react/button'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  BUTTON_WORDS_CLASS,
  PAGE_CLASS,
  PAGE_HEADING_CLASS,
  STRONG_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'
import { RadioRow } from '../shared/RadioRow.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  initialOutlinedState,
  OUTLINED_DURATION_MS,
  outlinedReducer,
} from './outlined-model.ts'
import type { ToastKind } from './outlined-model.ts'
import { OutlinedKey } from './OutlinedKey.tsx'
import { OutlinedToast } from './OutlinedToast.tsx'
import {
  HOLD_BOX_CLASS,
  HOLD_ROW_CLASS,
  LIVE_BOX_CLASS,
  TOAST_SLOT_CLASS,
} from './toast-class-names.ts'
import { useToastLifetime } from './use-toast-lifetime.ts'

/** The outcomes the reader can choose, in the order the row shows them. */
const OUTCOMES: readonly {
  readonly value: ToastKind
  readonly label: string
}[] = [
  { value: 'success', label: 'Saved' },
  { value: 'error', label: 'Failed' },
  { value: 'warning', label: 'Too long' },
]

/**
 * Toast, Outlined toast with a corner badge: a made-up profile page whose Save name button raises a short message. The
 * whole outline and the words take the outcome's colour, and a round badge half outside the top-left corner carries its
 * mark (a check, a cross, an exclamation), so that the meaning shows from the border before the words are read and
 * never from colour alone. A cross at the top-right closes it; the time (six seconds) waits while the pointer is over
 * the toast or the focus is inside it; a box turns the timer off for a reader who needs longer. The message goes into a
 * live region that is on the page before the words come: a polite one for success and warning, an assertive one for a
 * failure. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `toast--outlined-success-badge`. The state a specimen starts in decides whether a toast is on screen, held, at the
 * start.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its page, its toast host and its key.
 *
 * @example
 * ```tsx
 * <OutlinedBadge initialState="open" />
 * ```
 */
export default function OutlinedBadge({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    outlinedReducer,
    initialState,
    initialOutlinedState,
  )
  const saveButton = useRef<HTMLButtonElement>(null)
  const { isPaused, holdProps } = useToastLifetime({
    isShown: state.shown !== null,
    durationMs: OUTLINED_DURATION_MS,
    isHeld: state.isHeld,
    restartKey: state.shown?.serial,
    onExpire: () => {
      dispatch({ type: 'close' })
    },
  })
  const shown = state.shown
  // The words that say when the toast goes, or why it stays
  const durationWords = state.isHeld
    ? 'Stays until you close it'
    : isPaused
      ? 'Timer paused'
      : 'Closes by itself in 6 seconds'
  const toast =
    shown === null ? null : (
      <OutlinedToast
        durationWords={durationWords}
        holdProps={holdProps}
        isHeld={state.isHeld}
        isPaused={isPaused}
        kind={shown.kind}
        onClose={() => {
          dispatch({ type: 'close' })
          // The toast is leaving: focus goes back to the button that raised it
          saveButton.current?.focus()
        }}
      />
    )
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <h1 className={PAGE_HEADING_CLASS}>Profile</h1>
        <RadioRow
          choices={OUTCOMES}
          isCompact
          label="Outcome of the save"
          onChange={(value) => {
            dispatch({ type: 'choose', kind: value })
          }}
          value={state.choice}
        />
        <div className="flex flex-wrap items-center gap-4">
          <Button
            className={STRONG_BUTTON_CLASS}
            data-specimen-start=""
            onClick={() => {
              dispatch({ type: 'save' })
            }}
            ref={saveButton}
          >
            <span className={BUTTON_WORDS_CLASS}>Save name</span>
          </Button>
          <label className={HOLD_ROW_CLASS}>
            <input
              checked={state.isHeld}
              className={HOLD_BOX_CLASS}
              onChange={(event) => {
                dispatch({ type: 'hold', isHeld: event.target.checked })
              }}
              type="checkbox"
            />
            Keep messages until I close them
          </label>
        </div>
        {/* The two live regions are on the page before any words come, so that a screen reader hears them when they do */}
        <div className={TOAST_SLOT_CLASS}>
          <div
            className={LIVE_BOX_CLASS}
            data-open-by-design="the entry is the toast itself: the page arrives with the message on screen, as the app would show it after a save"
            role="status"
          >
            {shown?.kind === 'error' ? null : toast}
          </div>
          <div className={LIVE_BOX_CLASS} role="alert">
            {shown?.kind === 'error' ? toast : null}
          </div>
        </div>
        <OutlinedKey />
      </div>
    </AppScreen>
  )
}
