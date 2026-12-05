import { FIELDS, LANGUAGES, sectionOf } from './filter-fields.ts'
import type { FieldName, FormValues, SectionId } from './filter-fields.ts'

/**
 * What a search asks for, once the form's texts are read: lists of words, one phrase, accounts, counts and days. It is
 * what the query line writes and the posts are matched against. An empty list, an empty text and `null` each ask for
 * nothing.
 */
export interface Query {
  /** Words that must all be in the post. */
  readonly all: readonly string[]
  /** One phrase that must be in the post, words in this order; empty for none. */
  readonly phrase: string
  /** Words of which at least one must be in the post. */
  readonly any: readonly string[]
  /** Words that must not be in the post. */
  readonly none: readonly string[]
  /** Tags, without their `#`, that the post must carry, each of them. */
  readonly tags: readonly string[]
  /** The code of the language of the post; empty for any. */
  readonly language: string
  /** The author, without the `@`; empty for any. */
  readonly from: string
  /** The account replied to, without the `@`; empty for any. */
  readonly to: string
  /** An account the post names, without the `@`; empty for any. */
  readonly mentioning: string
  /** The fewest replies; `null` for no minimum. */
  readonly minReplies: number | null
  /** The fewest likes; `null` for no minimum. */
  readonly minLikes: number | null
  /** The fewest shares; `null` for no minimum. */
  readonly minShares: number | null
  /** The first day, `YYYY-MM-DD`; empty for no start. */
  readonly since: string
  /** The last day, `YYYY-MM-DD`; empty for no end. */
  readonly until: string
}

/** A field whose text the form could not apply, and what to tell the person about it. */
export interface Problem {
  /** The field that holds the text. */
  readonly field: FieldName
  /** The sentence that says what is wrong and what to do, shown next to the field. */
  readonly message: string
}

/** What reading the form gives: the query that can be applied, and the fields that could not. */
interface FormReading {
  /** The query, with every field that has a problem left out. */
  readonly query: Query
  /** One problem for each field that was left out. */
  readonly problems: readonly Problem[]
}

/** The fields that hold a list of terms, which a chip removes one term of. */
const LIST_FIELDS = ['all', 'any', 'none', 'tags'] as const

/** The name of a field that holds a list of terms. */
type ListField = (typeof LIST_FIELDS)[number]

/** One applied filter, as a removable chip: which field and which term of it, and the words it says. */
export interface Chip {
  /** The chip's id, unique in the list: the field and the term's place in it. */
  readonly id: string
  /** The field the chip belongs to. */
  readonly field: FieldName
  /** The term's place in the field's list; `0` for a field that holds one value. */
  readonly index: number
  /** The words the chip shows, which the Remove button is named after. */
  readonly label: string
  /** The group of the form the field stands in. */
  readonly section: SectionId
}

/** The empty query: it asks for nothing. */
export const EMPTY_QUERY: Query = {
  all: [],
  phrase: '',
  any: [],
  none: [],
  tags: [],
  language: '',
  from: '',
  to: '',
  mentioning: '',
  minReplies: null,
  minLikes: null,
  minShares: null,
  since: '',
  until: '',
}

/** What a count may be: digits only, so that a minus, a point and a letter are all turned away. */
const WHOLE_NUMBER = /^\d+$/u

/** A negative whole number, which has its own sentence. */
const NEGATIVE_NUMBER = /^-\d+(?:\.\d+)?$/u

/** The way a day is written: year, month and day. */
const DAY_SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/u

/**
 * Takes the characters a word cannot hold out of a token, and any leading mark that would read as a minus or a
 * quote. A word is letters, digits and `_ ' . -` inside it.
 *
 * @param token - One piece of text from a field or from the query line.
 * @returns The word; empty when nothing of the token can be a word.
 *
 * @example
 * ```ts
 * cleanWord('-(modal)') // => 'modal'
 * ```
 */
export function cleanWord(token: string): string {
  return token
    .replaceAll(/[^\p{L}\p{N}_'.-]/gu, '')
    .replace(/^[^\p{L}\p{N}_]+/u, '')
}

/**
 * Splits a field's text into its words: the pieces between spaces, cleaned. The word `OR`, which the query line keeps
 * for its brackets, is dropped.
 *
 * @param text - What a field holds.
 * @returns The words, in the order written.
 *
 * @example
 * ```ts
 * wordsOf('design  system OR') // => ['design', 'system']
 * ```
 */
export function wordsOf(text: string): string[] {
  return text
    .split(/\s+/u)
    .map(cleanWord)
    .filter((word) => word !== '' && word !== 'OR')
}

/**
 * Takes the characters out of a token that a tag or an account name cannot hold, with its `#` or `@`.
 *
 * @param token - One piece of text.
 * @param mark - The mark that may start it: `#` for a tag, `@` for an account.
 * @returns The bare name; empty when nothing is left.
 *
 * @example
 * ```ts
 * cleanName('@ana!', '@') // => 'ana'
 * ```
 */
export function cleanName(token: string, mark: '#' | '@'): string {
  return token
    .replace(new RegExp(`^${mark}+`, 'u'), '')
    .replaceAll(/[^\p{L}\p{N}_]/gu, '')
}

/**
 * Takes the tags out of a field's text: each piece between spaces, without its `#`.
 *
 * @param text - What the tags field holds.
 * @returns The tags, in the order written.
 *
 * @example
 * ```ts
 * tagsOf('#a11y  motion') // => ['a11y', 'motion']
 * ```
 */
function tagsOf(text: string): string[] {
  return text
    .split(/\s+/u)
    .map((token) => cleanName(token, '#'))
    .filter((tag) => tag !== '')
}

/**
 * Takes the account out of a field's text: the first piece, without its `@`.
 *
 * @param text - What an account field holds.
 * @returns The account's name; empty when none is there.
 *
 * @example
 * ```ts
 * accountOf(' @ana ') // => 'ana'
 * ```
 */
function accountOf(text: string): string {
  return cleanName(text.trim().split(/\s+/u)[0] ?? '', '@')
}

/**
 * Collapses a phrase's spaces and takes its quotes out, so that the query line can write it between two.
 *
 * @param text - What the phrase field holds.
 * @returns The phrase; empty when nothing is left.
 *
 * @example
 * ```ts
 * phraseOf('  focus   "ring" ') // => 'focus ring'
 * ```
 */
function phraseOf(text: string): string {
  return text.replaceAll('"', '').replaceAll(/\s+/gu, ' ').trim()
}

/**
 * Tells whether a text is a day that exists in the calendar, written year-month-day.
 *
 * The form's day fields and the query line's `since:` and `until:` both ask it.
 *
 * @param text - A text.
 * @returns Whether it is a real day.
 *
 * @example
 * ```ts
 * isRealDay('2026-02-30') // => false
 * ```
 */
export function isRealDay(text: string): boolean {
  const match = DAY_SHAPE.exec(text)
  // A text that is not shaped like a day cannot be one
  if (match === null) {
    return false
  }
  const [year = 0, month = 0, day = 0] = match.slice(1).map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  // A day that does not exist (the 30th of February) rolls over into the next month and no longer matches
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

/**
 * Reads a count field: nothing, a whole number, or a problem said in words.
 *
 * @param field - The count field.
 * @param text - What it holds.
 * @returns The number (`null` for an empty field) and the problem, none when the text is a count.
 *
 * @example
 * ```ts
 * readCount('minLikes', '-3') // => { value: null, problems: [{ field: 'minLikes', message: 'A count cannot be negative. Use 0 or more.' }] }
 * ```
 */
function readCount(
  field: FieldName,
  text: string,
): { value: number | null; problems: Problem[] } {
  const trimmed = text.trim()
  // An empty field asks for no minimum
  if (trimmed === '') {
    return { value: null, problems: [] }
  }
  // Digits only make a count
  if (WHOLE_NUMBER.test(trimmed)) {
    return { value: Number(trimmed), problems: [] }
  }
  const message = NEGATIVE_NUMBER.test(trimmed)
    ? 'A count cannot be negative. Use 0 or more.'
    : 'Use a whole number, like 5.'
  return { value: null, problems: [{ field, message }] }
}

/**
 * Reads the two day fields: each is empty or a real day, and the last day may not come before the first.
 *
 * @param since - What the From date holds.
 * @param until - What the To date holds.
 * @returns The two days that can be applied (empty for one that cannot) and the problems, one for each refused day.
 *
 * @example
 * ```ts
 * readDays('2026-03-01', '2026-02-01').problems.length // => 1
 * ```
 */
function readDays(
  since: string,
  until: string,
): { since: string; until: string; problems: Problem[] } {
  const first = since.trim()
  const last = until.trim()
  const problems: Problem[] = []
  const badDay = 'Write the day as year-month-day, like 2026-01-31.'
  // A first day that does not exist is refused
  if (first !== '' && !isRealDay(first)) {
    problems.push({ field: 'since', message: badDay })
  }
  // A last day that does not exist is refused
  if (last !== '' && !isRealDay(last)) {
    problems.push({ field: 'until', message: badDay })
  }
  const hasFirst = first !== '' && isRealDay(first)
  const hasLast = last !== '' && isRealDay(last)
  // The ISO form of a day sorts as the days do, so a text comparison says which is first
  if (hasFirst && hasLast && last < first) {
    problems.push({
      field: 'until',
      message: `The To date is before the From date. Choose ${first} or a later day.`,
    })
  }
  const refusedLast = problems.some((problem) => problem.field === 'until')
  return {
    since: hasFirst ? first : '',
    until: hasLast && !refusedLast ? last : '',
    problems,
  }
}

/**
 * Reads the form: turns each field's text into what it asks for, and leaves out each field that cannot be applied.
 *
 * Every change of the form calls it, and so do the query line's round trip, the chips and the results.
 *
 * @param form - What the form's inputs hold.
 * @returns The query that can be applied, and one problem for each field left out (a negative count, a To date
 * before the From date).
 *
 * @example
 * ```ts
 * readForm({ ...EMPTY_FORM, all: 'design system', minLikes: '-3' }).problems
 * // => [{ field: 'minLikes', message: 'A count cannot be negative. Use 0 or more.' }]
 * ```
 */
export function readForm(form: FormValues): FormReading {
  const replies = readCount('minReplies', form.minReplies)
  const likes = readCount('minLikes', form.minLikes)
  const shares = readCount('minShares', form.minShares)
  const days = readDays(form.since, form.until)
  const language = LANGUAGES.some(
    (candidate) => candidate.code === form.language,
  )
    ? form.language
    : ''
  return {
    query: {
      all: wordsOf(form.all),
      phrase: phraseOf(form.phrase),
      any: wordsOf(form.any),
      none: wordsOf(form.none),
      tags: tagsOf(form.tags),
      language,
      from: accountOf(form.from),
      to: accountOf(form.to),
      mentioning: accountOf(form.mentioning),
      minReplies: replies.value,
      minLikes: likes.value,
      minShares: shares.value,
      since: days.since,
      until: days.until,
    },
    problems: [
      ...replies.problems,
      ...likes.problems,
      ...shares.problems,
      ...days.problems,
    ],
  }
}

/**
 * Writes a query as the texts of the form's fields, the way the form shows them: words apart by one space, tags with
 * their `#` and accounts with their `@`.
 *
 * The query line's parser ends with it, and the chips use it to write a field again without one term.
 *
 * @param query - A query.
 * @returns The form's values.
 *
 * @example
 * ```ts
 * formOf({ ...EMPTY_QUERY, from: 'ana', tags: ['a11y'] }).from // => '@ana'
 * ```
 */
export function formOf(query: Query): FormValues {
  const account = (name: string): string => (name === '' ? '' : `@${name}`)
  const count = (value: number | null): string =>
    value === null ? '' : String(value)
  return {
    all: query.all.join(' '),
    phrase: query.phrase,
    any: query.any.join(' '),
    none: query.none.join(' '),
    tags: query.tags.map((tag) => `#${tag}`).join(' '),
    language: query.language,
    from: account(query.from),
    to: account(query.to),
    mentioning: account(query.mentioning),
    minReplies: count(query.minReplies),
    minLikes: count(query.minLikes),
    minShares: count(query.minShares),
    since: query.since,
    until: query.until,
  }
}

/**
 * Tells whether a query asks for nothing: no word, phrase, tag, account, count, day or language.
 *
 * @param query - A query.
 * @returns Whether it is empty.
 *
 * @example
 * ```ts
 * isEmptyQuery(EMPTY_QUERY) // => true
 * ```
 */
export function isEmptyQuery(query: Query): boolean {
  return (
    query.all.length === 0 &&
    query.phrase === '' &&
    query.any.length === 0 &&
    query.none.length === 0 &&
    query.tags.length === 0 &&
    query.language === '' &&
    query.from === '' &&
    query.to === '' &&
    query.mentioning === '' &&
    query.minReplies === null &&
    query.minLikes === null &&
    query.minShares === null &&
    query.since === '' &&
    query.until === ''
  )
}

/**
 * Says a label for a field that holds one value, or nothing when it is empty.
 *
 * @param isSet - Whether the field holds a value.
 * @param label - The words of the chip.
 * @returns One label, or none.
 */
function oneLabel(isSet: boolean, label: string): string[] {
  return isSet ? [label] : []
}

/** The words of each field's chips, from a query: one label for each term, none for a field that asks for nothing. */
const CHIP_LABELS: Readonly<Record<FieldName, (query: Query) => string[]>> = {
  all: (query) => [...query.all],
  phrase: (query) => oneLabel(query.phrase !== '', `“${query.phrase}”`),
  // The OR group is one filter, so it is one chip
  any: (query) => oneLabel(query.any.length > 0, query.any.join(' OR ')),
  none: (query) => query.none.map((word) => `not ${word}`),
  tags: (query) => query.tags.map((tag) => `#${tag}`),
  language: (query) => {
    const language = LANGUAGES.find(({ code }) => code === query.language)
    return oneLabel(language !== undefined, `in ${language?.name ?? ''}`)
  },
  from: (query) => oneLabel(query.from !== '', `from @${query.from}`),
  to: (query) => oneLabel(query.to !== '', `to @${query.to}`),
  mentioning: (query) =>
    oneLabel(query.mentioning !== '', `mentions @${query.mentioning}`),
  minReplies: (query) =>
    oneLabel(query.minReplies !== null, `${String(query.minReplies)}+ replies`),
  minLikes: (query) =>
    oneLabel(query.minLikes !== null, `${String(query.minLikes)}+ likes`),
  minShares: (query) =>
    oneLabel(query.minShares !== null, `${String(query.minShares)}+ shares`),
  since: (query) => oneLabel(query.since !== '', `since ${query.since}`),
  until: (query) => oneLabel(query.until !== '', `until ${query.until}`),
}

/**
 * Lists a query's applied filters as chips, in the order the form's fields stand in. One chip is one term (a word, a
 * tag, an account, a count, a day) and the OR group is one chip.
 *
 * @param query - A query.
 * @returns The chips; none for an empty query.
 *
 * @example
 * ```ts
 * chipsOf({ ...EMPTY_QUERY, all: ['design'], from: 'ana' }).map((chip) => chip.label) // => ['design', 'from @ana']
 * ```
 */
export function chipsOf(query: Query): Chip[] {
  return FIELDS.flatMap(({ name }) =>
    CHIP_LABELS[name](query).map((label, index) => ({
      id: `${name}:${String(index)}`,
      field: name,
      index,
      label,
      section: sectionOf(name),
    })),
  )
}

/**
 * Counts the applied filters of one group of the form.
 *
 * A phone's disclosure shows it beside the group's title, so that a closed group still says what is in it.
 *
 * @param chips - The applied filters.
 * @param section - A group of the form.
 * @returns How many of the chips belong to the group.
 *
 * @example
 * ```ts
 * countInSection(chipsOf(query), 'accounts') // => 1
 * ```
 */
export function countInSection(
  chips: readonly Chip[],
  section: SectionId,
): number {
  return chips.filter((chip) => chip.section === section).length
}

/**
 * Tells whether a field holds a list of terms.
 *
 * @param field - A field's name.
 * @returns Whether it is one of {@link LIST_FIELDS}.
 */
function isListField(field: FieldName): field is ListField {
  return LIST_FIELDS.some((candidate) => candidate === field)
}

/**
 * Takes the filter a chip stands for out of the form: the chip's term from a list, or the whole text of any other
 * field. Fields the chip does not belong to keep what the person typed.
 *
 * A press on a chip's Remove button calls it.
 *
 * @param form - What the form holds.
 * @param chip - The chip to remove.
 * @returns The form without the chip's filter.
 *
 * @example
 * ```ts
 * removeChip({ ...EMPTY_FORM, all: 'design system' }, chip('all', 0)).all // => 'system'
 * ```
 */
export function removeChip(form: FormValues, chip: Chip): FormValues {
  const { query } = readForm(form)
  // A list loses the term the chip names; the OR group is one chip, so it goes whole
  if (isListField(chip.field)) {
    const remaining =
      chip.field === 'any'
        ? []
        : query[chip.field].filter((_term, index) => index !== chip.index)
    return {
      ...form,
      [chip.field]: formOf({ ...query, [chip.field]: remaining })[chip.field],
    }
  }
  return { ...form, [chip.field]: '' }
}
