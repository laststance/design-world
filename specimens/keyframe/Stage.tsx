import type { ReactElement } from 'react'

import {
  GHOST_BOX_CLASS,
  LANE_CLASS,
  LIVE_BOX_CLASS,
  POSE_MARK_CLASS,
} from './class-names.ts'
import { ghostTimes, poseAt } from './keyframe-model.ts'
import type { TimelineKeyframe } from './keyframe-model.ts'

/** The colour of the box as red, green and blue, so that the opacity can be written as the alpha of its fill. */
const BOX_RGB = '56 189 248'

/** The room kept at each end of the lane, in pixels: half of the widest thing drawn on it. */
const LANE_PADDING_PX = 24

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
 * the keyframes are outlined poses numbered under the lane, and the solid box with the white edge is where the animation is at
 * the playhead. Dragging the playhead moves the solid box through the faint ones.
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
  return (
    <div aria-hidden="true" className="relative pb-5" data-stage="">
      <div className={LANE_CLASS}>
        {/* The in-between frames: nobody set these, the keyframes' values were worked out for each */}
        {ghostTimes().map((ms) => {
          const pose = poseAt(keyframes, ms)
          return (
            <span
              className={`${GHOST_BOX_CLASS} -translate-x-1/2`}
              data-ghost={ms}
              key={ms}
              style={{
                left: leftOf(pose.x),
                backgroundColor: `rgb(${BOX_RGB} / ${String(pose.opacity)})`,
              }}
            />
          )
        })}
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
          className="absolute bottom-0 -translate-x-1/2 text-[11px] font-semibold text-amber-200"
          key={keyframe.id}
          style={{ left: leftOf(keyframe.x) }}
        >
          {index + 1}
        </span>
      ))}
    </div>
  )
}
