/** The part of a browser's `ValidityState` that the specimen reads, so that the judging stands apart from the browser. */
interface ValidityFlags {
  /** The box is `required` and empty. */
  readonly valueMissing: boolean
  /** The box has an address type and its value is not the shape of one. */
  readonly typeMismatch: boolean
}

/** Where the sign-in form stands. */
type BubblePhase = 'fresh' | 'rejected' | 'fixed' | 'done'

/** What the specimen remembers about the form. */
interface BubbleState {
  /** What the box holds. */
  readonly value: string
  /** Where the form stands: nothing asked yet, rejected by the browser, fixed since, or sent. */
  readonly phase: BubblePhase
  /** The page's own line about what the browser found, or an empty string when nothing was found. */
  readonly problem: string
}

/** What the browser and the reader can do. */
type BubbleEvent =
  | {
      readonly type: 'changed'
      readonly value: string
      readonly flags: ValidityFlags
    }
  | {
      readonly type: 'rejected'
      readonly value: string
      readonly flags: ValidityFlags
    }
  | { readonly type: 'sent' }

/**
 * Writes the page's own line for what the browser found wrong with an address, in the page's words and not the
 * browser's: the browser's sentence is its own, differs from one browser and one language to the next, and lives in a
 * bubble that goes after a few seconds, so the page says it again where a reader can come back to it.
 *
 * {@link bubbleReducer} calls it when the browser rejects the form.
 *
 * @param value - What the box holds.
 * @param flags - What the browser's check found.
 * @returns A sentence that says what is wrong and what to do, or an empty string when the browser found nothing.
 *
 * @example
 * ```ts
 * problemWords('', { valueMissing: true, typeMismatch: false }) // => 'Enter your email address.'
 * problemWords('alder.brindle', { valueMissing: false, typeMismatch: true }) // => 'Include an @ in the address. "alder.brindle" has none.'
 * problemWords('alder@', { valueMissing: false, typeMismatch: true }) // => 'Add the part after the @.'
 * ```
 */
export function problemWords(value: string, flags: ValidityFlags): string {
  // An empty box that must be filled
  if (flags.valueMissing) {
    return 'Enter your email address.'
  }
  // Anything else the browser accepts is no problem
  if (!flags.typeMismatch) {
    return ''
  }
  // No @ at all: say so, and say what the reader typed
  if (!value.includes('@')) {
    return `Include an @ in the address. "${value}" has none.`
  }
  // An @ with nothing after it
  if (value.endsWith('@')) {
    return 'Add the part after the @.'
  }
  // An @ with nothing before it
  if (value.startsWith('@')) {
    return 'Add the part before the @.'
  }
  return 'Enter an address like name@example.com.'
}

/**
 * What the line under the box says while nothing is wrong with the address: the hint whose place an error takes. It is
 * the longest sentence the line can say, so that the room the line keeps for every error is filled at rest and shows no
 * blank band (#689, `DESIGN.md`, "Room held for a press is a place the layout already has, never a blank band at rest").
 */
export const HINT_WORDS =
  'Use the address you sign in with, such as name@example.com.'

/**
 * Lists every sentence the page's own line can say about an address, for the room the line keeps. The longest of them
 * holds what the reader typed, so the list is read for the address the fill button types.
 *
 * {@link BrowserBubble} reserves the room of them, so that the press on Log in that brings the line moves nothing under it.
 *
 * @param typedExample - An address with no @, as the specimen's own fill button types it.
 * @returns Each sentence of {@link problemWords}, once.
 *
 * @example
 * ```ts
 * reservedProblemWords('alder.brindle')[0] // => 'Enter your email address.'
 * ```
 */
export function reservedProblemWords(typedExample: string): string[] {
  const missing = { valueMissing: true, typeMismatch: false }
  const mismatch = { valueMissing: false, typeMismatch: true }
  return [
    problemWords('', missing),
    problemWords(typedExample, mismatch),
    problemWords(`${typedExample}@`, mismatch),
    problemWords(`@${typedExample}`, mismatch),
    problemWords(`${typedExample}@@${typedExample}`, mismatch),
  ]
}

/**
 * Gives the state the specimen starts in.
 *
 * @returns An empty box, nothing asked and nothing said.
 *
 * @example
 * ```ts
 * initialBubbleState().phase // => 'fresh'
 * ```
 */
export function initialBubbleState(): BubbleState {
  return { value: '', phase: 'fresh', problem: '' }
}

/**
 * Moves the form on by one thing that happened. The browser's rejection starts the page's line; typing after it
 * rewrites the line for the new value until the value is valid, and a valid value after a rejection says it is fixed.
 *
 * The specimen's `useReducer` runs it.
 *
 * @param state - The state before.
 * @param event - A change of the value, the browser's rejection of a send, or a send it accepted.
 * @returns The state after.
 *
 * @example
 * ```ts
 * bubbleReducer(initialBubbleState(), { type: 'rejected', value: 'x', flags: { valueMissing: false, typeMismatch: true } }).phase // => 'rejected'
 * ```
 */
export function bubbleReducer(
  state: BubbleState,
  event: BubbleEvent,
): BubbleState {
  // A send the browser accepted ends the form
  if (event.type === 'sent') {
    return { ...state, phase: 'done', problem: '' }
  }
  // The browser refused the send: the page says what it found, in its own words
  if (event.type === 'rejected') {
    return {
      value: event.value,
      phase: 'rejected',
      problem: problemWords(event.value, event.flags),
    }
  }
  const problem = problemWords(event.value, event.flags)
  // After a refusal the page follows the typing: the line is rewritten for the new value, and goes once it is valid
  if (state.phase === 'rejected') {
    return problem === ''
      ? { value: event.value, phase: 'fixed', problem: '' }
      : { value: event.value, phase: 'rejected', problem }
  }
  // A new value after the form was sent or fixed starts over: nothing is said until the next send
  return { value: event.value, phase: 'fresh', problem: '' }
}

/**
 * Says what the polite status line says for a phase. The browser announces its own bubble, so a refusal needs no sentence
 * here; the line speaks where the form is fixed or sent.
 *
 * The specimen's status line reads it.
 *
 * @param phase - Where the form stands.
 * @returns The sentence, or an empty string where the browser or the page's own line already speaks.
 *
 * @example
 * ```ts
 * spokenWords('fixed') // => 'The address looks right.'
 * spokenWords('done') // => 'Signed in. Nothing leaves this page.'
 * spokenWords('rejected') // => ''
 * ```
 */
export function spokenWords(phase: BubblePhase): string {
  // A value that was fixed says so once
  if (phase === 'fixed') {
    return 'The address looks right.'
  }
  // A send the browser accepted says it was sent
  if (phase === 'done') {
    return 'Signed in. Nothing leaves this page.'
  }
  return ''
}
