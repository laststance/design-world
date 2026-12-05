import { useReducer } from 'react'
import type { CSSProperties, ReactElement } from 'react'

import {
  CURVE_CODE_CLASS,
  GRID_CLASS,
  NOTE_CLASS,
  PAGE_CLASS,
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
  ACROSS_CURVE,
  ACROSS_LENGTH,
  MOVE_MS,
  RISE_CURVE,
  RISE_PX,
  STRAIGHT_CURVE,
  arcMotionCss,
  curveText,
  dotsOf,
  statusOf,
} from './arc-motion-model.ts'
import {
  ARC_CARD_BOX_CLASS,
  ARC_CARD_CLASS,
  CARD_CLASS,
  CURVE_LINES_CLASS,
  CURVE_LINE_CLASS,
  DOT_CLASS,
  FLAT_CARD_CLASS,
  FLAT_DOT_CLASS,
  FLAT_GOAL_CLASS,
  FLAT_STAGE_CLASS,
  GOAL_CLASS,
  STAGE_CLASS,
} from './class-names.ts'

/** The dots of each curve, worked out once from the curve the card runs. */
const STRAIGHT_DOTS = dotsOf(STRAIGHT_CURVE)
const ACROSS_DOTS = dotsOf(ACROSS_CURVE)
const RISE_DOTS = dotsOf(RISE_CURVE)

/** What {@link Dots} draws. */
interface DotsProps {
  /** The share of the sideways run each dot has covered. */
  readonly across: readonly number[]
  /** The share of the rise each dot has covered, or none for a stage that does not rise. */
  readonly rise?: readonly number[]
  /** The classes of one dot, which say where the dot's corner stands. */
  readonly className: string
}

/**
 * The dots of a stage: where the card stands after each eighth of its time, from the start to the goal. A dot is a
 * picture; it takes no focus.
 *
 * @param props - The shares of each axis and the dot's classes.
 * @returns The dots.
 */
function Dots({ across, rise, className }: DotsProps): ReactElement {
  return (
    <>
      {across.map((share, index) => (
        <span
          className={className}
          // The nine dots never change order, so an index names each
          key={index}
          style={{
            translate: `calc(${ACROSS_LENGTH} * ${share}) ${-RISE_PX * (rise?.[index] ?? 0)}px`,
          }}
        />
      ))}
    </>
  )
}

/**
 * Arc motion: three cards that cross a stage in a second each, one on a straight diagonal (one curve on both axes), one
 * on an arc (a decelerating curve for the sideways move and an accelerating one for the rise) and one along a single
 * axis. Dots on each stage show where the card is after every eighth of its time, worked out from the very curves the
 * cards run, and each caption names those curves. Move plays the cards, Replay plays them again in one press, and Four
 * times slower makes a second four. A reader who asked for reduced motion sees each card at its goal at once.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `arc-motion--card-paths`. The state
 * a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the controls and the three stages.
 *
 * @example
 * ```tsx
 * <ArcMotion />
 * ```
 */
export default function ArcMotion(): ReactElement {
  const [state, dispatch] = useReducer(
    replayReducer,
    undefined,
    initialReplayState,
  )
  const isMotionReduced = useReducedMotion()
  const durationWords = `${durationOf(MOVE_MS, state.speed)} ms`
  const rootStyle: CSSProperties & Record<`--${string}`, string> = {
    '--am-duration': `${durationOf(MOVE_MS, state.speed)}ms`,
  }

  return (
    <AppScreen>
      <div className={PAGE_CLASS} data-am-phase={state.phase} style={rootStyle}>
        <style>{arcMotionCss()}</style>
        <ReplayHeader
          lead="A card that crosses the screen on a diagonal looks mechanical on a straight path. Choose Move to play all three cards, then read the dots: each one is where the card is after another eighth of its time."
          title="Arc motion"
        />
        <ReplayPanel
          allowedNote="Motion is allowed: Move plays the three cards for one second each, Replay plays them again from the start, and Four times slower makes each take four seconds."
          dispatch={dispatch}
          groupLabel="Cards"
          playLabel="Move"
          reducedNote="Your system asks for reduced motion: Move and Replay put each card at its goal at once. The dots still show the path it would have taken."
          restLabel="At rest"
          state={state}
          status={statusOf(state, isMotionReduced)}
        />
        <div className={GRID_CLASS}>
          <StageCell title="Straight: one curve on both axes">
            <div aria-hidden="true" className={STAGE_CLASS}>
              <span className={GOAL_CLASS} />
              <Dots
                across={STRAIGHT_DOTS}
                className={DOT_CLASS}
                rise={STRAIGHT_DOTS}
              />
              <span
                className={`${CARD_CLASS} am-straight`}
                key={`straight-${state.run}`}
              />
            </div>
            <p className={CURVE_LINES_CLASS}>
              <span className={CURVE_LINE_CLASS}>
                x and y:{' '}
                <code className={CURVE_CODE_CLASS}>
                  {curveText(STRAIGHT_CURVE)}
                </code>
              </span>
              <span className={CURVE_LINE_CLASS}>{durationWords}</span>
            </p>
            <p className={NOTE_CLASS}>
              Both numbers move together, so the card runs down a ruled line.
            </p>
          </StageCell>
          <StageCell title="Arc: one curve for each axis">
            <div aria-hidden="true" className={STAGE_CLASS}>
              <span className={GOAL_CLASS} />
              <Dots
                across={ACROSS_DOTS}
                className={DOT_CLASS}
                rise={RISE_DOTS}
              />
              <span
                className={`${ARC_CARD_BOX_CLASS} am-x`}
                key={`arc-${state.run}`}
              >
                <span className={`${ARC_CARD_CLASS} am-y`} />
              </span>
            </div>
            <p className={CURVE_LINES_CLASS}>
              <span className={CURVE_LINE_CLASS}>
                x:{' '}
                <code className={CURVE_CODE_CLASS}>
                  {curveText(ACROSS_CURVE)}
                </code>
                , slows into the goal
              </span>
              <span className={CURVE_LINE_CLASS}>
                y:{' '}
                <code className={CURVE_CODE_CLASS}>
                  {curveText(RISE_CURVE)}
                </code>
                , speeds up as it rises
              </span>
              <span className={CURVE_LINE_CLASS}>{durationWords} for both</span>
            </p>
            <p className={NOTE_CLASS}>
              The sideways move finishes early and the rise finishes late, so
              the path bows. Same start, same goal.
            </p>
          </StageCell>
          <StageCell isWide title="One axis: no arc">
            <div aria-hidden="true" className={FLAT_STAGE_CLASS}>
              <span className={FLAT_GOAL_CLASS} />
              <Dots across={STRAIGHT_DOTS} className={FLAT_DOT_CLASS} />
              <span
                className={`${FLAT_CARD_CLASS} am-flat`}
                key={`flat-${state.run}`}
              />
            </div>
            <p className={CURVE_LINES_CLASS}>
              <span className={CURVE_LINE_CLASS}>
                x:{' '}
                <code className={CURVE_CODE_CLASS}>
                  {curveText(STRAIGHT_CURVE)}
                </code>
                , {durationWords}
              </span>
            </p>
            <p className={NOTE_CLASS}>
              A card that only moves sideways stays on a straight line. Bending
              a one-axis move adds a wobble that looks unsure.
            </p>
          </StageCell>
        </div>
      </div>
    </AppScreen>
  )
}
