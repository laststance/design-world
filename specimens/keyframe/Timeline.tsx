import { useRef } from 'react'
import type { Dispatch, KeyboardEvent, PointerEvent, ReactElement } from 'react'

import {
  DIAMOND_CLASS,
  HANDLE_CLASS,
  HANDLE_ROW_CLASS,
  PLAYHEAD_GRIP_CLASS,
  PLAYHEAD_LINE_CLASS,
  RULER_CLASS,
  RULER_TIME_CLASS,
  SCRUBBER_CLASS,
  SCRUBBER_LABEL_CLASS,
  TIMELINE_CLASS,
  TRACK_CLASS,
} from './class-names.ts'
import { dragHandlers } from './drag.ts'
import {
  DURATION_MS,
  MIN_GAP_MS,
  canMoveInTime,
  describePose,
  timeForKey,
  timeFromPointer,
} from './keyframe-model.ts'
import type { KeyframeAction, KeyframeState } from './keyframe-model.ts'

/** The times the ruler names, in milliseconds. */
const RULER_TIMES: readonly number[] = [0, 250, 500, 750, 1000]

/** What {@link Timeline} draws. */
interface TimelineProps {
  /** The specimen's state. */
  readonly state: KeyframeState
  /** The specimen's dispatch. */
  readonly dispatch: Dispatch<KeyframeAction>
}

/**
 * Writes a time as the CSS `left` of something on the track.
 *
 * @param ms - The time, in milliseconds.
 * @returns A percentage of the track's width.
 *
 * @example
 * ```ts
 * leftOfTime(250) // => '25%'
 * ```
 */
function leftOfTime(ms: number): string {
  return `${String((ms / DURATION_MS) * 100)}%`
}

/**
 * The timeline: a scrubber bar on top, a row of keyframe handles under it, a white playhead line through both, and a ruler.
 * The playhead's grip on the bar and its line are drawn on the track itself, so that both stand at the same share of the
 * same width (the bar reaches 22 px past the track at each end, so a grip drawn inside the bar stood off the line).
 * The scrubber is a slider: the pointer sets the playhead anywhere on it and drags it, and Left and Right (with Shift for the
 * big step) move it from the keyboard. Each keyframe handle is a slider too: drag it along the row, or focus it and use the
 * arrow keys, to move the keyframe in time. The first and last keyframes are pinned to the ends and only select. A handle that
 * takes the focus is selected, so the values panel edits it.
 *
 * The specimen draws it under the stage.
 *
 * @param props - The state and the dispatch.
 * @returns The timeline.
 *
 * @example
 * ```tsx
 * <Timeline dispatch={dispatch} state={state} />
 * ```
 */
export function Timeline({ state, dispatch }: TimelineProps): ReactElement {
  const trackRef = useRef<HTMLDivElement>(null)

  /**
   * Finds the time under a pointer, measured along the track.
   *
   * @param event - The pointer event.
   * @returns The time, snapped to 10 ms.
   */
  function timeOf(event: PointerEvent<HTMLElement>): number {
    const box = trackRef.current?.getBoundingClientRect()
    return timeFromPointer(event.clientX, box?.left ?? 0, box?.width ?? 0)
  }

  /**
   * Moves the playhead for a key on the scrubber.
   *
   * @param event - The keyboard event.
   */
  function scrubWithKey(event: KeyboardEvent<HTMLElement>): void {
    const ms = timeForKey(state.playheadMs, event.key, event.shiftKey)
    // Every other key keeps its own job
    if (ms === null) {
      return
    }
    event.preventDefault()
    dispatch({ type: 'scrub', ms })
  }

  const scrubbing = dragHandlers({
    onStart: (event) => {
      dispatch({ type: 'grab', target: 'playhead' })
      dispatch({ type: 'scrub', ms: timeOf(event) })
    },
    onMove: (event) => {
      dispatch({ type: 'scrub', ms: timeOf(event) })
    },
    onEnd: () => {
      dispatch({ type: 'release' })
    },
  })

  return (
    <div className={TIMELINE_CLASS} data-timeline="">
      <div className={TRACK_CLASS} ref={trackRef}>
        <div
          aria-label="Playhead"
          aria-orientation="horizontal"
          aria-valuemax={DURATION_MS}
          aria-valuemin={0}
          aria-valuenow={Math.round(state.playheadMs)}
          aria-valuetext={`${String(Math.round(state.playheadMs))} ms`}
          className={SCRUBBER_CLASS}
          data-playhead=""
          data-specimen-start=""
          onKeyDown={scrubWithKey}
          role="slider"
          tabIndex={0}
          {...scrubbing}
        >
          <span aria-hidden="true" className={SCRUBBER_LABEL_CLASS}>
            Drag to scrub
          </span>
        </div>
        {/* The grip is a child of the track, as the line is, so that one percentage of one width places both */}
        <span
          className={PLAYHEAD_GRIP_CLASS}
          data-playhead-grip=""
          style={{ left: leftOfTime(state.playheadMs) }}
        />
        <span
          className={PLAYHEAD_LINE_CLASS}
          data-playhead-line=""
          style={{ left: leftOfTime(state.playheadMs) }}
        />
        <div className={HANDLE_ROW_CLASS}>
          {state.keyframes.map((keyframe, index) => {
            const isPinned = !canMoveInTime(state.keyframes, keyframe.id)
            const isSelected = keyframe.id === state.selectedId
            const before = state.keyframes[index - 1]
            const after = state.keyframes[index + 1]
            const dragging = dragHandlers({
              onStart: () => {
                dispatch({ type: 'select', id: keyframe.id })
                // The ends of the timeline are pinned: they select and do not drag
                if (!isPinned) {
                  dispatch({ type: 'grab', target: 'keyframe' })
                }
              },
              onMove: (event) => {
                // A keyframe pinned at an end of the timeline never moves in time
                if (!isPinned) {
                  dispatch({
                    type: 'move',
                    id: keyframe.id,
                    ms: timeOf(event),
                  })
                }
              },
              onEnd: () => {
                dispatch({ type: 'release' })
              },
            })
            return (
              <div
                aria-label={`Keyframe ${String(index + 1)} of ${String(state.keyframes.length)}`}
                aria-orientation="horizontal"
                aria-readonly={isPinned}
                aria-valuemax={
                  isPinned
                    ? keyframe.timeMs
                    : (after?.timeMs ?? DURATION_MS) - MIN_GAP_MS
                }
                aria-valuemin={
                  isPinned
                    ? keyframe.timeMs
                    : (before?.timeMs ?? 0) + MIN_GAP_MS
                }
                aria-valuenow={keyframe.timeMs}
                aria-valuetext={`${String(keyframe.timeMs)} ms, ${describePose(keyframe)}`}
                className={HANDLE_CLASS}
                data-keyframe-id={keyframe.id}
                data-selected={isSelected}
                key={keyframe.id}
                onFocus={() => {
                  dispatch({ type: 'select', id: keyframe.id })
                }}
                onKeyDown={(event) => {
                  const ms = timeForKey(
                    keyframe.timeMs,
                    event.key,
                    event.shiftKey,
                  )
                  // Every other key keeps its own job
                  if (ms === null) {
                    return
                  }
                  event.preventDefault()
                  // A pinned end has nowhere to go
                  if (!isPinned) {
                    dispatch({ type: 'move', id: keyframe.id, ms })
                  }
                }}
                role="slider"
                style={{ left: leftOfTime(keyframe.timeMs) }}
                tabIndex={0}
                {...dragging}
              >
                <span className={DIAMOND_CLASS} data-selected={isSelected} />
              </div>
            )
          })}
        </div>
      </div>
      <div aria-hidden="true" className={RULER_CLASS}>
        {RULER_TIMES.map((ms) => (
          <span
            className={RULER_TIME_CLASS}
            key={ms}
            style={{ left: leftOfTime(ms) }}
          >
            {ms} ms
          </span>
        ))}
      </div>
    </div>
  )
}
