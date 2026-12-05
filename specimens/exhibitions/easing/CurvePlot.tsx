import type { ReactElement } from 'react'

import { progressAt } from './easing-curves.ts'
import type { EasingCurve } from './easing-curves.ts'

/** The plot's box: x runs from the left edge of the plot to its right edge, and progress 0 and 1 stand on two lines. */
const PLOT = { left: 14, width: 72, zero: 80, one: 30 }

/** One curve on a plot: the curve, the time its mark stands at, and how it is drawn. */
interface Trace {
  readonly curve: EasingCurve
  /** The share of the duration the mark stands at, from 0 to 1; no mark where `null`. */
  readonly time: number | null
  /** How the curve is told from another on the same plot: a solid line, or a dashed one. */
  readonly style: 'solid' | 'dashed'
}

/**
 * Places a share of the time on the plot's x axis.
 *
 * @param time - The share of the duration, from 0 to 1.
 * @returns The x coordinate in the plot's units.
 */
function xOf(time: number): number {
  return PLOT.left + PLOT.width * time
}

/**
 * Places a share of the distance covered on the plot's y axis, up for more.
 *
 * @param progress - The share of the distance, 0 at the start and 1 at the end; beyond them for the Back curves.
 * @returns The y coordinate in the plot's units.
 */
function yOf(progress: number): number {
  return PLOT.zero - (PLOT.zero - PLOT.one) * progress
}

/**
 * Draws easing curves as a graph of the distance covered against time: left to right is the time of the movement,
 * up is how far it has got. Where a plot holds one curve it also draws the two control points and the handles that
 * shape it, since the curve is a cubic Bezier; where it holds two, a solid line and a dashed one tell them apart, and
 * never the colour alone. A mark on each curve stands at the time given.
 *
 * It is a picture, hidden from assistive technology: the page's words and controls say the same in text.
 *
 * @param props - The curves to draw and a label for the group.
 * @returns The graph.
 *
 * @example
 * ```tsx
 * <CurvePlot traces={[{ curve, time: 0.5, style: 'solid' }]} />
 * ```
 */
export function CurvePlot({
  traces,
}: {
  readonly traces: readonly Trace[]
}): ReactElement {
  const isSingle = traces.length === 1
  return (
    <svg
      aria-hidden="true"
      className="mx-auto block h-auto max-h-[180px] w-full"
      data-plot=""
      viewBox="0 0 100 110"
    >
      <Guide progress={0} />
      <Guide progress={1} />
      {traces.map((trace) => (
        <g key={`${trace.style}-${trace.curve.name}`}>
          {isSingle && <Handles curve={trace.curve} />}
          <Line trace={trace} />
          {trace.time !== null && <Mark time={trace.time} trace={trace} />}
        </g>
      ))}
    </svg>
  )
}

/**
 * A dashed guide across the plot at a share of the distance: the line the movement starts on and the line it ends on.
 *
 * @param props - The share of the distance the guide stands at.
 * @returns The guide.
 *
 * @example
 * ```tsx
 * <Guide progress={1} />
 * ```
 */
function Guide({ progress }: { readonly progress: number }): ReactElement {
  return (
    <line
      stroke="var(--line-2)"
      strokeDasharray="2 2"
      x1={PLOT.left}
      x2={PLOT.left + PLOT.width}
      y1={yOf(progress)}
      y2={yOf(progress)}
    />
  )
}

/**
 * The two control points of a cubic Bezier with the handles that join each to its end of the curve: the four numbers
 * the curve is written with, drawn.
 *
 * @param props - The curve.
 * @returns The handles.
 *
 * @example
 * ```tsx
 * <Handles curve={curve} />
 * ```
 */
function Handles({ curve }: { readonly curve: EasingCurve }): ReactElement {
  const first = { x: xOf(curve.x1), y: yOf(curve.y1) }
  const second = { x: xOf(curve.x2), y: yOf(curve.y2) }
  return (
    <>
      <line
        stroke="var(--fg-3)"
        strokeDasharray="1.5 1.5"
        x1={xOf(0)}
        x2={first.x}
        y1={yOf(0)}
        y2={first.y}
      />
      <line
        stroke="var(--fg-3)"
        strokeDasharray="1.5 1.5"
        x1={xOf(1)}
        x2={second.x}
        y1={yOf(1)}
        y2={second.y}
      />
      <circle cx={first.x} cy={first.y} fill="var(--fg-3)" r="1.8" />
      <circle cx={second.x} cy={second.y} fill="var(--fg-3)" r="1.8" />
    </>
  )
}

/**
 * The line of one curve: a solid one, or a dashed one where it is told from another curve on the same plot.
 *
 * @param props - The trace to draw.
 * @returns The line.
 *
 * @example
 * ```tsx
 * <Line trace={{ curve, time: null, style: 'dashed' }} />
 * ```
 */
function Line({ trace }: { readonly trace: Trace }): ReactElement {
  const { curve } = trace
  return (
    <path
      d={`M ${xOf(0)} ${yOf(0)} C ${xOf(curve.x1)} ${yOf(curve.y1)} ${xOf(curve.x2)} ${yOf(curve.y2)} ${xOf(1)} ${yOf(1)}`}
      fill="none"
      stroke="var(--fg)"
      strokeDasharray={trace.style === 'dashed' ? '4 3' : undefined}
      strokeWidth="2"
    />
  )
}

/**
 * The mark on a curve at a time: a filled dot for the solid line and a ring for the dashed one.
 *
 * @param props - The trace and the time the mark stands at.
 * @returns The mark.
 *
 * @example
 * ```tsx
 * <Mark time={0.5} trace={{ curve, time: 0.5, style: 'solid' }} />
 * ```
 */
function Mark({
  trace,
  time,
}: {
  readonly trace: Trace
  readonly time: number
}): ReactElement {
  return (
    <circle
      cx={xOf(time)}
      cy={yOf(progressAt(trace.curve, time))}
      fill={trace.style === 'dashed' ? 'var(--s2)' : 'var(--fg)'}
      r="3.2"
      stroke="var(--fg)"
      strokeWidth="1.6"
    />
  )
}
