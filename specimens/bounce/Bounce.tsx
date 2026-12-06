import { useReducer } from 'react'
import type { CSSProperties, ReactElement } from 'react'

import {
  CELL_CLASS,
  CURVE_CODE_CLASS,
  GRID_CLASS,
  NOTE_CLASS,
  PAGE_CLASS,
  STATE_HEADING_CLASS,
} from '../replay/class-names.ts'
import {
  durationOf,
  initialReplayState,
  replayReducer,
} from '../replay/replay-model.ts'
import { ReplayHeader, ReplayPanel, StageCell } from '../replay/ReplayPanel.tsx'
import { AppScreen } from '../shared/AppScreen.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  BOUNCE_MS,
  DROP_PX,
  EASE_CURVE,
  EASE_MS,
  ELASTIC_MS,
  OVERSHOOT_PX,
  bounceCss,
  reboundHeights,
  reboundMarks,
  statusOf,
} from './bounce-model.ts'
import {
  BALL_CLASS,
  FLOOR_CLASS,
  MARK_CLASS,
  STAGE_CLASS,
  USES_CLASS,
  VALUE_CLASS,
} from './class-names.ts'

/** The distances of the two rebound marks from the stage's bottom edge. */
const MARKS = reboundMarks()

/** The heights of the two rebounds, which the first caption names. */
const HEIGHTS = reboundHeights()

/**
 * Bounce: three balls dropped onto one line. The bounce rebounds a quarter as high each time and never crosses the line,
 * the elastic ball sinks past it and swings around it, and the ease-out ball lands once. Drop plays them, Replay plays
 * them again in one press, and Four times slower stretches each ball's time four times so that the last rebound can be
 * seen. Each caption gives the length the balls really take at the speed chosen. A reader who asked for reduced motion
 * sees the balls on the line at once.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bounce--three-balls`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the controls, the three stages and the list of where a bounce belongs.
 *
 * @example
 * ```tsx
 * <Bounce />
 * ```
 */
export default function Bounce(): ReactElement {
  const [state, dispatch] = useReducer(
    replayReducer,
    undefined,
    initialReplayState,
  )
  const isMotionReduced = useReducedMotion()
  const bounceMs = durationOf(BOUNCE_MS, state.speed)
  const elasticMs = durationOf(ELASTIC_MS, state.speed)
  const easeMs = durationOf(EASE_MS, state.speed)
  const rootStyle: CSSProperties & Record<`--${string}`, string> = {
    '--bn-bounce': `${bounceMs}ms`,
    '--bn-elastic': `${elasticMs}ms`,
    '--bn-ease': `${easeMs}ms`,
  }

  return (
    <AppScreen>
      <div className={PAGE_CLASS} data-bn-phase={state.phase} style={rootStyle}>
        <style>{bounceCss()}</style>
        <ReplayHeader
          lead="A bounce arrives, rebounds and arrives again with less each time, and never goes through the line it lands on. Choose Drop to compare three arrivals."
          title="Bounce"
        />
        <ReplayPanel
          allowedNote="Motion is allowed: Drop plays all three balls, Replay plays them again from the top, and Four times slower stretches each fall so that the last rebound can be seen."
          dispatch={dispatch}
          groupLabel="Balls"
          playLabel="Drop"
          reducedNote="Your system asks for reduced motion: Drop and Replay put each ball on the line at once, with no bounce. A bounce is the first motion to leave."
          restLabel="Held up"
          state={state}
          status={statusOf(state, isMotionReduced)}
        />
        <div className={GRID_CLASS}>
          <StageCell title="Bounce: rebounds that fade">
            <div aria-hidden="true" className={STAGE_CLASS}>
              {MARKS.map((bottom) => (
                <span
                  className={MARK_CLASS}
                  key={bottom}
                  style={{ bottom: `${bottom}px` }}
                />
              ))}
              <span
                className={`${BALL_CLASS} bn-ball bn-bounce bg-[#ffd479]`}
                key={`bounce-${state.run}`}
              />
              <span className={FLOOR_CLASS} />
            </div>
            <p className={VALUE_CLASS}>
              heights {DROP_PX}, {HEIGHTS[0]} and {HEIGHTS[1]} px: {bounceMs} ms
              in all
            </p>
            <p className={NOTE_CLASS}>
              Each rebound is a quarter as high and takes half as long. The ball
              only ever comes back from above the line.
            </p>
          </StageCell>
          <StageCell title="Elastic: crosses the line">
            <div aria-hidden="true" className={STAGE_CLASS}>
              <span
                className={`${BALL_CLASS} bn-ball bn-elastic bg-[#f29bd0]`}
                key={`elastic-${state.run}`}
              />
              <span className={FLOOR_CLASS} />
            </div>
            <p className={VALUE_CLASS}>
              overshoot {OVERSHOOT_PX} px, then back and forth: {elasticMs} ms
            </p>
            <p className={NOTE_CLASS}>
              This one sinks past the line and swings around it, like a ball on
              a rubber band. That is a spring, not a bounce.
            </p>
          </StageCell>
          <StageCell isWide title="Ease-out: one landing">
            <div aria-hidden="true" className={STAGE_CLASS}>
              <span
                className={`${BALL_CLASS} bn-ball bn-ease bg-[#7cb7ff]`}
                key={`ease-${state.run}`}
              />
              <span className={FLOOR_CLASS} />
            </div>
            <p className={VALUE_CLASS}>
              <code className={CURVE_CODE_CLASS}>{EASE_CURVE}</code>: {easeMs}{' '}
              ms
            </p>
            <p className={NOTE_CLASS}>
              The ball slows and stops. It is usable at once, which is why menus
              and messages that appear all day should use this and not a bounce.
            </p>
          </StageCell>
        </div>
        <section className={CELL_CLASS}>
          <h2 className={STATE_HEADING_CLASS}>Where a bounce belongs</h2>
          <ul className={USES_CLASS}>
            <li>
              <strong className="text-neutral-50">Yes.</strong> A badge that
              appears once, a file that lands in its tray, a mascot.
            </li>
            <li>
              <strong className="text-neutral-50">No.</strong> A menu, a
              validation message or a list row, which appear dozens of times a
              session.
            </li>
          </ul>
          <p className={NOTE_CLASS}>
            Keep it under about 600 ms and two rebounds, and let the thing be
            used from the first landing.
          </p>
        </section>
      </div>
    </AppScreen>
  )
}
