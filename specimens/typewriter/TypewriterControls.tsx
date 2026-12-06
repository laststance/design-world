import { Button } from '@base-ui/react/button'
import type { ActionDispatch, ReactElement } from 'react'

import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  CONTROL_ICON_FIRST_CLASS,
  CONTROLS_CLASS,
} from '../shared/transport-class-names.ts'
import { TransportIcon } from '../shared/transport-icons.tsx'

import type {
  AvailableControls,
  TypewriterAction,
  TypewriterState,
} from './typewriter-model.ts'

/** What {@link TypewriterControls} draws. */
interface TypewriterControlsProps {
  /** Whether the reader pressed Pause: the first control says Play then. */
  readonly isPaused: TypewriterState['isPaused']
  /** Which controls have something to do; the others are dashed and dim. */
  readonly available: AvailableControls
  /** Sends what a press did to the reducer. */
  readonly dispatch: ActionDispatch<[action: TypewriterAction]>
}

/**
 * The controls of the typewriter: Pause or Play, Replay and Skip to end. Each is a real button 44 px tall with its name
 * in words. A control with nothing to do is dashed and dim but stays on the Tab path (it is `aria-disabled`, not
 * `disabled`), so that the focus on Skip to end does not vanish at the moment its press finishes the typing.
 *
 * The specimen draws it under the line.
 *
 * @param props - Whether it is paused, which controls have something to do, and the reducer's dispatch.
 * @returns The row of controls.
 *
 * @example
 * ```tsx
 * <TypewriterControls available={controlsOf(state)} dispatch={dispatch} isPaused={false} />
 * ```
 */
export function TypewriterControls({
  isPaused,
  available,
  dispatch,
}: TypewriterControlsProps): ReactElement {
  // Every button holds its icon before its words: the icon's side gives up 2px
  const buttonClass = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS} ${CONTROL_ICON_FIRST_CLASS}`
  return (
    <div className={CONTROLS_CLASS}>
      <Button
        className={buttonClass}
        disabled={!available.canTogglePause}
        focusableWhenDisabled
        onClick={() => {
          dispatch({ type: 'toggle-pause' })
        }}
      >
        <TransportIcon name={isPaused ? 'play' : 'pause'} />
        {isPaused ? 'Play' : 'Pause'}
      </Button>
      <Button
        className={buttonClass}
        disabled={!available.canReplay}
        focusableWhenDisabled
        onClick={() => {
          dispatch({ type: 'replay' })
        }}
      >
        <TransportIcon name="replay" />
        Replay
      </Button>
      <Button
        className={buttonClass}
        disabled={!available.canSkip}
        focusableWhenDisabled
        onClick={() => {
          dispatch({ type: 'skip' })
        }}
      >
        <TransportIcon name="skip-to-end" />
        Skip to end
      </Button>
    </div>
  )
}
