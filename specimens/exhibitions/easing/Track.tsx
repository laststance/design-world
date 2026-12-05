import type { ReactElement } from 'react'

import { progressAt, trailOf } from './easing-curves.ts'
import type { EasingCurve } from './easing-curves.ts'

/** How many moments the trail marks: one every tenth of the time, the first at the start and the last at the end. */
const TRAIL_MOMENTS = 11

/** Where the track's ends stand, in percent of its width: room on both sides for a curve that overshoots. */
const TRACK = { start: 10, span: 80 }

/**
 * Places a share of the distance on the track.
 *
 * @param progress - The share of the distance, 0 at the start and 1 at the end.
 * @returns The place, as a CSS length in percent of the track's width.
 */
function placeOf(progress: number): string {
  return `${TRACK.start + TRACK.span * progress}%`
}

/**
 * Draws a movement as a dot on a track, with the trail of where the movement is at every tenth of its time. The dot
 * stands where the curve says it is at the time given. The trail is always drawn, so that a curve can be felt without
 * any motion: dots close together mark where the movement is slow, dots far apart where it is fast.
 *
 * A filled dot and a ring tell two tracks apart where two are drawn together. It is a picture, hidden from assistive
 * technology: the page's words and controls say the same in text.
 *
 * @param props - The curve, the time the dot stands at, and how the dot is drawn.
 * @returns The track.
 *
 * @example
 * ```tsx
 * <Track curve={curve} dot="filled" time={0.5} />
 * ```
 */
export function Track({
  curve,
  time,
  dot,
}: {
  readonly curve: EasingCurve
  readonly time: number
  readonly dot: 'filled' | 'ring'
}): ReactElement {
  const progress = progressAt(curve, time)
  return (
    <div aria-hidden="true" className="relative h-9" data-track="">
      <span className="absolute inset-x-[10%] top-1/2 h-px bg-[var(--line-2)]" />
      {trailOf(curve, TRAIL_MOMENTS).map((share, index) => (
        <span
          className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--fg-3)]"
          key={index}
          style={{ left: placeOf(share) }}
        />
      ))}
      <span
        className={`absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--fg)] ${dot === 'filled' ? 'bg-[var(--fg)]' : 'bg-[var(--s2)]'}`}
        data-dot=""
        data-progress={progress.toFixed(3)}
        style={{ left: placeOf(progress) }}
      />
    </div>
  )
}
