/**
 * The made-up word list of the specimen, ranked by a made-up frequency: the word a reader most likely means comes
 * first. Only a word that begins with what is typed is a candidate, and the list keeps this order.
 */
const VOCABULARY: readonly string[] = [
  'a',
  'and',
  'are',
  'also',
  'after',
  'again',
  'always',
  'about',
  'around',
  'away',
  'almost',
  'along',
  'already',
  'another',
  'answer',
  'arrive',
  'be',
  'but',
  'by',
  'because',
  'before',
  'back',
  'between',
  'both',
  'better',
  'bring',
  'can',
  'could',
  'come',
  'change',
  'check',
  'close',
  'carry',
  'do',
  'did',
  'down',
  'during',
  'draft',
  'done',
  'for',
  'from',
  'first',
  'find',
  'follow',
  'get',
  'give',
  'good',
  'go',
  'have',
  'here',
  'help',
  'hold',
  'in',
  'into',
  'it',
  'keep',
  'know',
  'let',
  'later',
  'list',
  'look',
  'make',
  'more',
  'must',
  'meet',
  'not',
  'now',
  'note',
  'of',
  'on',
  'or',
  'open',
  'plan',
  'pick',
  'please',
  'send',
  'share',
  'soon',
  'still',
  'the',
  'then',
  'there',
  'to',
  'today',
  'tomorrow',
  'we',
  'with',
  'when',
  'will',
  'write',
]

/** The most rows of the list that show at once; a longer list moves its window with the guess. */
export const VISIBLE_ROWS = 8

/**
 * The most characters the note line holds, typed text and inline guess together: 30 characters of Geist Mono at 15 px
 * take 270 px, so the whole line stays inside the field even in the narrowest 342 px stage window without scrolling
 * out of step with the painted selection behind it.
 */
export const MAX_LINE_LENGTH = 30

/**
 * What the reader's keystrokes have made so far. The guess is not stored: it is worked out from the text typed and the
 * place of the highlight, so the two can never disagree.
 */
interface CompletionState {
  /** What the reader has typed, never including the guess. */
  readonly typed: string
  /** The row that is highlighted, which is also the guess in the text; `null` when no row is chosen. */
  readonly choice: number | null
  /** Whether the list is shut: after Escape, after an accepted word, and after an edit away from the end of the text. */
  readonly isShut: boolean
  /** The longest total text (typed plus inline guess) the field allows; `Infinity` when unlimited. */
  readonly maxLength: number
}

/** What can happen to the field, as the reducer {@link completionReducer} takes it. */
type CompletionEvent =
  | { readonly type: 'insert'; readonly text: string }
  | { readonly type: 'erase'; readonly text: string }
  | { readonly type: 'edit-inside'; readonly text: string }
  | { readonly type: 'move'; readonly step: 1 | -1 }
  | { readonly type: 'pick'; readonly index: number }
  | { readonly type: 'accept' }
  | { readonly type: 'drop' }

/** What the field and its list show for a state: the text with the guess in it, the selection, and the rows. */
export interface CompletionView {
  /** The field's text: what is typed, then the guess's remainder. */
  readonly value: string
  /** Where the selection starts: the end of what is typed. */
  readonly selectionStart: number
  /** Where the selection ends: the end of the text, so that the remainder is the selected range. */
  readonly selectionEnd: number
  /** The word being typed: the text after the last space. */
  readonly word: string
  /** The words that begin with the word being typed, in the list's order; none while the list is shut. */
  readonly candidates: readonly string[]
  /** Which row is highlighted, or `null` for none. */
  readonly choice: number | null
  /** Whether the typed text has reached the field's character limit, so no further letters can be added. */
  readonly isAtLimit: boolean
}

/**
 * Cuts the word being typed off the end of a text: everything after the last space.
 *
 * The reducer and the view both call it, since a completion only ever finishes the word at the caret's end.
 *
 * @param text - What the reader has typed.
 * @returns The last word, empty when the text is empty or ends in a space.
 *
 * @example
 * ```ts
 * wordAtEnd('Bring the pa') // => 'pa'
 * wordAtEnd('Bring the ') // => ''
 * ```
 */
export function wordAtEnd(text: string): string {
  return text.slice(text.lastIndexOf(' ') + 1)
}

/**
 * Finds the words of the list that begin with what is typed, whatever its case, in the list's order, leaving out any
 * candidate that would run past the remaining character budget. A word that is already complete and has no longer word
 * after it is no candidate: a list of one row that repeats the text says nothing.
 *
 * @param word - The word being typed.
 * @param maxWordLength - The longest word that fits before the field's character limit; unlimited when omitted.
 * @returns The candidates, none for an empty word or when no longer candidate fits.
 *
 * @example
 * ```ts
 * candidatesOf('alm') // => ['almost']
 * candidatesOf('almost') // => []
 * candidatesOf('w', 3) // => ['we']
 * ```
 */
export function candidatesOf(
  word: string,
  maxWordLength = Infinity,
): readonly string[] {
  // Nothing typed yet, or no room left for any candidate longer than what is already typed
  if (word === '' || maxWordLength <= word.length) {
    return []
  }
  const lowered = word.toLowerCase()
  const matches = VOCABULARY.filter(
    (candidate) =>
      candidate.length <= maxWordLength && candidate.startsWith(lowered),
  )
  // A single row that is exactly the word has nothing left to offer
  return matches.length === 1 && matches[0] === lowered ? [] : matches
}

/**
 * Finds the candidates for the word at the end of `typed` that fit within `maxLength`.
 *
 * @param typed - What the reader has typed so far.
 * @param maxLength - The longest total text (typed plus inline guess) the field allows.
 * @returns The candidates that fit within the limit.
 */
function candidatesFor(typed: string, maxLength: number): readonly string[] {
  const word = wordAtEnd(typed)
  const headLength = typed.length - word.length
  return candidatesOf(word, maxLength - headLength)
}

/**
 * Chooses the row that becomes the first guess when a letter is typed: the best-ranked word that is longer than what is
 * typed, so that there is a remainder to select; failing that, the first row.
 *
 * @param word - The word being typed.
 * @param candidates - Its candidates.
 * @returns The row's place, or `null` when there is no candidate.
 *
 * @example
 * ```ts
 * firstGuess('a', ['a', 'and', 'are']) // => 1
 * ```
 */
function firstGuess(
  word: string,
  candidates: readonly string[],
): number | null {
  const longer = candidates.findIndex(
    (candidate) => candidate.length > word.length,
  )
  // A list whose words are all as long as the text still highlights its first row
  if (longer < 0) {
    return candidates.length > 0 ? 0 : null
  }
  return longer
}

/**
 * Gives the state a field starts in.
 *
 * @param typed - The text the field holds at the start.
 * @param maxLength - The longest total text (typed plus inline guess) the field allows; unlimited when omitted.
 * @returns The state, with the guess for the word at its end.
 *
 * @example
 * ```ts
 * initialCompletion('Bring the pl') // => { typed: 'Bring the pl', choice: 0, isShut: false, maxLength: Infinity }
 * ```
 */
export function initialCompletion(
  typed: string,
  maxLength = Infinity,
): CompletionState {
  return completionReducer(
    { typed: '', choice: null, isShut: false, maxLength },
    { type: 'insert', text: typed },
  )
}

/**
 * Moves the highlight one row, wrapping at both ends. From no row, Down goes to the first and Up to the last.
 *
 * @param choice - The row highlighted now, or `null`.
 * @param step - 1 for Down, -1 for Up.
 * @param total - How many rows the list has.
 * @returns The row highlighted after the move.
 *
 * @example
 * ```ts
 * movedChoice(null, -1, 5) // => 4
 * ```
 */
function movedChoice(
  choice: number | null,
  step: 1 | -1,
  total: number,
): number {
  // From no row the first press lands on an end of the list
  if (choice === null) {
    return step === 1 ? 0 : total - 1
  }
  return (choice + step + total) % total
}

/**
 * Makes the text of a state after a candidate is taken: the typed text with its last word replaced by the candidate.
 *
 * @param state - The state before.
 * @param candidate - The word taken.
 * @returns The state after: the word is whole, no row is chosen and the list is shut.
 */
function accepted(state: CompletionState, candidate: string): CompletionState {
  const head = state.typed.slice(
    0,
    state.typed.length - wordAtEnd(state.typed).length,
  )
  return {
    typed: `${head}${candidate}`.slice(0, state.maxLength),
    choice: null,
    isShut: true,
    maxLength: state.maxLength,
  }
}

/**
 * Works out the state after something happens to the field. Typing a letter makes a new guess; erasing keeps the list
 * but chooses no row, so that Backspace deletes what the reader sees and never brings the guess back; Up and Down move
 * the highlight, and the guess in the text follows it; Enter, Right or a press on a row takes the guess; Escape drops
 * the list and the guess.
 *
 * The field calls it for every change and key, and the key of states pins its samples with it.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * completionReducer(initialCompletion(''), { type: 'insert', text: 'al' }).choice // => 0
 * ```
 */
export function completionReducer(
  state: CompletionState,
  event: CompletionEvent,
): CompletionState {
  const candidates = candidatesFor(state.typed, state.maxLength)
  // Each kind of event has its own rule
  switch (event.type) {
    case 'insert': {
      const typed = event.text.slice(0, state.maxLength)
      const word = wordAtEnd(typed)
      return {
        typed,
        choice: firstGuess(word, candidatesFor(typed, state.maxLength)),
        isShut: false,
        maxLength: state.maxLength,
      }
    }
    case 'erase':
      return {
        typed: event.text.slice(0, state.maxLength),
        choice: null,
        isShut: false,
        maxLength: state.maxLength,
      }
    case 'edit-inside':
      return {
        typed: event.text.slice(0, state.maxLength),
        choice: null,
        isShut: true,
        maxLength: state.maxLength,
      }
    case 'move': {
      // A word with no candidates has no list to move in
      if (candidates.length === 0) {
        return state
      }
      // A shut list opens again on the first press, at the end the arrow points to
      const from = state.isShut ? null : state.choice
      return {
        ...state,
        choice: movedChoice(from, event.step, candidates.length),
        isShut: false,
      }
    }
    case 'pick': {
      const picked = candidates[event.index]
      return picked === undefined ? state : accepted(state, picked)
    }
    case 'accept': {
      const guess = state.choice === null ? undefined : candidates[state.choice]
      return guess === undefined ? state : accepted(state, guess)
    }
    case 'drop':
      return { ...state, choice: null, isShut: true }
  }
}

/**
 * Works out what the field and its list show for a state: the text with the guess's remainder after what is typed, the
 * selection over exactly that remainder, and the rows.
 *
 * The field calls it on every render and sets the selection from it; the remainder is a real selected range, so the
 * next keystroke replaces it.
 *
 * @param state - The state.
 * @returns The view.
 *
 * @example
 * ```ts
 * viewOf(initialCompletion('Bring the pl')).value // => 'Bring the plan'
 * ```
 */
export function viewOf(state: CompletionState): CompletionView {
  const word = wordAtEnd(state.typed)
  const candidates = state.isShut
    ? []
    : candidatesFor(state.typed, state.maxLength)
  const guess = state.choice === null ? undefined : candidates[state.choice]
  const remainder = guess === undefined ? '' : guess.slice(word.length)
  return {
    value: `${state.typed}${remainder}`,
    selectionStart: state.typed.length,
    selectionEnd: state.typed.length + remainder.length,
    word,
    candidates,
    choice: guess === undefined ? null : state.choice,
    isAtLimit: state.typed.length >= state.maxLength,
  }
}

/**
 * Gives the first row of the window that shows when a list is longer than {@link VISIBLE_ROWS}: the highlighted row sits
 * the fourth from the top where the list is long enough, and the window never runs past either end.
 *
 * @param total - How many rows the list has.
 * @param choice - The row highlighted, or `null`.
 * @returns The place of the first row shown.
 *
 * @example
 * ```ts
 * windowStart(16, 10) // => 7
 * windowStart(16, null) // => 0
 * ```
 */
export function windowStart(total: number, choice: number | null): number {
  // With no highlight, or a list that fits, the window starts at the top
  if (choice === null || total <= VISIBLE_ROWS) {
    return 0
  }
  return Math.max(0, Math.min(choice - 3, total - VISIBLE_ROWS))
}

/** The width of one letter of the field's face (Geist Mono at 15 px), which the caret's place is counted in. */
const GLYPH_ADVANCE_PX = 9

/** The distance from the field's left edge to its first letter: 1 px of border and 12 px of padding. */
const FIELD_INSET_PX = 13

/**
 * Works out how far from the field's left edge the word being typed starts, so that the list hangs under the word and
 * not under the whole line. The field's face has one advance for every letter, so the place is a count, never a
 * measurement of the page.
 *
 * @param typedLength - How many characters are typed.
 * @param wordLength - How many of them are the word being typed.
 * @returns The distance in pixels.
 *
 * @example
 * ```ts
 * wordStartOffset(18, 1) // => 166
 * ```
 */
export function wordStartOffset(
  typedLength: number,
  wordLength: number,
): number {
  return FIELD_INSET_PX + (typedLength - wordLength) * GLYPH_ADVANCE_PX
}

/**
 * Tells what a change of the field's text means: a letter typed at the end makes a guess, an erase keeps the list but
 * guesses nothing, and a change anywhere but the end shuts the list.
 *
 * The field calls it from its change handler, with what the browser says it did.
 *
 * @param inputType - The browser's name for the edit (`insertText`, `deleteContentBackward`).
 * @param text - The field's text after the edit.
 * @param isAtEnd - Whether the caret is at the end of the text after the edit.
 * @returns The event for the reducer.
 *
 * @example
 * ```ts
 * changeEvent('insertText', 'al', true) // => { type: 'insert', text: 'al' }
 * ```
 */
export function changeEvent(
  inputType: string,
  text: string,
  isAtEnd: boolean,
): CompletionEvent {
  // An edit in the middle of the line has no remainder to select
  if (!isAtEnd) {
    return { type: 'edit-inside', text }
  }
  return inputType.startsWith('delete')
    ? { type: 'erase', text }
    : { type: 'insert', text }
}

/**
 * Tells what a key does in the field, when it does something here: Down and Up move the highlight, Enter, Right and End
 * take the guess, Escape drops the list. Any other key, and an Escape with nothing to drop, is the page's.
 *
 * The field calls it on every key down.
 *
 * @param key - The key's name, as the browser gives it.
 * @param view - What the field shows now.
 * @returns The event for the reducer, or `null` when the key is not the field's.
 *
 * @example
 * ```ts
 * keyEvent('ArrowDown', viewOf(initialCompletion('al'))) // => { type: 'move', step: 1 }
 * ```
 */
export function keyEvent(
  key: string,
  view: CompletionView,
): CompletionEvent | null {
  const hasGuess = view.choice !== null
  // Each key the field answers
  switch (key) {
    case 'ArrowDown':
      return view.word === '' ? null : { type: 'move', step: 1 }
    case 'ArrowUp':
      return view.word === '' ? null : { type: 'move', step: -1 }
    case 'Enter':
    case 'ArrowRight':
    case 'End':
      return hasGuess ? { type: 'accept' } : null
    case 'Escape':
      return view.candidates.length > 0 ? { type: 'drop' } : null
    default:
      return null
  }
}
