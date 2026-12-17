/** The two jobs the one card does: it signs a returning person in, or it signs a new person up. */
export type CardMode = 'sign-in' | 'sign-up'

/** The words one mode swaps in: everything else on the card stays where it is. */
interface ModeWords {
  /** The card's heading. */
  readonly title: string
  /** The sentence under the heading. */
  readonly lead: string
  /** The question in the footer strip. */
  readonly ask: string
  /** The words of the footer button, which switches to the other mode. */
  readonly switchTo: string
}

/**
 * The words of both modes as a table, so that no branch in the card chooses a sentence: the card reads the row of its
 * mode. The button's label is the same in both, which is why it is not here.
 */
export const MODE_WORDS: Readonly<Record<CardMode, ModeWords>> = {
  'sign-in': {
    title: 'Sign in to Speltquoll',
    lead: 'Welcome back. Use the account you made your notebook with.',
    ask: 'New to Speltquoll?',
    switchTo: 'Sign up',
  },
  'sign-up': {
    title: 'Create your account',
    lead: 'Welcome. One press with an account you already have gets you started.',
    ask: 'Have an account already?',
    switchTo: 'Sign in',
  },
}

/**
 * Gives the mode the footer button switches to.
 *
 * @param mode - The mode the card is in.
 * @returns The other mode.
 *
 * @example
 * ```ts
 * otherMode('sign-in') // => 'sign-up'
 * ```
 */
export function otherMode(mode: CardMode): CardMode {
  return mode === 'sign-in' ? 'sign-up' : 'sign-in'
}

/**
 * What the line under the button says while the button is at rest: what a press will do. The line keeps the room of
 * two lines for the sentences a press brings, so that the card does not grow when it speaks, and at rest this sentence
 * fills that room, which was a blank band of 60px under the button (#689, `DESIGN.md`, "Room held for a press is a
 * place the layout already has, never a blank band at rest").
 */
export const RESTING_LINE =
  'Chertwhorl confirms who you are, then brings you back to this card.'
