/** The most characters a note may hold: short enough that a reader can reach it, so that the counter earns its place. */
export const NOTE_LIMIT = 120

/** The share of the limit at which the counter stops being quiet and says how many characters are left. */
const NEAR_SHARE = 0.85

/** Where a note stands against its limit. */
export type CounterStatus = 'empty' | 'under' | 'near' | 'at' | 'over'

/** A made-up note of a reader who writes to the crew, which the "Fill a note" button types. */
export const NEAR_SAMPLE =
  'The lamp is by the east door and the key is under the green pot. Please lock up at six and leave the radio on.'

/** A longer made-up text, which the "Paste a long text" button pastes after the note: it carries the note past the limit. */
export const LONG_SAMPLE =
  ' Also, the north gate sticks in wet weather, so lift it a little as you pull. The spare oars are in the blue shed.'

/** What the specimen remembers about the note. */
interface CounterState {
  /** What the textarea holds. */
  readonly text: string
  /** Where the note stands against {@link NOTE_LIMIT}. */
  readonly status: CounterStatus
  /** The sentence the polite status line says; it changes only when the note crosses a threshold, never on a key. */
  readonly announcement: string
  /** How many characters the last paste added, or `null` when the last change was typed. */
  readonly pastedCount: number | null
  /** Whether the note was sent, which closes the textarea. */
  readonly isSent: boolean
}

/** What a reader can do. */
type CounterEvent =
  | {
      readonly type: 'changed'
      readonly text: string
      readonly pastedCount: number | null
    }
  | { readonly type: 'send' }
  | { readonly type: 'write-another' }

/** Splits text into the characters a reader sees, so that an emoji or an accented letter counts once. */
const SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/**
 * Counts the characters of a text the way a reader counts them: a letter with its accent, or an emoji with its
 * skin tone, is one character, not two or four.
 *
 * {@link statusOf} and the counter's words call it on every change.
 *
 * @param text - The text to count.
 * @returns The number of characters a reader sees.
 *
 * @example
 * ```ts
 * countCharacters('abc') // => 3
 * countCharacters('é') // => 1
 * ```
 */
export function countCharacters(text: string): number {
  return Array.from(SEGMENTER.segment(text)).length
}

/**
 * Says where a note stands against its limit.
 *
 * @param count - How many characters the note holds.
 * @returns `empty` with none, `under` while it is far from the limit, `near` from {@link NEAR_SHARE} of the limit,
 * `at` exactly on it and `over` past it.
 *
 * @example
 * ```ts
 * statusOf(0) // => 'empty'
 * statusOf(102) // => 'near'
 * statusOf(120) // => 'at'
 * statusOf(121) // => 'over'
 * ```
 */
export function statusOf(count: number): CounterStatus {
  // A note past the limit is over, and one exactly on it is at it
  if (count > NOTE_LIMIT) {
    return 'over'
  }
  // A note exactly on the limit is at it
  if (count === NOTE_LIMIT) {
    return 'at'
  }
  // Nothing typed yet
  if (count === 0) {
    return 'empty'
  }
  return count >= Math.ceil(NOTE_LIMIT * NEAR_SHARE) ? 'near' : 'under'
}

/**
 * Writes the words beside the count, which add what the numbers alone leave to arithmetic.
 *
 * @param count - How many characters the note holds.
 * @returns `34 / 120`, with how many are left or over once the note is near the limit.
 *
 * @example
 * ```ts
 * counterWords(34) // => '34 / 120'
 * counterWords(110) // => '110 / 120 · 10 left'
 * counterWords(120) // => '120 / 120 · limit reached'
 * counterWords(132) // => '132 / 120 · 12 over'
 * ```
 */
export function counterWords(count: number): string {
  const status = statusOf(count)
  const base = `${String(count)} / ${String(NOTE_LIMIT)}`
  // Only the three statuses near the limit say more than the numbers
  if (status === 'near') {
    return `${base} · ${String(NOTE_LIMIT - count)} left`
  }
  // On the limit the words say so
  if (status === 'at') {
    return `${base} · limit reached`
  }
  // Past the limit the words say by how much
  if (status === 'over') {
    return `${base} · ${String(count - NOTE_LIMIT)} over`
  }
  return base
}

/**
 * Counts characters in words, in the singular for one.
 *
 * {@link announcementFor} calls it for each sentence that holds a count, and the specimen's error line and paste note
 * call it too, so that no sentence of the counter says "1 characters".
 *
 * @param count - How many characters.
 * @returns "1 character", "0 characters", "26 characters".
 *
 * @example
 * ```ts
 * charactersWords(1) // => '1 character'
 * charactersWords(26) // => '26 characters'
 * ```
 */
export function charactersWords(count: number): string {
  return count === 1 ? '1 character' : `${String(count)} characters`
}

/**
 * Writes what the polite status line says when a note moves from one status to another. A line that spoke on every key
 * would turn typing into a stream of numbers, so it speaks only where a threshold is crossed.
 *
 * {@link counterReducer} calls it when the status changes and leaves the line as it was when it does not.
 *
 * @param previous - The status before the change.
 * @param next - The status after it.
 * @param count - How many characters the note holds now.
 * @returns The sentence to say, or an empty string where nothing is worth saying.
 *
 * @example
 * ```ts
 * announcementFor('under', 'near', 102) // => '18 characters left.'
 * announcementFor('near', 'over', 125) // => '5 characters over the limit. Shorten the note to send it.'
 * announcementFor('at', 'over', 121) // => '1 character over the limit. Shorten the note to send it.'
 * announcementFor('over', 'near', 118) // => 'Back within the limit. 2 characters left.'
 * announcementFor('empty', 'under', 1) // => ''
 * ```
 */
export function announcementFor(
  previous: CounterStatus,
  next: CounterStatus,
  count: number,
): string {
  const left = NOTE_LIMIT - count
  // Crossing the limit is the one change that asks the reader to act
  if (next === 'over') {
    return `${charactersWords(count - NOTE_LIMIT)} over the limit. Shorten the note to send it.`
  }
  // On the limit the line says it is reached
  if (next === 'at') {
    return 'Limit reached. 0 characters left.'
  }
  // Coming back from over says so, once
  if (previous === 'over') {
    return `Back within the limit. ${charactersWords(left)} left.`
  }
  // Near the limit the line says how many are left
  if (next === 'near') {
    return `${charactersWords(left)} left.`
  }
  return ''
}

/**
 * Gives the state the specimen starts in.
 *
 * @returns An empty note that is not sent.
 *
 * @example
 * ```ts
 * initialCounterState().status // => 'empty'
 * ```
 */
export function initialCounterState(): CounterState {
  return {
    text: '',
    status: 'empty',
    announcement: '',
    pastedCount: null,
    isSent: false,
  }
}

/**
 * Moves the note on by one thing the reader did. A change in the text recounts it; the status line's sentence is
 * replaced only when the status changed, so a key that stays within a status says nothing.
 *
 * The specimen's `useReducer` runs it.
 *
 * @param state - The state before.
 * @param event - What the reader did: a change of the text (typed or pasted), a send or a new note.
 * @returns The state after.
 *
 * @example
 * ```ts
 * counterReducer(initialCounterState(), { type: 'changed', text: 'Hi', pastedCount: null }).status // => 'under'
 * ```
 */
export function counterReducer(
  state: CounterState,
  event: CounterEvent,
): CounterState {
  // A send closes the box
  if (event.type === 'send') {
    return { ...state, isSent: true, announcement: 'Note sent.' }
  }
  // Another note starts from nothing
  if (event.type === 'write-another') {
    return initialCounterState()
  }
  const count = countCharacters(event.text)
  const status = statusOf(count)
  return {
    ...state,
    text: event.text,
    status,
    // A key inside the same status leaves the line as it was
    announcement:
      status === state.status
        ? state.announcement
        : announcementFor(state.status, status, count),
    pastedCount: event.pastedCount,
  }
}
