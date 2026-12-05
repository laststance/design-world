import {
  formatMinutes,
  minutesOf,
  missingOf,
  phaseOf,
  rangeProblemOf,
} from './time-model.ts'
import type { SegmentName, TimeRange, TimeState } from './time-model.ts'

/** The words of each segment in a sentence. */
const SEGMENT_WORDS: Readonly<Record<SegmentName, string>> = {
  hour: 'the hour',
  minute: 'the minute',
  period: 'AM or PM',
}

/**
 * Joins words with commas and a last "and".
 *
 * {@link statusSentence} calls it for the parts that are missing.
 *
 * @param words - The words.
 * @returns The words as a list in a sentence.
 *
 * @example
 * ```ts
 * joinWords(['the minute', 'AM or PM']) // => 'the minute and AM or PM'
 * ```
 */
export function joinWords(words: readonly string[]): string {
  // One word, or none, stands alone
  if (words.length <= 1) {
    return words.join('')
  }
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1] ?? ''}`
}

/**
 * Writes the sentence that says where a field stands, for the live region: empty, not finished and what is missing, a
 * time, or a time outside the range with the range.
 *
 * The specimen's status panel says it whenever the field changes.
 *
 * @param label - The field's label.
 * @param state - The field.
 * @param range - The earliest and the latest time.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * statusSentence('Visit time', emptyTime(12), { min: 540, max: 1050 })
 * // => 'Visit time is empty. Type an hour and a minute.'
 * ```
 */
export function statusSentence(
  label: string,
  state: TimeState,
  range: TimeRange,
): string {
  const phase = phaseOf(state, range)
  // Nothing entered
  if (phase === 'Empty') {
    return `${label} is empty. Type an hour and a minute.`
  }
  // Some parts entered
  if (phase === 'Partly filled') {
    return `${label} is not finished: ${joinWords(missingOf(state).map((segment) => SEGMENT_WORDS[segment]))} still empty.`
  }
  const written = formatMinutes(minutesOf(state) ?? 0, state.cycle)
  // A time outside the range says the range
  if (phase === 'Invalid') {
    return `${label} is ${written}, which is not allowed. ${rangeProblemOf(state, range) ?? ''}`.trimEnd()
  }
  return `${label} is ${written}.`
}
