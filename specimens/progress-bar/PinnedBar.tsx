import { useReducer } from 'react'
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
  delayOf,
  initialUpgradeState,
  isFinished,
  logRowsOf,
  percentOf,
  statusOf,
  upgradeReducer,
} from './pinned-bar-model.ts'
import { PINNED_BAR_STYLES } from './pinned-bar-styles.ts'
import { PinnedBarKey } from './PinnedBarKey.tsx'
import { BarRow, PromptRow, TerminalScreen } from './TerminalScreen.tsx'

/**
 * Progress bar pinned under a scrolling log: a package upgrade in a terminal. Lines of output scroll up the log while one
 * row at the foot stays put, redrawn in place with the share of finished steps and a bar of hash marks and dots. The bar
 * counts finished steps, so it stands still while a slow step prints its own lines, and when the job ends the row is
 * erased, so the saved log stays clean, and the summary and the prompt take its place.
 *
 * The log is a `log` region that announces nothing by itself; a polite live region says the share once for every ten
 * percent. Play, Pause and Run again work by mouse, keyboard and touch. For a reader who asked for less motion the
 * upgrade arrives paused and nothing moves until they press Play.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `progress-bar--pinned-terminal-bar`. The state a specimen starts in makes no difference to a job that runs by
 * itself, so it takes no props.
 *
 * @returns The page with the terminal, its controls and the key of states.
 *
 * @example
 * ```tsx
 * <PinnedBar />
 * ```
 */
export default function PinnedBar(): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    upgradeReducer,
    isReducedMotion,
    initialUpgradeState,
  )
  // The lines come on one clock, which a pause stops and a change of the motion setting answers
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'tick',
    delayMs: delayOf(state),
    restartKey: state,
  })
  const isDone = isFinished(state)
  let toggleWords = 'Play'
  // The same control pauses a running upgrade and runs a finished one again
  if (isDone) {
    toggleWords = 'Run again'
  } else if (state.isPlaying) {
    toggleWords = 'Pause'
  }
  return (
    <AppScreen>
      <div className={STATUS_PAGE_CLASS}>
        <h1 className="sr-only">Package upgrade in a terminal</h1>
        <style>{PINNED_BAR_STYLES}</style>
        <TerminalScreen
          footer={
            isDone ? <PromptRow /> : <BarRow percent={percentOf(state.tick)} />
          }
          rows={logRowsOf(state)}
        />
        <div className={CONTROL_ROW_CLASS}>
          <StatusButton
            isStart
            onPress={() => {
              dispatch({ type: 'toggle' })
            }}
          >
            {toggleWords}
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
          The bar row at the foot is not part of the log: it is redrawn in place
          while the lines scroll above it.
        </p>
        <p className="sr-only" role="status">
          {statusOf(state)}
        </p>
        <PinnedBarKey />
      </div>
    </AppScreen>
  )
}
