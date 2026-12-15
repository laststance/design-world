import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { SHIMMER_STYLES } from '../shared/shimmer-styles.ts'
import {
  CONTROL_ROW_CLASS,
  STATUS_NOTE_CLASS,
  STATUS_PAGE_CLASS,
} from '../shared/status-class-names.ts'
import { StatusButton } from '../shared/StatusButton.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import { useTextClock } from '../shared/use-text-clock.ts'

import { FakeNotes } from './FakeNotes.tsx'
import {
  FOLLOW_HINT_CLASS,
  PAGE_CLASS,
  TOUCH_HINT_CLASS,
  WINDOW_CLASS,
} from './takeover-class-names.ts'
import {
  cueWordsOf,
  delayOf,
  frameOf,
  initialTakeoverState,
  takeoverReducer,
} from './takeover-model.ts'
import { TAKEOVER_STYLES } from './takeover-styles.ts'
import { AgentBanner, StepChip } from './TakeoverCues.tsx'
import { TakeoverKey } from './TakeoverKey.tsx'
import { useFollowingHint } from './use-following-hint.ts'

/**
 * Agent at work, person can take over: an assistant renames a note in a made-up notes app while a person watches, and
 * four cues say so at once without blocking the page. A bar the browser owns says who is in charge and offers Cancel; a
 * tinted frame runs round the window; a label in the strip names the current step in a verb phrase; and a hint that
 * trails the mouse says a click takes control (on a touch screen it is a chip at the page's foot, since a finger has no
 * pointer).
 *
 * Pause, Take control and Start again, and Cancel in the bar, work by mouse, keyboard and touch; a click or a tap on the
 * page takes control too. The strip's label is a polite live region that says each step once. For a reader who asked
 * for less motion the job arrives standing still before its first step, ready to start, with a steady frame, and runs
 * from that step when they press Play.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `visibility-of-system-status--agent-takeover-cues`. The state a specimen starts in makes no difference to a job that
 * runs by itself, so it takes no props.
 *
 * @returns The page with the window, its controls and the key of states.
 *
 * @example
 * ```tsx
 * <Takeover />
 * ```
 */
export default function Takeover(): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    takeoverReducer,
    isReducedMotion,
    initialTakeoverState,
  )
  // The assistant takes its small steps on one clock, which a pause stops and a change of the motion setting answers
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'tick',
    delayMs: delayOf(state),
    restartKey: state,
  })
  const hint = useFollowingHint()
  const words = cueWordsOf(state)
  const isWorking = words.isAgentWorking
  let toggleWords = 'Play'
  // The same control pauses the assistant, resumes it, and starts a job that has not begun under reduced motion
  if (state.isPlaying) {
    toggleWords = 'Pause'
  } else if (state.isHeld) {
    toggleWords = 'Resume'
  }
  return (
    <AppScreen>
      <div className={STATUS_PAGE_CLASS}>
        <h1 className="sr-only">Agent at work, person can take over</h1>
        <style>{`${SHIMMER_STYLES}${TAKEOVER_STYLES}`}</style>
        <section
          aria-label="Browser window the assistant is working in"
          className={WINDOW_CLASS}
          data-tone={words.tone}
        >
          <AgentBanner
            onCancel={() => {
              dispatch({ type: 'cancel' })
            }}
            words={words}
          />
          <StepChip isMoving={isWorking && state.isPlaying} words={words} />
          <div
            className={PAGE_CLASS}
            onPointerDown={() => {
              dispatch({ type: 'take' })
            }}
            onPointerLeave={hint.onLeave}
            onPointerMove={hint.onMove}
            role="presentation"
          >
            <div aria-hidden="true" className="h-full" inert>
              <FakeNotes frame={frameOf(state.tick)} />
            </div>
            <span
              aria-hidden="true"
              className={FOLLOW_HINT_CLASS}
              data-visible={isWorking && hint.isVisible}
              ref={hint.hintRef}
            >
              A click takes over
            </span>
            {/* A finger has no pointer to follow, so the hint stands at the page's foot while the assistant works */}
            {isWorking ? (
              <span aria-hidden="true" className={TOUCH_HINT_CLASS}>
                A tap takes over
              </span>
            ) : null}
          </div>
        </section>
        <div className={CONTROL_ROW_CLASS}>
          <StatusButton
            isDimmed={!isWorking}
            onPress={() => {
              dispatch({ type: 'toggle' })
            }}
          >
            {toggleWords}
          </StatusButton>
          <StatusButton
            isDimmed={!isWorking}
            onPress={() => {
              dispatch({ type: 'take' })
            }}
          >
            Take control
          </StatusButton>
          <StatusButton
            onPress={() => {
              dispatch({ type: 'restart' })
            }}
          >
            Start again
          </StatusButton>
        </div>
        <p className={STATUS_NOTE_CLASS}>
          Move the mouse over the page to see the hint. A click or a tap on the
          page, or Take control, stops the assistant.
        </p>
        <TakeoverKey />
      </div>
    </AppScreen>
  )
}
