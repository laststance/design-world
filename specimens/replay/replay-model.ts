/**
 * The rules of a specimen whose motion plays once and has to be watched again: where the thing stands (at rest or moved),
 * how many times it has been played, and how slowly. It holds no React, so that a test reads it without a screen.
 *
 * Arc motion and Bounce share it: a second play is one press of Replay, and a speed that is four times slower lets the
 * reader see what a motion of under a second does.
 */

/** How fast the motion plays: its own time, or four times as long, to be watched. */
export type Speed = 'normal' | 'slow'

/** What each speed multiplies a motion's own duration by. */
const SPEED_FACTORS: Readonly<Record<Speed, number>> = {
  normal: 1,
  slow: 4,
}

/** Where the things stand: at their start, or moved to their goal (by a motion, or at once under reduced motion). */
export type Phase = 'rest' | 'moved'

/** What the specimen keeps about its motion. */
export interface ReplayState {
  /** Where the things stand. */
  readonly phase: Phase
  /** How many times the motion has been started; a new number remounts the moving things, so that it plays from its start. */
  readonly run: number
  /** How fast the motion plays. */
  readonly speed: Speed
}

/** What a reader can do: play, put the things back at rest, or choose a speed. */
export type ReplayAction =
  | { readonly type: 'play' }
  | { readonly type: 'rest' }
  | { readonly type: 'speed'; readonly speed: Speed }

/**
 * Gives the state a specimen starts in: at rest, never played, at its own speed.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialReplayState() // => { phase: 'rest', run: 0, speed: 'normal' }
 * ```
 */
export function initialReplayState(): ReplayState {
  return { phase: 'rest', run: 0, speed: 'normal' }
}

/**
 * Applies what the reader did. Playing starts the motion from its start whatever the state was, which is what lets one
 * press of Replay play it a second time. A new speed while the things are moved plays the motion again at that speed,
 * since a motion whose length changes while it runs would jump.
 *
 * The specimens' `useReducer` calls it.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * replayReducer({ phase: 'moved', run: 1, speed: 'normal' }, { type: 'play' }) // => { phase: 'moved', run: 2, speed: 'normal' }
 * ```
 */
export function replayReducer(
  state: ReplayState,
  action: ReplayAction,
): ReplayState {
  // Playing starts over, from any state
  if (action.type === 'play') {
    return { ...state, phase: 'moved', run: state.run + 1 }
  }
  // Back to rest keeps the run, so that nothing plays
  if (action.type === 'rest') {
    return { ...state, phase: 'rest' }
  }
  // Choosing the speed already on changes nothing
  if (action.speed === state.speed) {
    return state
  }
  // A new speed while the things are moved plays the motion again at that speed; at rest it only sets the speed
  return {
    ...state,
    speed: action.speed,
    run: state.phase === 'moved' ? state.run + 1 : state.run,
  }
}

/**
 * Gives how long a motion takes at a speed.
 *
 * @param baseMs - The motion's own duration, in milliseconds.
 * @param speed - The speed chosen.
 * @returns The duration to play it in, in milliseconds.
 *
 * @example
 * ```ts
 * durationOf(1000, 'slow') // => 4000
 * ```
 */
export function durationOf(baseMs: number, speed: Speed): number {
  return baseMs * SPEED_FACTORS[speed]
}
