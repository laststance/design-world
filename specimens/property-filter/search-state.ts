import { EMPTY_FORM, sectionOf } from './filter-fields.ts'
import type { FieldName, FormValues, SectionId } from './filter-fields.ts'
import { chipsOf, isEmptyQuery, readForm, removeChip } from './filter-form.ts'
import type { Chip, Problem, Query } from './filter-form.ts'
import { searchPosts } from './match-posts.ts'
import { POSTS } from './posts.ts'
import type { Post } from './posts.ts'
import { buildQueryLine, parseQueryLine, parseTypedLine } from './query-line.ts'

/** How long the form must stay still before the search runs, in milliseconds: the debounce, and the fake wait. */
export const SEARCH_DELAY_MS = 400

/** The query line the specimen starts with, which "Try an example" writes again. */
const EXAMPLE_LINE =
  'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01'

/**
 * Reads the example line into the form's values, once, when the module loads.
 *
 * @returns The form the example stands for.
 * @throws When the example cannot be read, which is a mistake in this file.
 */
function readExample(): FormValues {
  const parsed = parseQueryLine(EXAMPLE_LINE)
  // The example is written to be read, so a failure here is a mistake in this file
  if (!parsed.ok) {
    throw new Error(`The example line cannot be read: ${parsed.message}`)
  }
  return parsed.form
}

/** The form the example line stands for, which the specimen starts with and "Try an example" fills in again. */
const EXAMPLE_FORM = readExample()

/** The groups that start open on a phone. The others wait behind their buttons. */
const GROUPS_OPEN_AT_START: readonly SectionId[] = ['words']

/** The four states of the results area. */
export type SearchPhase = 'rest' | 'loading' | 'results' | 'none'

/** The name of each phase, which the status panel shows. */
export const PHASE_NAMES: Readonly<Record<SearchPhase, string>> = {
  rest: 'Rest',
  loading: 'Loading',
  results: 'Results',
  none: 'No results',
}

/** Everything the specimen remembers. What the person sees besides is worked out from it ({@link viewOf}). */
export interface SearchState {
  /** What the form's inputs hold. */
  readonly form: FormValues
  /** What the query line shows: the person's own text while they edit it, the canonical line otherwise. */
  readonly line: string
  /** Why the query line cannot be read; `null` while it can. */
  readonly lineError: string | null
  /**
   * The sentence the line's hint says, a polite live region: {@link SearchState.lineError} once the line has held still
   * for {@link SEARCH_DELAY_MS} or has been left, and `null` while a bracket or a quote may still be being typed, so that
   * a screen reader does not say "A bracket is never closed" as the reader types the bracket's first word (#543).
   */
  readonly lineErrorSaid: string | null
  /** The groups of the form that are open, which only a phone's disclosure buttons use. */
  readonly open: readonly SectionId[]
  /** The key of the search whose results the page shows, once it has settled. */
  readonly settled: string
  /** What the search that settled found, in a sentence for the live region. */
  readonly settledMessage: string
}

/** What a person or a timer can do to the specimen. */
export type SearchAction =
  | { readonly type: 'field'; readonly name: FieldName; readonly value: string }
  | {
      readonly type: 'line'
      readonly text: string
      /** Where the caret stands once the change is made, as the field's `selectionStart` gives it. */
      readonly caret: number
    }
  | { readonly type: 'caret'; readonly caret: number }
  | { readonly type: 'line-left' }
  | { readonly type: 'line-still' }
  | { readonly type: 'chip-removed'; readonly chip: Chip }
  | { readonly type: 'cleared' }
  | { readonly type: 'example' }
  | { readonly type: 'sections'; readonly open: readonly SectionId[] }
  | { readonly type: 'settled'; readonly key: string }

/** What the page draws from the state. */
interface SearchView {
  /** The query that can be applied. */
  readonly query: Query
  /** The fields that were left out, each with its sentence. */
  readonly problems: readonly Problem[]
  /** The applied filters. */
  readonly chips: readonly Chip[]
  /** The results area's state. */
  readonly phase: SearchPhase
  /** The posts to list: those of a settled search, none in any other phase. */
  readonly posts: readonly Post[]
  /** The sentence the live region says: what the settled search found. Empty while a search is on its way. */
  readonly message: string
}

/**
 * Names a search: its query line, and the fields that were left out. Two forms with the same key ask the same thing, so
 * a change that leaves the key as it was needs no new search.
 *
 * @param form - What the form holds.
 * @returns The key.
 *
 * @example
 * ```ts
 * keyOf({ ...EMPTY_FORM, all: 'design', minLikes: '-1' }) // => 'design!minLikes'
 * ```
 */
export function keyOf(form: FormValues): string {
  const { query, problems } = readForm(form)
  return `${buildQueryLine(query)}${problems.map(({ field }) => `!${field}`).join('')}`
}

/**
 * Writes the sentence the live region says once a search has settled: how many posts matched, and whether a field was
 * left out.
 *
 * @param query - The query that was applied.
 * @param problems - The fields that were left out.
 * @param count - How many posts matched.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * announcementOf(EMPTY_QUERY, [], 0) // => 'No filters are applied. Fill a field to search 40 posts.'
 * ```
 */
export function announcementOf(
  query: Query,
  problems: readonly Problem[],
  count: number,
): string {
  const found = isEmptyQuery(query)
    ? `No filters are applied. Fill a field to search ${String(POSTS.length)} posts.`
    : resultsSentence(count)
  // A field that was left out is named by its count, so that a long list of them stays short
  const left =
    problems.length === 0
      ? ''
      : ` ${String(problems.length)} ${problems.length === 1 ? 'field was' : 'fields were'} not applied because of a problem.`
  return `${found}${left}`
}

/**
 * Says how many results there are.
 *
 * @param count - How many posts matched.
 * @returns The sentence.
 */
function resultsSentence(count: number): string {
  // Nothing matched: say what to do
  if (count === 0) {
    return 'No results. Remove a filter to widen the search.'
  }
  return `${String(count)} ${count === 1 ? 'result' : 'results'}.`
}

/**
 * Works out the sentence of a settled search.
 *
 * @param form - What the form holds.
 * @returns The sentence for the live region.
 */
function sentenceOf(form: FormValues): string {
  const { query, problems } = readForm(form)
  return announcementOf(query, problems, searchPosts(POSTS, query).length)
}

/**
 * Opens the groups of the form that hold a problem, so that a phone shows the sentence next to the field.
 *
 * @param open - The groups open now.
 * @param problems - The fields with a problem.
 * @returns The groups open after: those open now and those with a problem.
 */
function openWithProblems(
  open: readonly SectionId[],
  problems: readonly Problem[],
): readonly SectionId[] {
  const needed = problems
    .map(({ field }) => sectionOf(field))
    .filter((section) => !open.includes(section))
  return [...open, ...new Set(needed)]
}

/**
 * Starts the specimen with the example in the form and its search settled, so that the first screen shows a search at
 * work.
 *
 * `useReducer` calls it once.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialSearchState().line // => 'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01'
 * ```
 */
export function initialSearchState(): SearchState {
  return {
    form: EXAMPLE_FORM,
    line: canonicalLine(EXAMPLE_FORM),
    lineError: null,
    lineErrorSaid: null,
    open: GROUPS_OPEN_AT_START,
    settled: keyOf(EXAMPLE_FORM),
    settledMessage: sentenceOf(EXAMPLE_FORM),
  }
}

/**
 * Tells whether Clear all has anything to clear: a field with text in it, or a line that is not empty.
 *
 * The specimen asks it on every render, to enable or disable the button.
 *
 * @param state - The state.
 * @returns Whether the form or the line holds text.
 *
 * @example
 * ```ts
 * canClear(searchReducer(initialSearchState(), { type: 'cleared' })) // => false
 * ```
 */
export function canClear(state: SearchState): boolean {
  return (
    state.line !== '' || Object.values(state.form).some((text) => text !== '')
  )
}

/**
 * Gives the state a new form, and opens the groups that hold a problem.
 *
 * @param state - The state before.
 * @param form - The new form.
 * @param line - What the query line shows.
 * @param lineError - Why the line cannot be read, or `null`.
 * @returns The state after.
 */
function withForm(
  state: SearchState,
  form: FormValues,
  line: string,
  lineError: string | null,
): SearchState {
  return {
    ...state,
    form,
    line,
    lineError,
    lineErrorSaid: lineError === null ? null : state.lineErrorSaid,
    open: openWithProblems(state.open, readForm(form).problems),
  }
}

/**
 * Writes the form's canonical query line.
 *
 * @param form - What the form holds.
 * @returns The line.
 */
function canonicalLine(form: FormValues): string {
  return buildQueryLine(readForm(form).query)
}

/**
 * Keeps a line that cannot be read as it was typed, with the reason why, and waits to say the reason until the line has
 * held still ({@link SearchState.lineErrorSaid}): the sentence the hint already says stays only while it is still the
 * reason.
 *
 * @param state - The state before.
 * @param line - The line as it stands now.
 * @param message - Why it cannot be read.
 * @returns The state after.
 */
function unreadLine(
  state: SearchState,
  line: string,
  message: string,
): SearchState {
  return {
    ...state,
    line,
    lineError: message,
    lineErrorSaid: state.lineErrorSaid === message ? message : null,
  }
}

/**
 * Reads the person's own line again once the caret has moved: an OR that waited for the caret at the end of the line
 * is read once the caret stands elsewhere, so that the form never holds less than the line says for longer than the
 * caret stays there.
 *
 * @param state - The state before.
 * @param caret - Where the caret stands now.
 * @returns The state after.
 */
function movedCaret(state: SearchState, caret: number): SearchState {
  // A line the form wrote holds nothing that waits, and a field it leaves out stays as it was typed
  if (state.line === canonicalLine(state.form)) {
    return state
  }
  const parsed = parseTypedLine(state.line, caret)
  // A line that cannot be read keeps the form, and a sentence already said is not said again
  if (!parsed.ok) {
    return parsed.message === state.lineError
      ? state
      : unreadLine(state, state.line, parsed.message)
  }
  return withForm(state, parsed.form, state.line, null)
}

/**
 * Reads the line once the person has left it or pressed Enter in it, as a whole: nothing waits for a next key any
 * more, so an OR at its end is read too. A line that can be read fills the form and is written in its canonical form;
 * one that cannot keeps the person's text and says why.
 *
 * @param state - The state before.
 * @returns The state after.
 */
function leftLine(state: SearchState): SearchState {
  // A line the form wrote holds nothing that the form has not read, and a field it leaves out stays as it was typed
  if (state.line === canonicalLine(state.form)) {
    return state
  }
  const parsed = parseQueryLine(state.line)
  // A line that cannot be read keeps the form and says why at once, since nothing is being typed into it any more
  if (!parsed.ok) {
    return parsed.message === state.lineErrorSaid
      ? state
      : { ...state, lineError: parsed.message, lineErrorSaid: parsed.message }
  }
  return withForm(state, parsed.form, canonicalLine(parsed.form), null)
}

/**
 * The reducer of the specimen: every edit of the form, the line, the chips and the groups, and the end of a search.
 *
 * `useReducer` calls it for each action. A field or a chip rewrites the query line; a line that can be read rewrites
 * the form but is left as typed, so that the caret stays where it is, and an OR still being typed at its end waits for
 * the next key; a line that cannot be read leaves the form as it was and says why.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * searchReducer(initialSearchState(), { type: 'cleared' }).line // => ''
 * ```
 */
export function searchReducer(
  state: SearchState,
  action: SearchAction,
): SearchState {
  // One case for each thing that can happen
  switch (action.type) {
    case 'field': {
      const form = { ...state.form, [action.name]: action.value }
      return withForm(state, form, canonicalLine(form), null)
    }
    case 'line': {
      const parsed = parseTypedLine(action.text, action.caret)
      // A line that cannot be read changes nothing but its own text and its message
      if (!parsed.ok) {
        return unreadLine(state, action.text, parsed.message)
      }
      return withForm(state, parsed.form, action.text, null)
    }
    case 'caret':
      return movedCaret(state, action.caret)
    case 'line-left':
      return leftLine(state)
    case 'line-still':
      // The line held still: its hint says why it cannot be read
      return state.lineErrorSaid === state.lineError
        ? state
        : { ...state, lineErrorSaid: state.lineError }
    case 'chip-removed': {
      const form = removeChip(state.form, action.chip)
      return withForm(state, form, canonicalLine(form), null)
    }
    case 'cleared':
      return withForm(state, EMPTY_FORM, '', null)
    case 'example':
      return withForm(state, EXAMPLE_FORM, canonicalLine(EXAMPLE_FORM), null)
    case 'sections':
      return { ...state, open: action.open }
    case 'settled':
      // A timer that was set for an older form finds the key changed and does nothing
      return action.key === keyOf(state.form)
        ? {
            ...state,
            settled: action.key,
            settledMessage: sentenceOf(state.form),
          }
        : state
  }
}

/**
 * Works out what the page draws from the state: the applied query, the problems, the chips, the results area's phase
 * and the posts to list.
 *
 * The specimen calls it on every render.
 *
 * @param state - The state.
 * @returns The view.
 *
 * @example
 * ```ts
 * viewOf(initialSearchState()).phase // => 'results'
 * ```
 */
export function viewOf(state: SearchState): SearchView {
  const { query, problems } = readForm(state.form)
  const chips = chipsOf(query)
  const isSettled = keyOf(state.form) === state.settled
  // The live region is quiet while a search is on its way, and says the settled search's sentence once it is there
  const message = isSettled ? state.settledMessage : ''
  // Nothing asked for: the area rests, whether or not the sentence has come
  if (isEmptyQuery(query)) {
    return { query, problems, chips, phase: 'rest', posts: [], message }
  }
  // A search that has not settled shows the wait, not the old results
  if (!isSettled) {
    return { query, problems, chips, phase: 'loading', posts: [], message }
  }
  const posts = searchPosts(POSTS, query)
  return {
    query,
    problems,
    chips,
    phase: posts.length === 0 ? 'none' : 'results',
    posts,
    message,
  }
}
