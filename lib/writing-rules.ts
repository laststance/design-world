/**
 * The rules of the site's own words, each on one text: how a title is cased, which quotation marks a text holds and
 * which spelling a sentence uses. `lib/page-words.ts` says which text of a page each rule judges, the catalog turns a
 * broken rule into a content problem (`DW3101`, `DW3102`, `DW3103`), and `scripts/fix-writing.ts` writes the fix the
 * message names.
 *
 * Each rule is a fact the content already followed most (`DESIGN.md`, "The site's words"): sentence case in 144 of
 * the 236 titles of more than one word, a straight `'` and `"` in 83 pages against 9, British spelling in 180 of 293
 * sentences that say colour.
 */

/**
 * The names that keep a capital inside a title. A title is in sentence case: its first word, and the first word after
 * a full stop or a question mark, start with a capital, and every other word starts with a small letter (one after a
 * colon too), unless it is an initialism (`CSS`, `HUD`), holds a digit (`Y2K`), holds a capital after its first letter
 * (`iOS`) or is part of one of these names. Each name stands with the reason it is one: the name of a person, of a product or of a design language, which
 * a source writes with capitals wherever it stands in a sentence.
 *
 * A name is added here only with such a reason. A common noun ("Bar chart", "Split view") never is: the case of a
 * common noun is no part of the name a source holds.
 */
export const PROPER_NAMES: Readonly<Record<string, string>> = {
  'Frutiger Aero':
    'the name of a style, made from the typeface Frutiger and the theme Windows Aero',
  'Liquid Glass': "the name of Apple's design material",
  'Material Design': "the name of Google's design system",
  'Windows Aero': "the name of Microsoft's interface theme",
}

/** A word of a title: letters and digits, with an apostrophe and its letters inside it (`Fitts's`). */
const TITLE_WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu

/** What stands before a word that starts a sentence: nothing, or the end of an earlier sentence. A colon starts none. */
const SENTENCE_START = /(?:^|[?!.]\s+)$/u

/** A word that is a capital letter and small letters only (`Chart`): the shape of a word cased as in Title Case. */
const CAPITALISED_WORD = /^\p{Lu}\p{Ll}[\p{Ll}'’]*$/u

/** A word of small letters only (`chart`): where a title's first word must start with a capital. */
const SMALL_WORD = /^\p{Ll}[\p{Ll}'’]*$/u

/**
 * Finds where the proper names stand in a title, so that their words keep their capitals.
 *
 * @param title - A title.
 * @param properNames - The names that keep a capital.
 * @returns The ranges `[start, end)` of each name found in the title, as whole words.
 */
function properNameRanges(
  title: string,
  properNames: readonly string[],
): Array<readonly [number, number]> {
  return properNames.flatMap((name) =>
    [
      ...title.matchAll(
        new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, 'gu'),
      ),
    ].map((found): readonly [number, number] => [
      found.index,
      found.index + name.length,
    ]),
  )
}

/**
 * Writes a title in sentence case: the words of Title Case come down to small letters, and a word that is a proper
 * name, an initialism or a first word is left as it is.
 *
 * The catalog calls it to tell a title that is not in sentence case and to name the fix, and `scripts/fix-writing.ts`
 * writes the result into the file.
 *
 * @param title - A title as the file writes it.
 * @param properNames - The names that keep a capital; {@link PROPER_NAMES} unless given.
 * @returns The title in sentence case; the title itself when it is in sentence case already.
 *
 * @example
 * ```ts
 * sentenceCaseOf('Hide-on-Scroll Header') // => 'Hide-on-scroll header'
 * sentenceCaseOf('Material Design') // => 'Material Design'
 * sentenceCaseOf('HUD Panel') // => 'HUD panel'
 * ```
 */
export function sentenceCaseOf(
  title: string,
  properNames: readonly string[] = Object.keys(PROPER_NAMES),
): string {
  const keptRanges = properNameRanges(title, properNames)
  return title.replaceAll(TITLE_WORD, (word, ...rest: unknown[]) => {
    const wordIndex = rest.find((part) => typeof part === 'number')
    const wordStart = typeof wordIndex === 'number' ? wordIndex : 0
    const isKept = keptRanges.some(
      ([rangeStart, rangeEnd]) =>
        wordStart >= rangeStart && wordStart < rangeEnd,
    )
    // A name that keeps its capitals is left as a source writes it
    if (isKept) {
      return word
    }
    // The first word of a sentence starts with a capital
    if (SENTENCE_START.test(title.slice(0, wordStart))) {
      return SMALL_WORD.test(word)
        ? `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`
        : word
    }
    // Any other word that only starts with a capital is cased as in Title Case: it comes down
    return CAPITALISED_WORD.test(word) ? word.toLowerCase() : word
  })
}

/** The curly marks of quotation and the straight mark each is written as. */
const CURLY_MARKS: Readonly<Record<string, string>> = {
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
}

/** Every curly mark of quotation: the single quotes and the apostrophe, and the double quotes. */
const CURLY_MARK = /[‘’“”]/gu

/** One curly mark found in a text. */
interface CurlyMark {
  /** The mark as the text has it. */
  readonly mark: string
  /** The straight mark to write in its place. */
  readonly straight: string
  /** Where the mark stands in the text. */
  readonly index: number
}

/**
 * Finds the curly marks of quotation in a text. The site writes the straight ones, as a keyboard gives them and as
 * the search takes them: it holds `person's` as one word and `person’s` as two.
 *
 * The catalog calls it for every text a page or a variant holds.
 *
 * @param text - The text, with its code left out when it is a page's body.
 * @returns Each curly mark with the straight one to write, in the order they stand; none when the text has none.
 *
 * @example
 * ```ts
 * curlyMarksIn('the person’s “name”').map(({ straight }) => straight) // => ["'", '"', '"']
 * ```
 */
export function curlyMarksIn(text: string): CurlyMark[] {
  return [...text.matchAll(CURLY_MARK)].map((found) => ({
    mark: found[0],
    straight: CURLY_MARKS[found[0]] ?? found[0],
    index: found.index,
  }))
}

/**
 * Pairs of an American stem and its British stem, each with the endings the two take. Only the spellings that have no
 * British form of the same shape are here: the -ise and -ize of verbs are both British, and are left out.
 */
const SPELLING_FAMILIES: ReadonlyArray<
  readonly [american: string, british: string, endings: readonly string[]]
> = [
  ['color', 'colour', ['', 's', 'ed', 'ing', 'ful', 'less', 'way', 'ways']],
  ['behavior', 'behaviour', ['', 's', 'al', 'ally']],
  ['favor', 'favour', ['', 's', 'ed', 'ing', 'ite', 'ites', 'able']],
  ['honor', 'honour', ['', 's', 'ed', 'ing', 'able']],
  ['neighbor', 'neighbour', ['', 's', 'ing', 'hood', 'hoods']],
  ['humor', 'humour', ['', 's']],
  ['labor', 'labour', ['', 's', 'ed', 'ing']],
  ['flavor', 'flavour', ['', 's', 'ed', 'ing']],
  ['odor', 'odour', ['', 's']],
  ['rumor', 'rumour', ['', 's']],
  ['vapor', 'vapour', ['', 's']],
  ['armor', 'armour', ['', 's', 'ed']],
  ['harbor', 'harbour', ['', 's']],
  ['center', 'centre', ['', 's', 'piece', 'pieces', 'line', 'most']],
  ['gray', 'grey', ['', 's', 'ed', 'ing', 'ish', 'scale', 'ness']],
  ['theater', 'theatre', ['', 's']],
  ['fiber', 'fibre', ['', 's']],
  ['caliber', 'calibre', ['', 's']],
  ['defense', 'defence', ['', 's']],
  ['offense', 'offence', ['', 's']],
  ['pretense', 'pretence', ['', 's']],
  ['catalog', 'catalogue', ['', 's']],
  ['analyz', 'analys', ['e', 'es', 'ed', 'ing', 'er', 'ers']],
  ['aluminum', 'aluminium', ['']],
  ['artifact', 'artefact', ['', 's']],
  ['plow', 'plough', ['', 's', 'ed', 'ing']],
  ['skeptic', 'sceptic', ['', 's', 'al', 'ism']],
  ['airplane', 'aeroplane', ['', 's']],
  ['cozy', 'cosy', ['']],
  ['pajamas', 'pyjamas', ['']],
  ['sulfur', 'sulphur', ['']],
  ['maneuver', 'manoeuvre', ['', 's']],
  ['jewelry', 'jewellery', ['']],
  ['fulfill', 'fulfil', ['', 's']],
  ['fulfillment', 'fulfilment', ['']],
  ['skillful', 'skilful', ['']],
  ['willful', 'wilful', ['']],
  ['enrollment', 'enrolment', ['']],
  ['installment', 'instalment', ['', 's']],
  ['instill', 'instil', ['', 's']],
]

/** The words whose British spelling changes more than a stem (a letter doubled, a letter moved), each as an American word and the British one. */
const IRREGULAR_SPELLINGS: ReadonlyArray<readonly [string, string]> = [
  ['centered', 'centred'],
  ['centering', 'centring'],
  ['labeled', 'labelled'],
  ['labeling', 'labelling'],
  ['canceled', 'cancelled'],
  ['canceling', 'cancelling'],
  ['cancelation', 'cancellation'],
  ['traveled', 'travelled'],
  ['traveling', 'travelling'],
  ['traveler', 'traveller'],
  ['travelers', 'travellers'],
  ['modeled', 'modelled'],
  ['modeling', 'modelling'],
  ['signaled', 'signalled'],
  ['signaling', 'signalling'],
  ['channeled', 'channelled'],
  ['channeling', 'channelling'],
  ['leveled', 'levelled'],
  ['leveling', 'levelling'],
  ['fueled', 'fuelled'],
  ['fueling', 'fuelling'],
  ['totaled', 'totalled'],
  ['totaling', 'totalling'],
  ['counseled', 'counselled'],
  ['jeweler', 'jeweller'],
]

/** Each American spelling the site's sentences do not use, in lower case, with the British spelling to write. */
const BRITISH_OF: ReadonlyMap<string, string> = new Map([
  ...SPELLING_FAMILIES.flatMap(([american, british, endings]) =>
    endings.map((ending): [string, string] => [
      `${american}${ending}`,
      `${british}${ending}`,
    ]),
  ),
  ...IRREGULAR_SPELLINGS,
])

/** A whole word of the American spellings: letters on both sides would make it part of another word. */
const AMERICAN_WORD = new RegExp(
  `(?<![\\p{L}\\p{N}_])(?:${[...BRITISH_OF.keys()]
    .toSorted((first, second) => second.length - first.length)
    .join('|')})(?![\\p{L}\\p{N}_])`,
  'giu',
)

/** A hyphenated name of small letters, a custom property or a function: CSS and code, whose spelling is its own. */
const CODE_NAME =
  /(?<![\p{L}\p{N}_-])-{0,2}[a-z0-9_]+(?:-[a-z0-9_]+)+(?:\(\))?|(?<![\p{L}\p{N}_])[a-z][a-z0-9]*\(\)/gu

/** Hyphenated English words that begin with an American spelling and are no CSS name: they take the British spelling. */
const ENGLISH_COMPOUND =
  /^(?:color|gray|center)-(?:blind|blindness|coded|coding|deficient|vision|accurate|safe)$/u

/** A quoted term, as a source writes it: between double quotes on one line. */
const QUOTED_TERM = /"[^"\n]{0,240}"/gu

/** A web address. */
const WEB_ADDRESS_TEXT = /https?:\/\/\S+/gu

/** Code between backticks, on one line. */
const CODE_SPAN = /`[^`\n]*`/gu

/**
 * Blanks the parts of a text that spell as their own: code, a quoted term, an address, a CSS name and the names the
 * page holds. The blanks keep the length, so that a place found in the result is the place in the text.
 *
 * @param text - The text.
 * @param names - The names the page holds, such as an entry's title and other names, which a sentence writes as the
 * title does.
 * @returns The text with each such part replaced by spaces.
 */
function blankedForSpelling(text: string, names: readonly string[]): string {
  const blank = (part: string): string => ' '.repeat(part.length)
  const withoutNames = names.reduce(
    (current, name) =>
      current.replaceAll(
        new RegExp(
          `(?<![\\p{L}\\p{N}])${name.replaceAll(/[.*+?^${}()|[\]\\]/gu, '\\$&')}(?:s|es)?(?![\\p{L}\\p{N}])`,
          'giu',
        ),
        blank,
      ),
    text,
  )
  return withoutNames
    .replaceAll(CODE_SPAN, blank)
    .replaceAll(QUOTED_TERM, blank)
    .replaceAll(WEB_ADDRESS_TEXT, blank)
    .replaceAll(CODE_NAME, (name) =>
      ENGLISH_COMPOUND.test(name) ? name : blank(name),
    )
}

/** One American spelling found in a text. */
interface AmericanSpelling {
  /** The word as the text has it. */
  readonly word: string
  /** The British spelling to write, in the case of the word. */
  readonly british: string
  /** Where the word stands in the text. */
  readonly index: number
}

/**
 * Writes a British word in the case of the American one it replaces: `Color` gives `Colour`, `COLOR` gives `COLOUR`.
 *
 * @param american - The word as the text has it.
 * @param british - The British spelling in lower case.
 * @returns The British spelling, capitalised or in capitals where the American word is.
 */
function inCaseOf(american: string, british: string): string {
  // A word in capitals keeps them
  if (american.length > 1 && american === american.toUpperCase()) {
    return british.toUpperCase()
  }
  // A word that starts with a capital keeps it
  if (
    american.startsWith(american.slice(0, 1).toUpperCase()) &&
    american !== american.toLowerCase()
  ) {
    return `${british.slice(0, 1).toUpperCase()}${british.slice(1)}`
  }
  return british
}

/**
 * Finds the American spellings in the sentences of a text. The site's own sentences are British: `colour`, `centre`,
 * `grey`, `labelled`. What spells as its source does stays: code, a hyphenated CSS name (`accent-color`), a term
 * between double quotes, an address, and the names given in `names`.
 *
 * The catalog calls it for the prose of every page and variant.
 *
 * @param text - The text.
 * @param names - The names whose spelling is their own, which the text may repeat: the page's title and other names.
 * @returns Each American spelling with the British one to write, in the order they stand.
 *
 * @example
 * ```ts
 * americanSpellingsIn('The color of a centered label.', []).map(({ british }) => british)
 * // => ['colour', 'centred']
 * americanSpellingsIn('Accent color is a color.', ['Accent color']).map(({ british }) => british)
 * // => ['colour']
 * ```
 */
export function americanSpellingsIn(
  text: string,
  names: readonly string[],
): AmericanSpelling[] {
  // A text with no American spelling at all needs no blanking
  if (!AMERICAN_WORD.test(text)) {
    return []
  }
  // The test above moved the position of a global pattern: scan from the start
  AMERICAN_WORD.lastIndex = 0
  const blanked = blankedForSpelling(
    text,
    names.filter((name) => name.trim() !== ''),
  )
  return [...blanked.matchAll(AMERICAN_WORD)].flatMap((found) => {
    const british = BRITISH_OF.get(found[0].toLowerCase())
    return british === undefined
      ? []
      : [
          {
            word: found[0],
            british: inCaseOf(found[0], british),
            index: found.index,
          },
        ]
  })
}
