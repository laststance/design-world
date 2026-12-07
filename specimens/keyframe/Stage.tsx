import { useRef } from 'react'
import type { ReactElement } from 'react'

import {
  GHOST_BOX_CLASS,
  LANE_CLASS,
  LIVE_BOX_CLASS,
  POSE_MARK_CLASS,
} from './class-names.ts'
import {
  LANE_PADDING_PX,
  ghostTimes,
  poseAt,
  thinGhosts,
} from './keyframe-model.ts'
import type { TimelineKeyframe } from './keyframe-model.ts'
import { useElementWidth } from './use-element-width.ts'

/** The colour of the box as red, green and blue, so that the opacity can be written as the alpha of its fill. */
const BOX_RGB = '56 189 248'

/**
 * Writes the CSS `left` of something drawn on the lane, centred on the place of a pose. The lane keeps room at both ends, so
 * a box at 0 or at 100 is still whole.
 *
 * @param x - The place along the lane, from 0 to 100.
 * @returns A `calc()` length.
 *
 * @example
 * ```ts
 * leftOf(50) // => 'calc(24px + (100% - 48px) * 0.5)'
 * ```
 */
function leftOf(x: number): string {
  return `calc(${String(LANE_PADDING_PX)}px + (100% - ${String(LANE_PADDING_PX * 2)}px) * ${String(x / 100)})`
}

/** What {@link Stage} draws. */
interface StageProps {
  /** The keyframes, in time order. */
  readonly keyframes: readonly TimelineKeyframe[]
  /** The time of the playhead, in milliseconds. */
  readonly playheadMs: number
}

/**
 * The stage: one lane with the animation drawn on it. The frames between the keyframes are faint dashed boxes every 100 ms,
 * as many as the lane has room for (the lane is measured, and a box is left out when it would stand closer than 36 px to the
 * one before it), the keyframes are outlined poses numbered under the lane, and the solid box with the white edge is where
 * the animation is at the playhead. Dragging the playhead moves the solid box through the faint ones.
 *
 * It is a drawing, so it is hidden from assistive technology: the readout under it says the same in words.
 *
 * The specimen draws it above the timeline.
 *
 * @param props - The keyframes and the playhead's time.
 * @returns The stage.
 *
 * @example
 * ```tsx
 * <Stage keyframes={keyframes} playheadMs={400} />
 * ```
 */
export function Stage({ keyframes, playheadMs }: StageProps): ReactElement {
  const live = poseAt(keyframes, playheadMs)
  const laneRef = useRef<HTMLDivElement>(null)
  const laneWidthPx = useElementWidth(laneRef)
  // The in-between frames the lane has room for: each with the time, the place and the opacity of the box
  const ghosts = thinGhosts(
    ghostTimes().map((ms) => ({ ms, ...poseAt(keyframes, ms) })),
    laneWidthPx,
  )
  return (
    <div aria-hidden="true" className="relative pb-5" data-stage="">
      <div className={LANE_CLASS} data-lane="" ref={laneRef}>
        {/* The in-between frames: nobody set these, the keyframes' values were worked out for each */}
        {ghosts.map((ghost) => (
          <span
            className={`${GHOST_BOX_CLASS} -translate-x-1/2`}
            data-ghost={ghost.ms}
            key={ghost.ms}
            style={{
              left: leftOf(ghost.x),
              backgroundColor: `rgb(${BOX_RGB} / ${String(ghost.opacity)})`,
            }}
          />
        ))}
        {/* The poses the keyframes pin: an outline round the box at each */}
        {keyframes.map((keyframe) => (
          <span
            className={`${POSE_MARK_CLASS} -translate-x-1/2`}
            data-pose-mark={keyframe.id}
            key={keyframe.id}
            style={{ left: leftOf(keyframe.x) }}
          />
        ))}
        <span
          className={`${LIVE_BOX_CLASS} -translate-x-1/2`}
          data-live-box=""
          style={{
            left: leftOf(live.x),
            backgroundColor: `rgb(${BOX_RGB} / ${String(live.opacity)})`,
          }}
        />
      </div>
      {/* The numbers of the keyframes stand under the lane, where nothing is drawn over them */}
      {keyframes.map((keyframe, index) => (
        <span
          className="absolute bottom-0 -translate-x-1/2 text-[13px] font-semibold text-amber-200 tabular-nums"
          key={keyframe.id}
          style={{ left: leftOf(keyframe.x) }}
        >
          {index + 1}
        </span>
      ))}
    </div>
  )
}
