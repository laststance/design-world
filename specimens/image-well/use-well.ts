import { useId, useReducer } from 'react'
import type { ActionDispatch } from 'react'

import { initialWellState, wellReducer } from './background-model.ts'
import type { WellAction, WellState } from './background-model.ts'
import { useImageIntake } from './use-image-intake.ts'
import type { ImageIntake } from './use-image-intake.ts'

/** What an image-well variant gets from {@link useWell}. */
interface Well {
  /** The settings. */
  readonly state: WellState
  /** Moves the settings on. */
  readonly dispatch: ActionDispatch<[action: WellAction]>
  /** The intake that takes pressed, dropped and pasted pictures. */
  readonly intake: ImageIntake
  /** The id of the line that says what a well takes. */
  readonly hintId: string
}

/**
 * Holds an image-well variant's settings: the state and its reducer, the intake of pictures, and the id that ties a well
 * to its hint line.
 *
 * Every one of the five variants calls it once.
 *
 * @returns The state, the dispatcher, the intake and the hint id.
 *
 * @example
 * ```tsx
 * const { state, dispatch, intake, hintId } = useWell()
 * ```
 */
export function useWell(): Well {
  const [state, dispatch] = useReducer(wellReducer, undefined, initialWellState)
  const intake = useImageIntake(dispatch)
  const hintId = useId()
  return { state, dispatch, intake, hintId }
}
