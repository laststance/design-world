import type { ReactElement } from 'react'

import {
  BOX_SIZE_PX,
  FIELD_HEIGHT_PX,
  FIELD_WIDTH_PX,
} from './additive-model.ts'
import type { Jump, Point } from './additive-model.ts'
import { TONE_FILL_CLASS, TONE_PATH_CLASS } from './class-names.ts'

/** The lane a path belongs to, which sets its colour. */
export type Tone = keyof typeof TONE_PATH_CLASS

/** One path of a plot, with what makes it a jump or a cut. */
export interface PlotLayer {
  /** The lane the path belongs to. */
  readonly tone: Tone
  /** The points of the path, as the box's top-left corner goes through them. */
  readonly points: readonly Point[]
  /** The jumps of the path, which are drawn as a dashed line between the two places. */
  readonly jumps: readonly Jump[]
  /** Whether the path has no road: it is drawn dashed, joining the places the box was put at. */
  readonly isCut: boolean
}

/** What {@link PathPlot} draws. */
interface PathPlotProps {
  /** The paths to draw, the first at the bottom. */
  readonly layers: readonly PlotLayer[]
  /** Where the series began: drawn as a hollow ring. */
  readonly origin: Point
  /** Where the series ends: drawn as a dashed square the size of the box. */
  readonly end: Point
  /** The CSS classes of the drawing. */
  readonly className?: string
  /** A box held at a place and a lane, for the pictures of the state key; the live lanes move a real box instead. */
  readonly heldBox?: { readonly at: Point; readonly tone: Tone }
}

/** The distance from the box's corner to its centre, which the path runs through. */
const HALF_BOX_PX = BOX_SIZE_PX / 2

/**
 * Turns the points of a path into the `points` attribute of an SVG polyline, through the centre of the box.
 *
 * @param points - The path, as the box's top-left corner goes through them.
 * @returns The attribute's text.
 *
 * @example
 * ```ts
 * pointsAttribute([{ x: 0, y: 0 }, { x: 50, y: 0 }]) // => '16,16 66,16'
 * ```
 */
function pointsAttribute(points: readonly Point[]): string {
  return points
    .map(
      (point) =>
        `${String(Math.round((point.x + HALF_BOX_PX) * 10) / 10)},${String(Math.round((point.y + HALF_BOX_PX) * 10) / 10)}`,
    )
    .join(' ')
}

/**
 * Draws a field's paths in a picture the size of the field: each lane's road as a line, a ring where the series began, a
 * dashed square where it ends, and a dashed line with two dots wherever a lane jumped. The live lanes lay it over their
 * field, and the pictures of the state key draw it alone, with a held box.
 *
 * It is a drawing, so it is hidden from assistive technology: the lane's readout says the same in words.
 *
 * @param props - The paths, the origin, the end, the classes and an optional held box.
 * @returns The drawing.
 *
 * @example
 * ```tsx
 * <PathPlot end={{ x: 50, y: 0 }} layers={[layer]} origin={{ x: 0, y: 0 }} />
 * ```
 */
export function PathPlot({
  layers,
  origin,
  end,
  className = 'pointer-events-none absolute inset-0 size-full',
  heldBox,
}: PathPlotProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      focusable="false"
      viewBox={`0 0 ${String(FIELD_WIDTH_PX)} ${String(FIELD_HEIGHT_PX)}`}
    >
      <rect
        className="fill-none stroke-white/50"
        height={BOX_SIZE_PX}
        strokeDasharray="3 3"
        width={BOX_SIZE_PX}
        x={end.x}
        y={end.y}
      />
      <circle
        className="fill-none stroke-white/70"
        cx={origin.x + HALF_BOX_PX}
        cy={origin.y + HALF_BOX_PX}
        r={4}
        strokeWidth={1.5}
      />
      {layers.map((layer) => (
        <g key={layer.tone}>
          <polyline
            className={`fill-none ${TONE_PATH_CLASS[layer.tone]}`}
            data-path={layer.tone}
            points={pointsAttribute(layer.points)}
            strokeDasharray={layer.isCut ? '5 4' : undefined}
            strokeLinejoin="round"
            strokeWidth={2}
          />
          {layer.jumps.map((jump) => (
            <g data-jump={layer.tone} key={jump.atMs}>
              <line
                className="stroke-white"
                strokeDasharray="2 2"
                strokeWidth={1.5}
                x1={jump.from.x + HALF_BOX_PX}
                x2={jump.to.x + HALF_BOX_PX}
                y1={jump.from.y + HALF_BOX_PX}
                y2={jump.to.y + HALF_BOX_PX}
              />
              <circle
                className="fill-white"
                cx={jump.from.x + HALF_BOX_PX}
                cy={jump.from.y + HALF_BOX_PX}
                r={3}
              />
              <circle
                className="fill-neutral-950 stroke-white"
                cx={jump.to.x + HALF_BOX_PX}
                cy={jump.to.y + HALF_BOX_PX}
                r={3}
                strokeWidth={1.5}
              />
            </g>
          ))}
        </g>
      ))}
      {/* A held box is a picture of the box at one moment, for the state key */}
      {heldBox === undefined ? null : (
        <rect
          className={`${TONE_FILL_CLASS[heldBox.tone]} opacity-90`}
          height={BOX_SIZE_PX}
          rx={6}
          width={BOX_SIZE_PX}
          x={heldBox.at.x}
          y={heldBox.at.y}
        />
      )}
    </svg>
  )
}
