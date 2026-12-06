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

import {
  delayOf,
  initialStatusState,
  statusReducer,
} from './glyph-status-model.ts'
import { GLYPH_STATUS_STYLES } from './glyph-status-styles.ts'
import { GlyphStatusKey } from './GlyphStatusKey.tsx'
import { StatusBlock } from './StatusBlock.tsx'

/**
 * Status line with a breathing glyph: what a terminal shows during a long wait. One fixed block carries everything the
 * wait needs: a single glyph that grows and shrinks in its own cell so that nothing shifts, a verb phrase with a band
 * of light sweeping over it, an elapsed timer, a token count that climbs, and a dim tip line under it. Pause, Stop and
 * Run again work by mouse, keyboard and touch; Stop ends the job with its final figures.
 *
 * The label is a polite live region that says each change of condition once; the counters are never announced. For a
 * reader who asked for less motion the glyph and the light stand still and the job arrives standing still until they
 * press Play.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `spinner--breathing-glyph-status`. The state a specimen starts in makes no difference to a job that runs by itself, so
 * it takes no props.
 *
 * @returns The page with the status block, its controls and the key of states.
 *
 * @example
 * ```tsx
 * <GlyphStatus />
 * ```
 */
export default function GlyphStatus(): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    statusReducer,
    isReducedMotion,
    initialStatusState,
  )
  // The seconds are counted on one clock, which a pause stops and a change of the motion setting answers
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'tick',
    delayMs: delayOf(state),
    restartKey: state,
  })
  const isDone = state.phase === 'done'
  let toggleWords = 'Play'
  // The same control pauses a running job, resumes a held one and runs a finished one again
  if (isDone) {
    toggleWords = 'Run again'
  } else if (state.isPlaying) {
    toggleWords = 'Pause'
  } else if (state.isHeld) {
    toggleWords = 'Resume'
  }
  return (
    <AppScreen>
      <div className={STATUS_PAGE_CLASS}>
        <h1 className="sr-only">Status line with a breathing glyph</h1>
        <style>{`${SHIMMER_STYLES}${GLYPH_STATUS_STYLES}`}</style>
        <StatusBlock state={state} />
        <div className={CONTROL_ROW_CLASS}>
          <StatusButton
            isStart
            onPress={() => {
              dispatch({ type: isDone ? 'restart' : 'toggle' })
            }}
          >
            {toggleWords}
          </StatusButton>
          <StatusButton
            isDimmed={isDone}
            onPress={() => {
              dispatch({ type: 'stop' })
            }}
          >
            Stop
          </StatusButton>
        </div>
        <p className={STATUS_NOTE_CLASS}>
          The glyph, the label, the timer and the tip stand in a block that
          keeps its size while the numbers change.
        </p>
        <GlyphStatusKey />
      </div>
    </AppScreen>
  )
}
