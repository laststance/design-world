import type { ReactElement, ReactNode } from 'react'

import { pinnedBarOf } from './bar-controls.ts'
import type { BarControls, DeskState } from './bar-controls.ts'
import {
  BAR_CONTAINER_CLASS,
  BAR_CONTROLS_CLASS,
  BAR_FRAME_CLASS,
} from './class-names.ts'

/** What {@link BarContents} draws. */
interface BarContentsProps {
  /** The controls the layout's part of the bar is drawn from. */
  readonly bar: BarControls
  /** Draws a part at the start of the row; none by default. */
  readonly lead?: (bar: BarControls) => ReactNode
  /** The status line that takes the room between the lead and the controls; none in a sample of the key. */
  readonly statusLine?: string
  /** Draws the macro's controls at the right end. */
  readonly children: (bar: BarControls) => ReactNode
}

/**
 * Draws what stands in the menu bar's row: the layout's lead, the status line that takes the room that is left (and ends
 * in an ellipsis where it is too long), and the macro's controls at the right end. Where the bar's container is under
 * 38rem, the lead and the status line keep the first row, and the controls stand together on the row under it, at its
 * right end.
 *
 * The live bar of {@link Desk} and every sample of the state key draw it, with the same markup, so that a sample is the
 * live part of the bar and not a picture of one that can drift from it.
 *
 * @param props - The controls, the layout's two drawing functions and the status line.
 * @returns The row's parts.
 *
 * @example
 * ```tsx
 * <BarContents bar={bar} statusLine="No macro is running">{(controls) => <Pill {...controls} />}</BarContents>
 * ```
 */
export function BarContents({
  bar,
  lead,
  statusLine,
  children,
}: BarContentsProps): ReactElement {
  return (
    <>
      {lead === undefined ? null : lead(bar)}
      {statusLine === undefined ? null : (
        <p className="min-w-0 flex-1 truncate text-sm text-neutral-200">
          {statusLine}
        </p>
      )}
      <div className={BAR_CONTROLS_CLASS}>{children(bar)}</div>
    </>
  )
}

/** What {@link BarSample} draws. */
interface BarSampleProps {
  /** The state the sample holds: its phases, whether it holds a hover or an open popup, and its room. */
  readonly state: DeskState
  /** Draws a part at the start of the row; none by default. */
  readonly lead?: (bar: BarControls) => ReactNode
  /** Draws the macro's controls at the right end, as the live bar does. */
  readonly children: (bar: BarControls) => ReactNode
}

/**
 * Draws one state of a layout for the state key: the layout's own part of the bar, drawn by the same functions as the live
 * bar, in the state's phase and with no-op controls, on a small ground like the bar's. A state that is held by the pointer
 * or the keyboard in the live bar is held by the `isHeld` mark here, and a state of two phases (one that says a width stays)
 * draws one bar over the other.
 *
 * {@link Desk} gives each state of the layout to it as the sample of the key's item; the key draws it `aria-hidden` and
 * `inert`.
 *
 * @param props - The state, and the layout's two drawing functions.
 * @returns The bars of the state, one for each phase.
 *
 * @example
 * ```tsx
 * <BarSample state={{ id: 'idle', name: 'Idle', text: 'Quiet.', phases: ['idle'] }}>{(bar) => <Pill {...bar} />}</BarSample>
 * ```
 */
export function BarSample({
  state,
  lead,
  children,
}: BarSampleProps): ReactElement {
  return (
    <div className="grid gap-2">
      {state.phases.map((phase) => (
        // The room under the bar is a box of its own, so that the bar keeps its height and a popup hangs into the room
        <div
          className={`${BAR_CONTAINER_CLASS} ${state.roomClass ?? ''}`}
          key={phase}
        >
          <div className={`${BAR_FRAME_CLASS} rounded-xl bg-slate-800`}>
            <BarContents
              bar={pinnedBarOf(
                phase,
                state.openPanels ?? [],
                state.isHeld ?? false,
              )}
              lead={lead}
            >
              {children}
            </BarContents>
          </div>
        </div>
      ))}
    </div>
  )
}
