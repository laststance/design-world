import type { ReactElement } from 'react'

import { ARC_CLASS } from './palette-class-names.ts'
import { SEGMENTS, arcsOf } from './palette-model.ts'

/** What {@link DonutArt} draws. */
interface DonutArtProps {
  /** One colour for each segment, in the segments' order. */
  readonly colours: readonly string[]
  /** The classes of the drawing: its size. */
  readonly className?: string
}

/** The radius of the ring, in the drawing's 100 by 100 box. */
const RING_RADIUS = 40

/** The thickness of the ring. */
const RING_WIDTH = 14

/**
 * Draws the donut: one arc of a ring for each segment, clockwise from the top, with a thin gap of the ground between
 * arcs. The drawing carries no words; the total and the legend are HTML beside it. It is hidden from assistive
 * technology, because the legend lists every value.
 *
 * The chart and the samples of the key draw it.
 *
 * @param props - The colours and the classes.
 * @returns The drawing.
 *
 * @example
 * ```tsx
 * <DonutArt className="size-24" colours={['hsl(212 58% 58%)']} />
 * ```
 */
export function DonutArt({ colours, className }: DonutArtProps): ReactElement {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 100 100">
      <g fill="none" strokeWidth={RING_WIDTH} transform="rotate(-90 50 50)">
        {arcsOf(SEGMENTS).map((arc, index) => (
          <circle
            className={ARC_CLASS}
            cx="50"
            cy="50"
            key={arc.id}
            pathLength="100"
            r={RING_RADIUS}
            strokeDasharray={`${String(arc.length)} ${String(100 - arc.length)}`}
            strokeDashoffset={-arc.offset}
            style={{ stroke: colours[index] }}
          />
        ))}
      </g>
    </svg>
  )
}
