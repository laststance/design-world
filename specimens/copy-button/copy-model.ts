/**
 * What a copy button goes through: the phases of one press, the actions that move between them, and the words the
 * button and its live region say in each. Pure, so that the specimen's component only draws it and a unit test holds
 * every rule.
 */

/**
 * The phase of a copy button.
 * - `idle`: ready to be pressed.
 * - `copying`: a press is being written to the clipboard.
 * - `copied`: the clipboard took the text; the button confirms for a moment.
 * - `failed`: the clipboard refused; the text is selected so that the person can copy it by hand.
 */
export type CopyPhase = 'idle' | 'copying' | 'copied' | 'failed'

/** What can happen to a copy button: a press, the clipboard's answer, and the timer that takes the confirmation away. */
type CopyAction =
  | { readonly type: 'press' }
  | { readonly type: 'succeeded' }
  | { readonly type: 'refused' }
  | { readonly type: 'reset' }

/** The shortest time the copying phase shows, so that a clipboard that answers at once does not flash the state. */
export const COPYING_MINIMUM_MS = 400

/** How long "Copied" stays before the button goes back to idle: long enough to read, short enough to press again. */
const COPIED_RESET_MS = 2000

/** How long a failed copy stays, longer than a success, because the person has to read what to do by hand. */
const FAILED_RESET_MS = 6000

/**
 * Moves a copy button to its next phase.
 *
 * The specimen's hook runs it with `useReducer`. A press while a copy is already running changes nothing, so the
 * clipboard is written once, and an answer that arrives when no copy is running is ignored.
 *
 * @param phase - The phase now.
 * @param action - What happened.
 * @returns The next phase.
 *
 * @example
 * ```ts
 * copyReducer('idle', { type: 'press' }) // => 'copying'
 * copyReducer('copying', { type: 'press' }) // => 'copying'
 * copyReducer('copying', { type: 'refused' }) // => 'failed'
 * ```
 */
export function copyReducer(phase: CopyPhase, action: CopyAction): CopyPhase {
  // Each action has its own rule
  switch (action.type) {
    // A press starts a copy, unless one is already running; a press on "Copied" or "failed" starts again
    case 'press':
      return phase === 'copying' ? phase : 'copying'
    // Only a running copy can succeed
    case 'succeeded':
      return phase === 'copying' ? 'copied' : phase
    // Only a running copy can be refused
    case 'refused':
      return phase === 'copying' ? 'failed' : phase
    // The timer takes only a confirmation away, never a running copy
    case 'reset':
      return phase === 'copied' || phase === 'failed' ? 'idle' : phase
  }
}

/**
 * Says how long a confirmation stays before the timer resets the button.
 *
 * @param phase - The phase now.
 * @returns The time in milliseconds, or `null` for a phase that no timer ends.
 *
 * @example
 * ```ts
 * resetDelayOf('copied') // => 2000
 * resetDelayOf('idle') // => null
 * ```
 */
export function resetDelayOf(phase: CopyPhase): number | null {
  // Each confirmation has its own time; idle and copying wait for an event, not for a timer
  switch (phase) {
    case 'copied':
      return COPIED_RESET_MS
    case 'failed':
      return FAILED_RESET_MS
    case 'idle':
    case 'copying':
      return null
  }
}

/**
 * Writes the sentence a live region says for a phase: what happened to what, and what to do after a failure. After a
 * refusal the text is selected, and a keyboard copies it with Ctrl+C or Command+C; a screen that has only a finger has no
 * such keys, so its sentence says to touch and hold the text and choose Copy.
 *
 * @param phase - The phase now.
 * @param subject - What the button copies, as a short noun phrase ("install command").
 * @param isTouchScreen - Whether the main pointer is a finger, which has no Ctrl or Command key to press.
 * @returns The sentence, or an empty string for a phase that says nothing: idle clears the region, and copying stays
 * silent so that a press is announced once, by its result.
 *
 * @example
 * ```ts
 * announcementFor('copied', 'install command', false) // => 'Copied the install command to the clipboard.'
 * announcementFor('failed', 'invite link', true) // => 'Could not copy the invite link. It is selected: touch and hold it, then choose Copy.'
 * announcementFor('copying', 'install command', false) // => ''
 * ```
 */
export function announcementFor(
  phase: CopyPhase,
  subject: string,
  isTouchScreen: boolean,
): string {
  // Only the two answers of the clipboard say anything
  switch (phase) {
    case 'copied':
      return `Copied the ${subject} to the clipboard.`
    case 'failed':
      return isTouchScreen
        ? `Could not copy the ${subject}. It is selected: touch and hold it, then choose Copy.`
        : `Could not copy the ${subject}. It is selected: press Ctrl+C or Command+C to copy it.`
    case 'idle':
    case 'copying':
      return ''
  }
}

/**
 * Chooses the words on a labelled copy button for a phase. The icon-only button keeps one accessible name and does not
 * use this.
 *
 * @param phase - The phase now.
 * @param idleLabel - The words while idle ("Copy link").
 * @returns The words to show.
 *
 * @example
 * ```ts
 * labelFor('copied', 'Copy link') // => 'Copied'
 * labelFor('idle', 'Copy link') // => 'Copy link'
 * ```
 */
export function labelFor(phase: CopyPhase, idleLabel: string): string {
  // Each phase has its own words
  switch (phase) {
    case 'copying':
      return 'Copying…'
    case 'copied':
      return 'Copied'
    case 'failed':
      return 'Copy failed'
    case 'idle':
      return idleLabel
  }
}
