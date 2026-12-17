/** The three things the working pill can be doing. */
export type PillPhase = 'working' | 'stopping' | 'stopped'

/** What the pill says in a phase: its label, its button and the one sentence a screen reader hears. */
interface PillWords {
  /** The label beside the orb. */
  readonly label: string
  /** The words of the button at the pill's end. */
  readonly button: string
  /** The sentence the polite live region holds, so that a change of phase is announced once. */
  readonly status: string
  /** Whether the label is still being worked on, so that its dots count up and a band of light crosses it. */
  readonly isMoving: boolean
}

/** What the pill says in each phase, so that the component reads a row and never branches on a phase. */
export const PILL_WORDS: Readonly<Record<PillPhase, PillWords>> = {
  working: {
    label: 'Tarnquoll is using the computer',
    button: 'Stop',
    status: 'Tarnquoll is using the computer.',
    isMoving: true,
  },
  stopping: {
    label: 'Stopping Tarnquoll',
    button: 'Stopping',
    status: 'Stopping Tarnquoll.',
    isMoving: true,
  },
  stopped: {
    label: 'Tarnquoll stopped. Nothing else runs.',
    button: 'Resume',
    status: 'Tarnquoll has stopped.',
    isMoving: false,
  },
}

/** How long the pill says "Stopping" before it settles on "stopped", in milliseconds. */
export const STOPPING_MS = 900

/** What can happen to the pill. */
type PillAction =
  /** The reader pressed the button of the pill. */
  | { readonly type: 'press' }
  /** The stop went through. */
  | { readonly type: 'settle' }

/**
 * Moves the pill on: a press on Stop starts the stop, a press on Resume starts the work again, a press while the stop is
 * on its way changes nothing, and the end of the stop settles the pill on "stopped".
 *
 * The working pill specimen runs it in a reducer.
 *
 * @param phase - The phase before the action.
 * @param action - What happened.
 * @returns The phase after it.
 *
 * @example
 * ```ts
 * pillReducer('working', { type: 'press' }) // => 'stopping'
 * pillReducer('stopped', { type: 'press' }) // => 'working'
 * ```
 */
export function pillReducer(phase: PillPhase, action: PillAction): PillPhase {
  // Each action is one kind of change
  switch (action.type) {
    case 'press':
      // Stop starts the stop, Resume starts the work, and a press on a dimmed button does nothing
      if (phase === 'working') {
        return 'stopping'
      }
      return phase === 'stopped' ? 'working' : phase
    case 'settle':
      // Only a stop on its way settles; a late end after a resume cannot reach a phase it does not belong to
      return phase === 'stopping' ? 'stopped' : phase
  }
}
