import { useReducer, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  CONTROL_ROW_CLASS,
  STATUS_NOTE_CLASS,
  STATUS_PAGE_CLASS,
} from '../shared/status-class-names.ts'
import { StatusButton } from '../shared/StatusButton.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import { useTextClock } from '../shared/use-text-clock.ts'

import {
  FILL_CLASS,
  FILL_TONE,
  LINK_NOTE_CLASS,
  TIP_CLASS,
  TIP_LINK_CLASS,
  TRACK_CLASS,
  WAIT_LEAD_CLASS,
  WAIT_PAGE_CLASS,
} from './setup-wait-class-names.ts'
import {
  WAIT_WORDS,
  announcedShareOf,
  delayOf,
  initialWaitState,
  shareOf,
  statusOf,
  waitReducer,
} from './setup-wait-model.ts'
import { SetupWaitKey } from './SetupWaitKey.tsx'

/**
 * Setup wait with a tip: the page a long job leaves the reader on. One centred column holds a sentence with the job's
 * name in bold, a thin bar 240 px wide that starts a third full and creeps in small even steps, and a tip to read under
 * it with a link to more. The bar has no percentage and never stands still on a number; only the end of the job fills
 * it. Finish now, Fail and Restart show the other endings, and a failed wait offers Try again.
 *
 * The bar is a progress bar to assistive technology whose value changes once for every ten percent, and a polite live
 * region says the same. For a reader who asked for less motion the wait arrives paused at its first third and moves
 * when they press Play.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `progress-bar--setup-wait-with-tip`. The state a specimen starts in makes no difference to a job that runs by itself,
 * so it takes no props.
 *
 * @returns The page with the waiting column, its controls and the key of states.
 *
 * @example
 * ```tsx
 * <SetupWait />
 * ```
 */
export default function SetupWait(): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    waitReducer,
    isReducedMotion,
    initialWaitState,
  )
  const [isLinkNoteShown, setIsLinkNoteShown] = useState(false)
  const controls = useRef<HTMLDivElement>(null)
  // The bar takes its small steps on one clock, which a pause stops and a change of the motion setting answers
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'tick',
    delayMs: delayOf(state),
    restartKey: state,
  })
  const share = shareOf(state)
  const isCreeping = state.phase === 'creeping'
  return (
    <AppScreen>
      <div className={STATUS_PAGE_CLASS}>
        <section aria-label="Saving setup" className={WAIT_PAGE_CLASS}>
          {/* The lead lies in one cell over an unseen copy of each of its wordings, painted from data-lead, so that a
              wording that wraps to another line moves nothing below it */}
          <h1 className={`${WAIT_LEAD_CLASS} grid`}>
            {Object.values(WAIT_WORDS).map((words) => (
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 before:content-[attr(data-lead)] after:font-semibold after:content-['_field-notes-app']"
                data-lead={words.lead}
                key={words.lead}
              />
            ))}
            <span className="col-start-1 row-start-1">
              {WAIT_WORDS[state.phase].lead}{' '}
              <strong className="font-semibold">field-notes-app</strong>
            </span>
          </h1>
          <div
            aria-label="Saving setup"
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={announcedShareOf(share)}
            aria-valuetext={`${String(announcedShareOf(share))} percent`}
            className={TRACK_CLASS}
            role="progressbar"
          >
            <span
              className={`${FILL_CLASS} ${FILL_TONE[state.phase]}`}
              style={{ transform: `scaleX(${String(share / 100)})` }}
            />
          </div>
          <p className={TIP_CLASS}>
            Tip: Tarnquoll is good at small fixes and tidy-ups. Hand it a short
            backlog and see what comes back.
          </p>
          {/* A failed wait offers the way on in the column, in the place of the tip's link, which is as tall: the button
              that came under the link pushed the controls below 41 to 57px down (#657) */}
          {state.phase === 'failed' ? (
            <div className="w-full max-w-60">
              <StatusButton
                onPress={() => {
                  // The button goes away as it is pressed, so the focus moves to the first control first
                  controls.current?.querySelector('button')?.focus()
                  dispatch({ type: 'restart' })
                }}
              >
                Try again
              </StatusButton>
            </div>
          ) : (
            <a
              className={TIP_LINK_CLASS}
              href="#"
              onClick={(event) => {
                // The link is a stand-in: the page stays where it is and says what a real one would do
                event.preventDefault()
                setIsLinkNoteShown(true)
              }}
            >
              See how teams use it
            </a>
          )}
          <p className={LINK_NOTE_CLASS} role="status">
            {isLinkNoteShown ? 'A real page opens the teams page here.' : ''}
          </p>
        </section>
        <div className={CONTROL_ROW_CLASS} ref={controls}>
          <StatusButton
            isDimmed={!isCreeping}
            isStart
            onPress={() => {
              dispatch({ type: 'toggle' })
            }}
          >
            {state.isPlaying ? 'Pause' : 'Play'}
          </StatusButton>
          <StatusButton
            isDimmed={!isCreeping}
            onPress={() => {
              dispatch({ type: 'finish' })
            }}
          >
            Finish now
          </StatusButton>
          <StatusButton
            isDimmed={!isCreeping}
            onPress={() => {
              dispatch({ type: 'fail' })
            }}
          >
            Fail
          </StatusButton>
          <StatusButton
            onPress={() => {
              dispatch({ type: 'restart' })
            }}
          >
            Restart
          </StatusButton>
        </div>
        <p className={STATUS_NOTE_CLASS}>
          Finish now and Fail show the two endings of the wait; Restart begins
          it again from its first third.
        </p>
        <p className="sr-only" role="status">
          {statusOf(state)}
        </p>
        <SetupWaitKey />
      </div>
    </AppScreen>
  )
}
