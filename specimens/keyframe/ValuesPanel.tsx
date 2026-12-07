import { useId } from 'react'
import type { Dispatch, ReactElement } from 'react'

import {
  HINT_CLASS,
  RANGE_CLASS,
  VALUES_CLASS,
  VALUE_FIELD_CLASS,
  VALUE_LABEL_CLASS,
} from './class-names.ts'
import { OPACITY_STEP, keyframeById, placeOf } from './keyframe-model.ts'
import type { KeyframeAction, KeyframeState } from './keyframe-model.ts'

/** What {@link ValuesPanel} draws. */
interface ValuesPanelProps {
  /** The specimen's state. */
  readonly state: KeyframeState
  /** The specimen's dispatch. */
  readonly dispatch: Dispatch<KeyframeAction>
}

/**
 * The two sliders that set the values the selected keyframe pins: the box's position along the lane and its opacity. With no
 * keyframe selected they are off, and a line says how to select one. The number of each value stands beside its label.
 *
 * The specimen draws it under the buttons.
 *
 * @param props - The state and the dispatch.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <ValuesPanel dispatch={dispatch} state={state} />
 * ```
 */
export function ValuesPanel({
  state,
  dispatch,
}: ValuesPanelProps): ReactElement {
  const positionId = useId()
  const opacityId = useId()
  const selected = keyframeById(state.keyframes, state.selectedId)
  return (
    <div className="flex flex-col gap-2">
      <div className={VALUES_CLASS}>
        <div className={VALUE_FIELD_CLASS}>
          <label className={VALUE_LABEL_CLASS} htmlFor={positionId}>
            <span>Position</span>
            <span className="tabular-nums" data-value="x">
              {selected === undefined ? '-' : `${String(selected.x)}%`}
            </span>
          </label>
          <input
            className={RANGE_CLASS}
            disabled={selected === undefined}
            id={positionId}
            max={100}
            min={0}
            onChange={(event) => {
              dispatch({
                type: 'set',
                field: 'x',
                value: event.currentTarget.valueAsNumber,
              })
            }}
            step={1}
            type="range"
            value={selected?.x ?? 0}
          />
        </div>
        <div className={VALUE_FIELD_CLASS}>
          <label className={VALUE_LABEL_CLASS} htmlFor={opacityId}>
            <span>Opacity</span>
            <span className="tabular-nums" data-value="opacity">
              {selected === undefined ? '-' : selected.opacity.toFixed(2)}
            </span>
          </label>
          <input
            className={RANGE_CLASS}
            disabled={selected === undefined}
            id={opacityId}
            max={1}
            min={0}
            onChange={(event) => {
              dispatch({
                type: 'set',
                field: 'opacity',
                value: event.currentTarget.valueAsNumber,
              })
            }}
            step={OPACITY_STEP}
            type="range"
            value={selected?.opacity ?? 1}
          />
        </div>
      </div>
      <p className={HINT_CLASS} data-values-hint="">
        {selected === undefined
          ? 'Select a keyframe (a diamond on the timeline) to set its values.'
          : `Setting the values of keyframe ${String(placeOf(state.keyframes, selected.id))}. The frames on both sides of it follow.`}
      </p>
    </div>
  )
}
