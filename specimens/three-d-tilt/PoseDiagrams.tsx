import type { ReactElement } from 'react'

import {
  DIAGRAMS_CLASS,
  DIAGRAM_CAPTION_CLASS,
  DIAGRAM_CLASS,
} from './class-names.ts'
import { describeAngle } from './tilt-model.ts'
import type { Tilt } from './tilt-model.ts'

/** What {@link PoseDiagrams} draws. */
interface PoseDiagramsProps {
  /** The tilt to draw. */
  readonly tilt: Tilt
}

/**
 * Two small diagrams of the pose, one from above and one from the side: each draws the card as a thick line, with the
 * viewer's eye and a dashed line for the flat card. From above the line turns with `rotateY`; from the side it turns with
 * `rotateX`. They show the angle even where the card itself stays flat, which is what a reader who asked for less motion
 * needs to see.
 *
 * They are drawings, so they are hidden from assistive technology: the caption under each and the specimen's readout say
 * the same in words.
 *
 * The specimen draws them under the card.
 *
 * @param props - The tilt.
 * @returns The two diagrams with their captions.
 *
 * @example
 * ```tsx
 * <PoseDiagrams tilt={{ rotateX: 4, rotateY: -8 }} />
 * ```
 */
export function PoseDiagrams({ tilt }: PoseDiagramsProps): ReactElement {
  return (
    <div className={DIAGRAMS_CLASS} data-pose-diagrams="">
      <figure className={DIAGRAM_CLASS}>
        {/* From above: the viewer is at the bottom, and a positive rotateY sends the right edge away, up the drawing */}
        <svg
          aria-hidden="true"
          className="h-[90px] w-36 rounded-md border border-white/15 bg-neutral-950"
          focusable="false"
          viewBox="0 0 160 100"
        >
          <line
            className="stroke-white/30"
            strokeDasharray="3 3"
            x1={30}
            x2={130}
            y1={40}
            y2={40}
          />
          <line
            className="stroke-white/20"
            strokeDasharray="2 3"
            x1={80}
            x2={80}
            y1={84}
            y2={40}
          />
          <rect
            className="fill-indigo-400"
            data-pose="above"
            height={7}
            rx={3}
            transform={`rotate(${String(-tilt.rotateY)} 80 40)`}
            width={100}
            x={30}
            y={36.5}
          />
          <path className="fill-neutral-200" d="M80 82 l-7 12 h14 z" />
          <text className="fill-neutral-300" fontSize={9} x={90} y={95}>
            viewer
          </text>
          <text
            className="fill-neutral-300"
            fontSize={9}
            textAnchor="middle"
            x={80}
            y={14}
          >
            away
          </text>
        </svg>
        <figcaption className={DIAGRAM_CAPTION_CLASS}>
          From above: rotateY {describeAngle(tilt.rotateY)}
        </figcaption>
      </figure>
      <figure className={DIAGRAM_CLASS}>
        {/* From the side: the viewer is at the left, and a positive rotateX sends the top edge away, to the right */}
        <svg
          aria-hidden="true"
          className="h-[90px] w-36 rounded-md border border-white/15 bg-neutral-950"
          focusable="false"
          viewBox="0 0 160 100"
        >
          <line
            className="stroke-white/30"
            strokeDasharray="3 3"
            x1={90}
            x2={90}
            y1={10}
            y2={90}
          />
          <line
            className="stroke-white/20"
            strokeDasharray="2 3"
            x1={26}
            x2={90}
            y1={50}
            y2={50}
          />
          <rect
            className="fill-fuchsia-400"
            data-pose="side"
            height={80}
            rx={3}
            transform={`rotate(${String(tilt.rotateX)} 90 50)`}
            width={7}
            x={86.5}
            y={10}
          />
          <path className="fill-neutral-200" d="M24 50 l-12 -7 v14 z" />
          <text className="fill-neutral-300" fontSize={9} x={8} y={74}>
            viewer
          </text>
          <text
            className="fill-neutral-300"
            fontSize={9}
            textAnchor="middle"
            x={134}
            y={54}
          >
            away
          </text>
        </svg>
        <figcaption className={DIAGRAM_CAPTION_CLASS}>
          From the side: rotateX {describeAngle(tilt.rotateX)}
        </figcaption>
      </figure>
    </div>
  )
}
