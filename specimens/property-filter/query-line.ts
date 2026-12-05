import { LANGUAGES } from './filter-fields.ts'
import type { FieldName, FormValues } from './filter-fields.ts'
import { cleanName, cleanWord, isRealDay } from './filter-form.ts'
import type { Query } from './filter-form.ts'

/**
 * The query line: the search written as one string, in a syntax made for this site.
 *
 * ```text
 * design system "focus ring" (button OR link) -modal #a11y from:@ana to:@bo @cy
 *   lang:en min-replies:5 min-likes:20 min-shares:3 since:2026-01-01 until:2026-06-30
 * ```
 *
 * Bare words must all be in the post, a quoted phrase is one exact phrase, one bracket holds the words of which any
 * will do, a minus puts a word out, `#` names a tag and `@` an account named in the post. Each `key:value` filter
 * stands once.
 */

/** A bare word as the query line writes it: letters, digits and `_ ' . -`, never starting with a mark. */
const WORD = /^[\p{L}\p{N}_][\p{L}\p{N}_'.-]*$/u

/** An account's name, with or without its `@`. */
const ACCOUNT = /^@?[\p{L}\p{N}_]+$/u

/** A count as the query line may write it: digits, with a minus that the form's own check will refuse. */
const COUNT = /^-?\d+$/u

/** One piece of the line: a quoted phrase, a bracket, a bare piece, or a stray mark that belongs to none of them. */
const PIECE = /"([^"]*)"|\(([^()]*)\)|([^\s"()]+)|(\S)/gu

/** What a piece of the line reads as: a value for the form, or the sentence that says why it cannot be read. */
type Reading = { readonly value: string } | { readonly problem: string }

/** What the parse gathers while it goes through the line's pieces. */
interface Draft {
  readonly all: string[]
  readonly phrases: string[]
  readonly groups: string[][]
  readonly none: string[]
  readonly tags: string[]
  readonly mentions: string[]
  /** The fields written as `key:value`, by the form's field name. */
  readonly keyed: Map<FieldName, string>
}

/** What parsing the line gives: the form's values it stands for, or the sentence that says what is wrong with it. */
type ParseResult =
  | { readonly ok: true; readonly form: FormValues }
  | { readonly ok: false; readonly message: string }

/**
 * Writes a query as its query line, in the order of the form's fields. An empty query is an empty line.
 *
 * Every change of the form calls it, and the results and the chips are keyed by what it writes.
 *
 * @param query - A query.
 * @returns The line, pieces apart by one space.
 *
 * @example
 * ```ts
 * buildQueryLine({ ...EMPTY_QUERY, all: ['design'], any: ['button', 'link'], none: ['modal'] })
 * // => 'design (button OR link) -modal'
 * ```
 */
export function buildQueryLine(query: Query): string {
  const keyed = (key: string, value: string): string[] =>
    value === '' ? [] : [`${key}:${value}`]
  const count = (key: string, value: number | null): string[] =>
    value === null ? [] : [`${key}:${String(value)}`]
  return [
    ...query.all,
    ...(query.phrase === '' ? [] : [`"${query.phrase}"`]),
    ...(query.any.length === 0 ? [] : [`(${query.any.join(' OR ')})`]),
    ...query.none.map((word) => `-${word}`),
    ...query.tags.map((tag) => `#${tag}`),
    ...keyed('lang', query.language),
    ...keyed('from', query.from === '' ? '' : `@${query.from}`),
    ...keyed('to', query.to === '' ? '' : `@${query.to}`),
    ...(query.mentioning === '' ? [] : [`@${query.mentioning}`]),
    ...count('min-replies', query.minReplies),
    ...count('min-likes', query.minLikes),
    ...count('min-shares', query.minShares),
    ...keyed('since', query.since),
    ...keyed('until', query.until),
  ].join(' ')
}

/**
 * Reads the value of an account filter.
 *
 * @param value - The text after `from:` or `to:`.
 * @returns The account with its `@`, or the problem.
 */
function readAccount(value: string): Reading {
  return ACCOUNT.test(value)
    ? { value: `@${cleanName(value, '@')}` }
    : { problem: 'Write an account as @name, like from:@ana.' }
}

/**
 * Reads the value of a day filter.
 *
 * @param value - The text after `since:` or `until:`.
 * @returns The day, or the problem.
 */
function readDay(value: string): Reading {
  return isRealDay(value)
    ? { value }
    : { problem: 'Write a day that exists as year-month-day, like 2026-01-31.' }
}

/**
 * Reads the value of a count filter. A minus is let through: the form refuses a negative count next to its field.
 *
 * @param value - The text after `min-replies:`, `min-likes:` or `min-shares:`.
 * @returns The count as a number's text, or the problem.
 */
function readCountValue(value: string): Reading {
  return COUNT.test(value)
    ? { value: String(Number(value)) }
    : { problem: 'Write a count as a number, like min-likes:20.' }
}

/**
 * Reads the value of the language filter.
 *
 * @param value - The text after `lang:`.
 * @returns The language's code, or the problem that lists the codes the posts use.
 */
function readLanguage(value: string): Reading {
  const known = LANGUAGES.find(({ code }) => code === value.toLowerCase())
  const codes = LANGUAGES.map(({ code }) => code).join(', ')
  return known === undefined
    ? { problem: `The posts are written in ${codes}. Write lang:en, for one.` }
    : { value: known.code }
}

/** The filters written `key:value`: the field each fills and how its value is read. */
const KEYED_FILTERS: Readonly<
  Record<string, { field: FieldName; read: (value: string) => Reading }>
> = {
  from: { field: 'from', read: readAccount },
  to: { field: 'to', read: readAccount },
  since: { field: 'since', read: readDay },
  until: { field: 'until', read: readDay },
  lang: { field: 'language', read: readLanguage },
  'min-replies': { field: 'minReplies', read: readCountValue },
  'min-likes': { field: 'minLikes', read: readCountValue },
  'min-shares': { field: 'minShares', read: readCountValue },
}

/**
 * Takes a `key:value` piece into the draft.
 *
 * @param draft - What has been read so far.
 * @param piece - A bare piece that holds a colon.
 * @returns The sentence that says why the piece cannot be read; `null` once it is in the draft.
 */
function takeKeyed(draft: Draft, piece: string): string | null {
  const colon = piece.indexOf(':')
  const key = piece.slice(0, colon).toLowerCase()
  const filter = KEYED_FILTERS[key]
  // A key the form has no field for is named, with the keys that exist
  if (filter === undefined) {
    return `“${key}:” is not a filter. Use ${Object.keys(KEYED_FILTERS).join(', ')}.`
  }
  // Each filter fills one field, so a second one has nowhere to go
  if (draft.keyed.has(filter.field)) {
    return `${key}: is written twice. Keep one.`
  }
  const reading = filter.read(piece.slice(colon + 1))
  // The value is read by the filter's own rule
  if ('problem' in reading) {
    return reading.problem
  }
  draft.keyed.set(filter.field, reading.value)
  return null
}

/**
 * Takes a minus piece into the draft: one word that a post must not hold.
 *
 * @param draft - What has been read so far.
 * @param word - What stands after the minus.
 * @returns The sentence that says why the piece cannot be read; `null` once it is in the draft.
 */
function takeMinus(draft: Draft, word: string): string | null {
  // A minus with no word right after it, or one that holds a mark, has nothing to put out
  if (!WORD.test(word) || cleanWord(word) !== word) {
    return 'Write a minus right before one word, like -modal.'
  }
  draft.none.push(word)
  return null
}

/**
 * Takes a hash piece into the draft: one tag.
 *
 * @param draft - What has been read so far.
 * @param piece - The whole piece, with its hash.
 * @returns The sentence that says why the piece cannot be read; `null` once it is in the draft.
 */
function takeTag(draft: Draft, piece: string): string | null {
  const tag = cleanName(piece, '#')
  // A hash with nothing after it, or with a mark inside the name, is no tag
  if (tag === '' || `#${tag}` !== piece) {
    return 'Write a tag as #name, like #a11y.'
  }
  draft.tags.push(tag)
  return null
}

/**
 * Takes an at-sign piece into the draft: one account the post names.
 *
 * @param draft - What has been read so far.
 * @param piece - The whole piece, with its at sign.
 * @returns The sentence that says why the piece cannot be read; `null` once it is in the draft.
 */
function takeMention(draft: Draft, piece: string): string | null {
  // A mention that is no account name is refused
  if ('problem' in readAccount(piece)) {
    return 'Write a mention as @name, like @cy.'
  }
  // The form has one place for a mention
  if (draft.mentions.length > 0) {
    return 'Only one mention fits the form. Keep one @name.'
  }
  draft.mentions.push(cleanName(piece, '@'))
  return null
}

/**
 * Takes a bare piece into the draft: a minus word, a tag, an account, a `key:value` filter or a word.
 *
 * @param draft - What has been read so far.
 * @param piece - A piece with no space, quote or bracket in it.
 * @returns The sentence that says why the piece cannot be read; `null` once it is in the draft.
 */
function takeBare(draft: Draft, piece: string): string | null {
  // The first mark of the piece says what it is
  if (piece.startsWith('-')) {
    return takeMinus(draft, piece.slice(1))
  }
  // A hash names a tag
  if (piece.startsWith('#')) {
    return takeTag(draft, piece)
  }
  // An at sign names an account the post mentions
  if (piece.startsWith('@')) {
    return takeMention(draft, piece)
  }
  // A colon makes a filter
  if (piece.includes(':')) {
    return takeKeyed(draft, piece)
  }
  // The word OR belongs to the brackets
  if (piece === 'OR') {
    return 'OR belongs inside brackets, like (button OR link).'
  }
  // Anything else must be a word
  if (!WORD.test(piece)) {
    return `“${piece}” is not a word. Use letters, digits and the marks _ ' . -`
  }
  draft.all.push(piece)
  return null
}

/**
 * Takes a bracket into the draft: words with OR between them.
 *
 * @param draft - What has been read so far.
 * @param inside - What stands between the brackets.
 * @returns The sentence that says why the bracket cannot be read; `null` once it is in the draft.
 */
function takeGroup(draft: Draft, inside: string): string | null {
  const pieces = inside.trim().split(/\s+/u)
  // The words stand on the even places and the word OR on the odd ones
  const isShaped = pieces.every((piece, index) =>
    index % 2 === 0 ? WORD.test(piece) && piece !== 'OR' : piece === 'OR',
  )
  // Words and ORs alternate, starting and ending with a word
  if (!isShaped || pieces.length % 2 === 0) {
    return 'Write words with OR between them inside the brackets, like (button OR link).'
  }
  // The form has one place for the words of which any will do
  if (draft.groups.length > 0) {
    return 'Only one bracket of OR words fits the form.'
  }
  draft.groups.push(pieces.filter((_piece, index) => index % 2 === 0))
  return null
}

/**
 * Takes a quoted phrase into the draft.
 *
 * @param draft - What has been read so far.
 * @param inside - What stands between the quotes.
 * @returns The sentence that says why the phrase cannot be read; `null` once it is in the draft.
 */
function takePhrase(draft: Draft, inside: string): string | null {
  const phrase = inside.replaceAll(/\s+/gu, ' ').trim()
  // Quotes with nothing between them ask for nothing
  if (phrase === '') {
    return 'Put the words of the phrase between the quotes.'
  }
  // The form has one place for the exact phrase
  if (draft.phrases.length > 0) {
    return 'Only one exact phrase fits the form. Write the other words outside quotes.'
  }
  draft.phrases.push(phrase)
  return null
}

/**
 * Says what a lone mark that no quote or bracket holds means.
 *
 * @param mark - The mark: a quote, an opening or a closing bracket.
 * @returns The sentence.
 */
function strayProblem(mark: string): string {
  return mark === ')'
    ? 'A closing bracket has no opening one before it.'
    : `${mark === '"' ? 'A quote' : 'A bracket'} is never closed. Close it, or take it out.`
}

/**
 * Writes the draft as the form's values.
 *
 * @param draft - What was read from the whole line.
 * @returns The form's values.
 */
function formOfDraft(draft: Draft): FormValues {
  const keyed = (field: FieldName): string => draft.keyed.get(field) ?? ''
  const mention = draft.mentions[0]
  return {
    all: draft.all.join(' '),
    phrase: draft.phrases[0] ?? '',
    any: (draft.groups[0] ?? []).join(' '),
    none: draft.none.join(' '),
    tags: draft.tags.map((tag) => `#${tag}`).join(' '),
    language: keyed('language'),
    from: keyed('from'),
    to: keyed('to'),
    mentioning: mention === undefined ? '' : `@${mention}`,
    minReplies: keyed('minReplies'),
    minLikes: keyed('minLikes'),
    minShares: keyed('minShares'),
    since: keyed('since'),
    until: keyed('until'),
  }
}

/**
 * Reads a query line into the form's values: each piece goes to the field it belongs to.
 *
 * The specimen calls it each time the person edits the line, so that the form follows. It reads what the form can hold
 * and says in words what it cannot: a quote or a bracket left open, a filter it does not know, a filter written twice,
 * more than one phrase or bracket, a day that does not exist. A count with a minus is read, since the form refuses it
 * next to its field.
 *
 * @param text - The line.
 * @returns The form's values, or the first sentence that says what is wrong with the line.
 *
 * @example
 * ```ts
 * parseQueryLine('design -modal from:@ana')
 * // => { ok: true, form: { ...EMPTY_FORM, all: 'design', none: 'modal', from: '@ana' } }
 * parseQueryLine('"focus ring').ok // => false
 * ```
 */
export function parseQueryLine(text: string): ParseResult {
  const draft: Draft = {
    all: [],
    phrases: [],
    groups: [],
    none: [],
    tags: [],
    mentions: [],
    keyed: new Map(),
  }
  // Each piece in the order written; the first piece that cannot be read ends the parse
  for (const [, phrase, group, bare, stray] of text.matchAll(PIECE)) {
    const problem = takePiece(draft, { phrase, group, bare, stray })
    // The first piece that cannot be read ends the parse
    if (problem !== null) {
      return { ok: false, message: problem }
    }
  }
  return { ok: true, form: formOfDraft(draft) }
}

/** The four ways a piece of the line can match {@link PIECE}: only one of them is set. */
interface Piece {
  readonly phrase: string | undefined
  readonly group: string | undefined
  readonly bare: string | undefined
  readonly stray: string | undefined
}

/**
 * Hands a piece to the reader of its kind.
 *
 * @param draft - What has been read so far.
 * @param piece - The piece, as the pattern split it.
 * @returns The sentence that says why the piece cannot be read; `null` once it is in the draft.
 */
function takePiece(draft: Draft, piece: Piece): string | null {
  // A quoted phrase
  if (piece.phrase !== undefined) {
    return takePhrase(draft, piece.phrase)
  }
  // A bracket of OR words
  if (piece.group !== undefined) {
    return takeGroup(draft, piece.group)
  }
  // A piece with no quote, bracket or space
  if (piece.bare !== undefined) {
    return takeBare(draft, piece.bare)
  }
  return strayProblem(piece.stray ?? '')
}
