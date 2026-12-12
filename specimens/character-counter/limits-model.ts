import { charactersWords, countCharacters } from './counter-model.ts'
import type { CounterStatus } from './counter-model.ts'

/** The share of a box's own limit at which its counter stops being quiet and says how many characters are left. */
const NEAR_SHARE = 0.85

/** The four boxes of the name tag, by the id that the page and the tests name them with. */
type NameFieldId = 'family' | 'given' | 'family-said' | 'given-said'

/** One box of the name tag. */
interface NameField {
  /** The box's id. */
  readonly id: NameFieldId
  /** The label above the box. */
  readonly label: string
  /** The small example that stays inside the box, above the value, whether or not the box is filled. */
  readonly example: string
  /** The most characters this box holds: it differs from one box to the next. */
  readonly limit: number
  /**
   * What the line under the box says while the box holds no more than its limit: the hint whose place the error takes,
   * longer than the error, so that the room the line keeps for the error is filled at rest (#908).
   */
  readonly hint: string
}

/** The boxes, in the order the page shows them: the written pair first, then the pair as it is said, which may be longer. */
export const NAME_FIELDS: readonly NameField[] = [
  {
    id: 'family',
    label: 'Family name',
    example: 'e.g. Brindle',
    limit: 20,
    hint: 'Printed in large letters across the top of the tag.',
  },
  {
    id: 'given',
    label: 'Given name',
    example: 'e.g. Alder',
    limit: 20,
    hint: 'Printed under the family name, a little smaller.',
  },
  {
    id: 'family-said',
    label: 'Family name, as it is said',
    example: 'e.g. Brin-dul',
    limit: 40,
    hint: 'Read out when the tag is called at the front desk.',
  },
  {
    id: 'given-said',
    label: 'Given name, as it is said',
    example: 'e.g. Awl-der',
    limit: 40,
    hint: 'Read out after the family name, just as it is spelt.',
  },
]

/** What each box holds. */
type NameValues = Readonly<Record<NameFieldId, string>>

/** Made-up short values, which the "Fill the boxes" button types: each stays far from its box's limit. */
export const SHORT_VALUES: NameValues = {
  family: 'Brindle',
  given: 'Alder',
  'family-said': 'Brin-dul',
  'given-said': 'Awl-der',
}

/** Made-up long values, which the "Overfill the boxes" button types: each is past its own box's limit. */
export const LONG_VALUES: NameValues = {
  family: 'Brindle-Cinderwick-Alderman',
  given: 'Alder-Mirabelle-Thornfield',
  'family-said': 'Brin-dul sin-der-wik awl-der-man of the north hall',
  'given-said': 'Awl-der meer-uh-bel thorn-feeld of the east gate',
}

/**
 * Writes the error under a box that holds more than its limit.
 *
 * @param count - How many characters the box holds.
 * @param limit - The most characters this box holds.
 * @returns The sentence, which names how many characters are too many, in the singular for one.
 *
 * @example
 * ```ts
 * limitErrorWords(27, 20) // => 'Error: 7 characters too long.'
 * limitErrorWords(21, 20) // => 'Error: 1 character too long.'
 * ```
 */
export function limitErrorWords(count: number, limit: number): string {
  return `Error: ${charactersWords(count - limit)} too long.`
}

/** The words of a box's two lines that the room under it keeps from the start. */
interface HeldWords {
  /** The error that "Overfill the boxes" brings, whose room the hint fills at rest. */
  readonly error: string
  /** The counter as "Overfill the boxes" leaves it, the widest it says: the room of the counter's column. */
  readonly count: string
}

/**
 * Gives the words whose room the line under a box keeps from the start: the error and the counter as "Overfill the
 * boxes" leaves them. With that room kept, the press that brings the error moves nothing under it, above all not the
 * button that was pressed: in the stage's 342px window the error took a second line beside the counter, and the
 * buttons under the four boxes went 80px down (#908).
 *
 * {@link PerFieldLimits} reads it for each box.
 *
 * @param field - The box.
 * @returns The error and the counter of its overfilled value.
 *
 * @example
 * ```ts
 * heldWordsOf(NAME_FIELDS[0]) // => { error: 'Error: 7 characters too long.', count: '27 / 20 · 7 over' }
 * ```
 */
export function heldWordsOf(field: NameField): HeldWords {
  const count = countCharacters(LONG_VALUES[field.id])
  return {
    error: limitErrorWords(count, field.limit),
    count: limitWords(count, field.limit),
  }
}

/** What the specimen remembers about the name tag. */
interface LimitsState {
  /** What each box holds. */
  readonly values: NameValues
  /** The sentence the polite status line says; it changes only where a box crosses a threshold, never on a key. */
  readonly announcement: string
}

/** What a reader can do. */
type LimitsEvent =
  | {
      readonly type: 'changed'
      readonly id: NameFieldId
      readonly text: string
    }
  | { readonly type: 'set-all'; readonly values: NameValues }

/**
 * Says where a box stands against its own limit.
 *
 * @param count - How many characters the box holds.
 * @param limit - The most characters this box holds.
 * @returns `empty` with none, `under` while far from the limit, `near` from 85 percent of it, `at` exactly on it and
 * `over` past it.
 *
 * @example
 * ```ts
 * limitStatusOf(0, 20) // => 'empty'
 * limitStatusOf(17, 20) // => 'near'
 * limitStatusOf(20, 20) // => 'at'
 * limitStatusOf(21, 20) // => 'over'
 * limitStatusOf(21, 40) // => 'under'
 * ```
 */
export function limitStatusOf(count: number, limit: number): CounterStatus {
  // Past the limit is over
  if (count > limit) {
    return 'over'
  }
  // Exactly on the limit is at it
  if (count === limit) {
    return 'at'
  }
  // Nothing typed yet
  if (count === 0) {
    return 'empty'
  }
  return count >= Math.ceil(limit * NEAR_SHARE) ? 'near' : 'under'
}

/**
 * Writes the words of a box's counter: used over its own maximum, and near the limit how many are left.
 *
 * @param count - How many characters the box holds.
 * @param limit - The most characters this box holds.
 * @returns `4 / 20`, with how many are left, that the limit is reached, or how many are over once the box is near.
 *
 * @example
 * ```ts
 * limitWords(4, 20) // => '4 / 20'
 * limitWords(18, 20) // => '18 / 20 · 2 left'
 * limitWords(20, 20) // => '20 / 20 · limit reached'
 * limitWords(23, 20) // => '23 / 20 · 3 over'
 * ```
 */
export function limitWords(count: number, limit: number): string {
  const status = limitStatusOf(count, limit)
  const base = `${String(count)} / ${String(limit)}`
  // Only the three statuses near the limit say more than the numbers
  if (status === 'near') {
    return `${base} · ${String(limit - count)} left`
  }
  // On the limit the words say so
  if (status === 'at') {
    return `${base} · limit reached`
  }
  // Past the limit the words say by how much
  if (status === 'over') {
    return `${base} · ${String(count - limit)} over`
  }
  return base
}

/**
 * Writes what the polite status line says when a box moves from one status to another. A line that spoke on every key
 * would turn typing into a stream of numbers, so it speaks only where a threshold is crossed, and it names the box.
 *
 * {@link limitsReducer} calls it when a box's status changes.
 *
 * @param label - The box's label.
 * @param previous - The status before the change.
 * @param next - The status after it.
 * @param count - How many characters the box holds now.
 * @param limit - The most characters the box holds.
 * @returns The sentence to say, or an empty string where nothing is worth saying.
 *
 * @example
 * ```ts
 * limitAnnouncement('Given name', 'under', 'near', 17, 20) // => 'Given name: 3 characters left.'
 * limitAnnouncement('Given name', 'at', 'over', 23, 20) // => 'Given name: 3 characters over the limit of 20.'
 * limitAnnouncement('Given name', 'at', 'over', 21, 20) // => 'Given name: 1 character over the limit of 20.'
 * limitAnnouncement('Given name', 'over', 'near', 18, 20) // => 'Given name: back within the limit. 2 characters left.'
 * limitAnnouncement('Given name', 'empty', 'under', 1, 20) // => ''
 * ```
 */
export function limitAnnouncement(
  label: string,
  previous: CounterStatus,
  next: CounterStatus,
  count: number,
  limit: number,
): string {
  const left = limit - count
  // Crossing the limit is the one change that asks the reader to act
  if (next === 'over') {
    return `${label}: ${charactersWords(count - limit)} over the limit of ${String(limit)}.`
  }
  // On the limit the line says it is reached
  if (next === 'at') {
    return `${label}: limit reached. 0 characters left.`
  }
  // Coming back from over says so, once
  if (previous === 'over') {
    return `${label}: back within the limit. ${charactersWords(left)} left.`
  }
  // Near the limit the line says how many are left
  if (next === 'near') {
    return `${label}: ${charactersWords(left)} left.`
  }
  return ''
}

/**
 * Gives the state the specimen starts in.
 *
 * @returns Four empty boxes and nothing said.
 *
 * @example
 * ```ts
 * initialLimitsState().values.family // => ''
 * ```
 */
export function initialLimitsState(): LimitsState {
  return {
    values: { family: '', given: '', 'family-said': '', 'given-said': '' },
    announcement: '',
  }
}

/**
 * Finds a box's definition.
 *
 * @param id - The box's id.
 * @returns The box.
 * @throws When no box has the id, which a typed id never does.
 *
 * @example
 * ```ts
 * fieldOf('given-said').limit // => 40
 * ```
 */
export function fieldOf(id: NameFieldId): NameField {
  const found = NAME_FIELDS.find((field) => field.id === id)
  // An id outside the type is a mistake of the caller
  if (found === undefined) {
    throw new Error(`The name tag has no box ${id}.`)
  }
  return found
}

/**
 * Moves the name tag on by one thing the reader did. The status line's sentence is replaced only where the box that
 * changed crossed a threshold; a key that stays inside one band, or a fill of all four boxes, says nothing.
 *
 * The specimen's `useReducer` runs it.
 *
 * @param state - The state before.
 * @param event - What the reader did: a change of one box, or a fill of all of them.
 * @returns The state after.
 *
 * @example
 * ```ts
 * limitsReducer(initialLimitsState(), { type: 'changed', id: 'given', text: 'Alder' }).values.given // => 'Alder'
 * ```
 */
export function limitsReducer(
  state: LimitsState,
  event: LimitsEvent,
): LimitsState {
  // A fill of all four boxes is one act of the reader's, said nowhere by the line
  if (event.type === 'set-all') {
    return { values: event.values, announcement: '' }
  }
  const field = fieldOf(event.id)
  const count = countCharacters(event.text)
  const before = limitStatusOf(
    countCharacters(state.values[event.id]),
    field.limit,
  )
  const after = limitStatusOf(count, field.limit)
  return {
    values: { ...state.values, [event.id]: event.text },
    // A key inside the same status leaves the line as it was
    announcement:
      after === before
        ? state.announcement
        : limitAnnouncement(field.label, before, after, count, field.limit),
  }
}
