/**
 * The fields of the advanced search form, as one table: what each one is called, where it stands, what it holds and how
 * it is drawn. The form, the query line, the chips and the validation all read it, so a field is described once.
 */

/** The groups the form's fields stand in. A phone shows each as a disclosure; a wider screen shows them all open. */
export const SECTION_IDS = ['words', 'accounts', 'numbers', 'dates'] as const

/** The id of one group of fields. */
export type SectionId = (typeof SECTION_IDS)[number]

/**
 * Tells whether a value is the id of a group of the form.
 *
 * The disclosure hands back the values of the groups that are open, and this narrows them to the ids the form knows.
 *
 * @param value - A value.
 * @returns Whether it is one of {@link SECTION_IDS}.
 *
 * @example
 * ```ts
 * isSectionId('dates') // => true
 * ```
 */
export function isSectionId(value: unknown): value is SectionId {
  return SECTION_IDS.some((id) => id === value)
}

/** The title of each group, which the disclosure's button and the heading of a wide screen both say. */
export const SECTION_TITLES: Readonly<Record<SectionId, string>> = {
  words: 'Words and tags',
  accounts: 'Accounts',
  numbers: 'Minimum counts',
  dates: 'Dates',
}

/** The languages the sample posts are written in: the code the query line writes, and the name the form shows. */
export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ja', name: 'Japanese' },
  { code: 'es', name: 'Spanish' },
] as const

/** The code of one language the posts are written in. */
export type LanguageCode = (typeof LANGUAGES)[number]['code']

/** How a field is drawn: a line of text, a number, a calendar day, or a choice from a list. */
type FieldControl = 'text' | 'number' | 'date' | 'select'

/** Everything the form needs to draw and label one field. */
interface FieldSpec {
  /** The field's name, the key of {@link FormValues} and the way the other modules name it. */
  readonly name: string
  /** The group the field stands in. */
  readonly section: SectionId
  /** The label the field is announced by. Each is unique on the page. */
  readonly label: string
  /** One sentence under the label that says what the field asks for. */
  readonly hint: string
  /** How the field is drawn. */
  readonly control: FieldControl
  /**
   * The hint the empty field shows: an example after "e.g.", in words the example line never writes, so that a field the
   * query line empties reads as empty and not as the old query; none for a date and a choice.
   */
  readonly example?: string
}

/**
 * The fields, in the order the form draws them and the query line writes them. The three counts are the three numbers
 * the posts carry; the dates are inclusive at both ends.
 */
export const FIELDS = [
  {
    name: 'all',
    section: 'words',
    label: 'All of these words',
    hint: 'Every word must be in the post.',
    control: 'text',
    example: 'e.g. empty state',
  },
  {
    name: 'phrase',
    section: 'words',
    label: 'This exact phrase',
    hint: 'The words in this order, side by side.',
    control: 'text',
    example: 'e.g. tab order',
  },
  {
    name: 'any',
    section: 'words',
    label: 'Any of these words',
    hint: 'At least one of them must be in the post.',
    control: 'text',
    example: 'e.g. menu tooltip',
  },
  {
    name: 'none',
    section: 'words',
    label: 'None of these words',
    hint: 'A post with one of them is left out.',
    control: 'text',
    example: 'e.g. draft',
  },
  {
    name: 'tags',
    section: 'words',
    label: 'These tags',
    hint: 'A post must carry every tag.',
    control: 'text',
    example: 'e.g. #motion',
  },
  {
    name: 'language',
    section: 'words',
    label: 'Language',
    hint: 'The language the post is written in.',
    control: 'select',
  },
  {
    name: 'from',
    section: 'accounts',
    label: 'From this account',
    hint: 'The account that wrote the post.',
    control: 'text',
    example: 'e.g. @dee',
  },
  {
    name: 'to',
    section: 'accounts',
    label: 'To this account',
    hint: 'The account the post replies to.',
    control: 'text',
    example: 'e.g. @eli',
  },
  {
    name: 'mentioning',
    section: 'accounts',
    label: 'Mentioning this account',
    hint: 'An account the post names.',
    control: 'text',
    example: 'e.g. @fay',
  },
  {
    name: 'minReplies',
    section: 'numbers',
    label: 'Minimum replies',
    hint: 'A whole number, 0 or more.',
    control: 'number',
    example: 'e.g. 5',
  },
  {
    name: 'minLikes',
    section: 'numbers',
    label: 'Minimum likes',
    hint: 'A whole number, 0 or more.',
    control: 'number',
    example: 'e.g. 20',
  },
  {
    name: 'minShares',
    section: 'numbers',
    label: 'Minimum shares',
    hint: 'A whole number, 0 or more.',
    control: 'number',
    example: 'e.g. 3',
  },
  {
    name: 'since',
    section: 'dates',
    label: 'From date',
    hint: 'The first day, counted in.',
    control: 'date',
  },
  {
    name: 'until',
    section: 'dates',
    label: 'To date',
    hint: 'The last day, counted in.',
    control: 'date',
  },
] as const satisfies readonly FieldSpec[]

/** The name of one field of the form. */
export type FieldName = (typeof FIELDS)[number]['name']

/** What the form's inputs hold: one text for each field, exactly as the person typed it or the query line wrote it. */
export type FormValues = Readonly<Record<FieldName, string>>

/** The form with nothing in it: every field empty. */
export const EMPTY_FORM: FormValues = {
  all: '',
  phrase: '',
  any: '',
  none: '',
  tags: '',
  language: '',
  from: '',
  to: '',
  mentioning: '',
  minReplies: '',
  minLikes: '',
  minShares: '',
  since: '',
  until: '',
}

/**
 * Finds the group a field stands in.
 *
 * The chips and the validation call it to say which group of the form a filter or a problem belongs to.
 *
 * @param name - A field's name.
 * @returns The field's group.
 *
 * @example
 * ```ts
 * sectionOf('minLikes') // => 'numbers'
 * ```
 */
export function sectionOf(name: FieldName): SectionId {
  const field = FIELDS.find((candidate) => candidate.name === name)
  // The table holds every name, so a field is always found; the fallback keeps the type honest
  return field?.section ?? 'words'
}
