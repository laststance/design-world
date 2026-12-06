import { Button } from '@base-ui/react/button'
import type { Dispatch, ReactElement } from 'react'

import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  CONTROL_ICON_FIRST_CLASS,
  CONTROLS_CLASS,
} from '../shared/transport-class-names.ts'
import { TransportIcon } from '../shared/transport-icons.tsx'

import { MAX_KEYFRAMES, canMoveInTime } from './keyframe-model.ts'
import type { KeyframeAction, KeyframeState } from './keyframe-model.ts'

/** What {@link KeyframeControls} draws. */
interface KeyframeControlsProps {
  /** The specimen's state. */
  readonly state: KeyframeState
  /** Whether the reader's system asks for less motion: Play is then off. */
  readonly isMotionReduced: boolean
  /** The specimen's dispatch. */
  readonly dispatch: Dispatch<KeyframeAction>
}

/**
 * The buttons of the specimen: Play or Pause, Add keyframe, Remove keyframe and Reset. Each is a real button 44 px tall with
 * its name in words. One with nothing to do is dashed and dim but stays on the Tab path (it is `aria-disabled`, not
 * `disabled`): Play when less motion is asked for, Add keyframe at four keyframes, and Remove keyframe unless a keyframe
 * between the ends is selected.
 *
 * The specimen draws it under the timeline.
 *
 * @param props - The state, the motion setting and the dispatch.
 * @returns The row of buttons.
 *
 * @example
 * ```tsx
 * <KeyframeControls dispatch={dispatch} isMotionReduced={false} state={state} />
 * ```
 */
export function KeyframeControls({
  state,
  isMotionReduced,
  dispatch,
}: KeyframeControlsProps): ReactElement {
  const buttonClass = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`
  // Play, Pause and Reset hold an icon before their words: the icon's side gives up 2px
  const iconButtonClass = `${buttonClass} ${CONTROL_ICON_FIRST_CLASS}`
  const canRemove =
    state.selectedId !== null &&
    canMoveInTime(state.keyframes, state.selectedId)
  return (
    <div className={CONTROLS_CLASS}>
      <Button
        className={iconButtonClass}
        disabled={isMotionReduced}
        focusableWhenDisabled
        onClick={() => {
          dispatch({ type: state.isPlaying ? 'pause' : 'play' })
        }}
      >
        <TransportIcon name={state.isPlaying ? 'pause' : 'play'} />
        {state.isPlaying ? 'Pause' : 'Play'}
      </Button>
      <Button
        className={buttonClass}
        disabled={state.keyframes.length >= MAX_KEYFRAMES}
        focusableWhenDisabled
        onClick={() => {
          dispatch({ type: 'add' })
        }}
      >
        Add keyframe
      </Button>
      <Button
        className={buttonClass}
        disabled={!canRemove}
        focusableWhenDisabled
        onClick={() => {
          dispatch({ type: 'remove' })
        }}
      >
        Remove keyframe
      </Button>
      <Button
        className={iconButtonClass}
        onClick={() => {
          dispatch({ type: 'reset' })
        }}
      >
        <TransportIcon name="replay" />
        Reset
      </Button>
    </div>
  )
}
