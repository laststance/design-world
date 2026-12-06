import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'

import {
  CELL_CLASS,
  CELL_HEADING_CLASS,
  GHOST_CLASS,
  MARK_CLASS,
  NOTE_CLASS,
  POSE_CAPTION_CLASS,
  POSE_CLASS,
  POSE_NAME_CLASS,
  POSE_PLACE_CLASS,
  POSES_GRID_CLASS,
} from './class-names.ts'
import { Icon, Track } from './Track.tsx'

/**
 * The cell that holds the three poses of the move still, in order: leaning back, travelling, settled at the end. Each is a
 * track with a dashed outline where the icon started, the icon held in its pose, and a caption in words. They teach the
 * move to a reader who asked for less motion, and they stand still whatever the reader asked for.
 *
 * The specimen draws it under the two live moves.
 *
 * @returns The cell.
 *
 * @example
 * ```tsx
 * <Poses />
 * ```
 */
export function Poses(): ReactElement {
  return (
    <section className={CELL_CLASS}>
      <h2 className={CELL_HEADING_CLASS}>The three poses</h2>
      <div className={POSES_GRID_CLASS}>
        <figure className={POSE_CLASS}>
          <Track>
            <span className={GHOST_CLASS} />
            <Icon name="wind-up-pose" placeClass={POSE_PLACE_CLASS.windUp} />
            <span className={MARK_CLASS}>
              <ArrowIcon className="size-3.5" direction="left" />
              14&nbsp;px
            </span>
          </Track>
          <figcaption className={POSE_CAPTION_CLASS}>
            <strong className={POSE_NAME_CLASS}>1 Wind-up.</strong> A small move
            away from the goal, 180&nbsp;ms.
          </figcaption>
        </figure>
        <figure className={POSE_CLASS}>
          <Track>
            <span className={GHOST_CLASS} />
            <Icon name="move-pose" placeClass={POSE_PLACE_CLASS.move} />
          </Track>
          <figcaption className={POSE_CAPTION_CLASS}>
            <strong className={POSE_NAME_CLASS}>2 Move.</strong> The main move
            toward the goal, about 540&nbsp;ms.
          </figcaption>
        </figure>
        <figure className={POSE_CLASS}>
          <Track>
            <span className={GHOST_CLASS} />
            <Icon name="settle-pose" placeClass={POSE_PLACE_CLASS.settle} />
          </Track>
          <figcaption className={POSE_CAPTION_CLASS}>
            <strong className={POSE_NAME_CLASS}>3 Settle.</strong> A small
            overshoot, then rest, 180&nbsp;ms.
          </figcaption>
        </figure>
      </div>
      <p className={NOTE_CLASS}>
        A wind-up adds delay, so it suits a move seen once, not a control that
        is pressed all day. The change itself should count from the first
        instant of the press, not after the wind-up.
      </p>
    </section>
  )
}
