import type { SpecimenMessage } from '../../../lib/specimen-messages.ts'

/** How long the stage waits for a frame's `ready` before it says it could not load the specimen. */
export const READY_TIMEOUT_MS = 8000

/** How many random bytes make a frame's token. */
const TOKEN_BYTES = 16

/** Where the stage's frame stands. */
export type FrameState =
  | {
      /** No frame: before hydration, or while the reader has not pressed Play. */
      readonly phase: 'idle'
    }
  | {
      /**
       * `loading`: the frame is created and the still shows until it is ready; `ready`: the running specimen
       * replaced the still; `failed`: no `ready` came in time, so the still stays with "Could not load".
       */
      readonly phase: 'loading' | 'ready' | 'failed'
      /** The variant the frame runs. */
      readonly variantId: string
      /** The token in the frame's address, which its `ready` must carry. */
      readonly token: string
    }

/** What happens to the stage's frame. */
type FrameEvent =
  | {
      readonly type: 'load'
      readonly variantId: string
      readonly token: string
    }
  | { readonly type: 'message'; readonly message: SpecimenMessage }
  | { readonly type: 'timeout'; readonly token: string }
  | { readonly type: 'stop' }

/** A frame that exists: loading, ready or failed. */
type ExistingFrame = Exclude<FrameState, { readonly phase: 'idle' }>

/**
 * Tells whether a `ready` message belongs to the frame the stage is waiting for: the same variant and the token
 * the stage put in the frame's address. A message with another token comes from a frame the stage no longer shows.
 *
 * @param frame - The frame the stage shows.
 * @param message - A message of the protocol.
 * @returns Whether the message makes the frame ready.
 */
function isOwnReady(frame: ExistingFrame, message: SpecimenMessage): boolean {
  return (
    message.type === 'ready' &&
    message.variantId === frame.variantId &&
    message.token === frame.token
  )
}

/**
 * Works out where the stage's frame stands after something happens to it: a new frame loads with a new token; only
 * a `ready` with the matching variant and token replaces the still (one that arrives after the time-out still
 * does); the time-out of the current token makes it fail; a stop removes it.
 *
 * The stage's frame hook dispatches every event through it.
 *
 * @param state - Where the frame stands.
 * @param event - What happened.
 * @returns Where it stands now.
 *
 * @example
 * ```ts
 * frameReducer({ phase: 'loading', variantId: 'drawer--push', token: 'a1' }, { type: 'timeout', token: 'a1' })
 * // => { phase: 'failed', variantId: 'drawer--push', token: 'a1' }
 * ```
 */
export function frameReducer(state: FrameState, event: FrameEvent): FrameState {
  // A load starts a frame, a message can make it ready, a time-out can fail it, and a stop removes it
  switch (event.type) {
    case 'load':
      return {
        phase: 'loading',
        variantId: event.variantId,
        token: event.token,
      }
    case 'message':
      // Only the frame the stage shows can become ready, once
      if (state.phase === 'idle' || !isOwnReady(state, event.message)) {
        return state
      }
      return { ...state, phase: 'ready' }
    case 'timeout':
      // A time-out counts only for the frame it was started for, while it is still loading
      return state.phase === 'loading' && state.token === event.token
        ? { ...state, phase: 'failed' }
        : state
    case 'stop':
      return { phase: 'idle' }
  }
}

/**
 * Gives the frame as the stage shows it for the variant on the stage: the frame itself when it runs that variant,
 * else no frame. Between a switch of variant and the start of the next frame, the previous variant's frame is not
 * shown, so the stage shows the new variant's still rather than a frame that is still loading.
 *
 * The stage's frame hook calls it while the stage renders.
 *
 * @param state - Where the frame stands.
 * @param variantId - The variant the stage runs, or `undefined` while it runs none.
 * @returns The frame, or `idle` when it belongs to another variant.
 *
 * @example
 * ```ts
 * frameOfVariant({ phase: 'ready', variantId: 'drawer--overlay', token: 'a1' }, 'drawer--push') // => { phase: 'idle' }
 * ```
 */
export function frameOfVariant(
  state: FrameState,
  variantId: string | undefined,
): FrameState {
  // A frame left from the variant before the switch is not the stage's any more
  return state.phase !== 'idle' && state.variantId === variantId
    ? state
    : { phase: 'idle' }
}

/**
 * Decides whether the stage waits for the reader to press Play before it creates the frame: only for a variant that
 * moves by itself, shown to a reader who asked for reduced motion and has not pressed Play yet. Until then the still
 * shows with a "Play" button.
 *
 * The stage calls it when it renders.
 *
 * @param input - Whether the reader asked for reduced motion, whether the variant moves by itself, and whether the
 * reader pressed Play.
 * @returns Whether to wait for Play.
 *
 * @example
 * ```ts
 * waitsForPlay({ prefersReducedMotion: true, movesByItself: true, playPressed: false }) // => true
 * waitsForPlay({ prefersReducedMotion: true, movesByItself: false, playPressed: false }) // => false
 * ```
 */
export function waitsForPlay(input: {
  readonly prefersReducedMotion: boolean
  readonly movesByItself: boolean
  readonly playPressed: boolean
}): boolean {
  return input.prefersReducedMotion && input.movesByItself && !input.playPressed
}

/**
 * Makes a token new to one frame: random bytes as hex, which the frame's address carries and its `ready` sends back.
 *
 * The stage calls it each time it creates a frame, with the browser's `crypto.getRandomValues`.
 *
 * @param fillRandom - Fills an array with random bytes.
 * @returns 32 hex digits.
 *
 * @example
 * ```ts
 * newFrameToken((bytes) => crypto.getRandomValues(bytes)) // => '9f86d081884c7d659a2feaa0c55ad015'
 * ```
 */
export function newFrameToken(
  fillRandom: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array<ArrayBuffer>,
): string {
  return Array.from(fillRandom(new Uint8Array(TOKEN_BYTES)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}
