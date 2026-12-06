import { Button } from '@base-ui/react/button'
import { Toggle } from '@base-ui/react/toggle'
import type { ActionDispatch, ReactElement } from 'react'

import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  CONTROL_ICON_FIRST_CLASS,
  CONTROL_ICON_LAST_CLASS,
  CONTROLS_CLASS,
} from '../shared/transport-class-names.ts'
import { TransportIcon } from '../shared/transport-icons.tsx'

import type { RotationAction, RotationState } from './rotation-model.ts'

/** What {@link RotationControls} draws. */
interface RotationControlsProps {
  /** Whether the reader wants the words to rotate: the Pause or Play button says what it will do. */
  readonly isPlaying: RotationState['isPlaying']
  /** Whether the list is one word, which leaves nothing for the buttons to do. */
  readonly isSingle: RotationState['isSingle']
  /** Sends what a press did to the rotation's reducer. */
  readonly dispatch: ActionDispatch<[action: RotationAction]>
}

/**
 * The controls of the rotating headline: Previous word, Pause or Play, Next word, and a switch that cuts the list to one
 * word. Each is a real button 44 px tall with its name in words, so that a keyboard, a screen reader and a finger all
 * reach it. Pause and Play are one button whose name says what it will do, as a carousel's rotation control does.
 *
 * The specimen draws it under the headline.
 *
 * @param props - Whether the words play, whether the list is one word, and the reducer's dispatch.
 * @returns The row of controls.
 *
 * @example
 * ```tsx
 * <RotationControls dispatch={dispatch} isPlaying isSingle={false} />
 * ```
 */
export function RotationControls({
  isPlaying,
  isSingle,
  dispatch,
}: RotationControlsProps): ReactElement {
  const buttonClass = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`
  // The icon's side gives up 2px: before the words for Previous word and Play or Pause, after them for Next word
  const iconFirstClass = `${buttonClass} ${CONTROL_ICON_FIRST_CLASS}`
  const iconLastClass = `${buttonClass} ${CONTROL_ICON_LAST_CLASS}`
  return (
    <div className={CONTROLS_CLASS}>
      <Button
        className={iconFirstClass}
        disabled={isSingle}
        onClick={() => {
          dispatch({ type: 'step', direction: -1 })
        }}
      >
        <TransportIcon name="previous" />
        Previous word
      </Button>
      <Button
        className={iconFirstClass}
        disabled={isSingle}
        onClick={() => {
          dispatch({ type: 'toggle-play' })
        }}
      >
        <TransportIcon name={isPlaying ? 'pause' : 'play'} />
        {isPlaying ? 'Pause' : 'Play'}
      </Button>
      <Button
        className={iconLastClass}
        disabled={isSingle}
        onClick={() => {
          dispatch({ type: 'step', direction: 1 })
        }}
      >
        Next word
        <TransportIcon name="next" />
      </Button>
      <Toggle
        className={buttonClass}
        onPressedChange={(isOn) => {
          dispatch({ type: 'single', isOn })
        }}
        pressed={isSingle}
      >
        One word only
      </Toggle>
    </div>
  )
}
