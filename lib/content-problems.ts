import type { z } from 'zod'

/**
 * Every kind of problem the content can have, by the code a failed command prints with it, each with what it means in
 * a few words. A code never changes once it is here, and none is given a second meaning: a person or an agent looks
 * it up, or matches on it. `ERRORS.md` explains each under a heading of its name, with what to do
 * (`errors-document.test.ts` keeps the two in step).
 */
export const CONTENT_PROBLEMS = {
  DW1001: 'A file or a folder of the content is a link',
  DW1002: 'The frontmatter of a page is not YAML',
  DW1003: 'A variant file is not JSON',
  DW1101: 'A key is missing',
  DW1102: 'A file has a key it cannot have',
  DW1103: 'A value does not fit its key',
  DW1104: 'A check is written twice',
  DW1106: 'A variant id does not start with its entry id',
  DW1107: 'A variant that is no trial says whether it was chosen',
  DW1108: 'A find or a trial lacks the hash of its source',
  DW1109: 'A variant made for this site has the hash of a source',
  DW1112: 'The Used for of an entry breaks its writing rule',
  DW1201: 'An entry is not at content/atlas/<area>/<entry-id>.mdx',
  DW1202: 'An entry names another area than its folder',
  DW1203: 'A page whose address comes from its file sets a slug',
  DW1204: 'The search keywords of an entry differ from the derived ones',
  DW1205: 'Two entries have one id',
  DW1206: 'Two entries have one title',
  DW1207: 'An entry names itself as a near entry',
  DW1208: 'A near entry does not exist',
  DW1209: 'An other name of an entry is the name of another entry',
  DW1210: 'Two entries hold one other name or kind',
  DW1211: 'A kind of an entry is the name of another entry',
  DW1301: 'A variant file is not at variants/<entry-id>/<variant-id>.json',
  DW1302: 'A variant id differs from its file name',
  DW1303: 'A variant names another entry than its folder',
  DW1304: 'The entry of a variant does not exist',
  DW1305: 'Two variants of an entry claim one position',
  DW1308: 'The specimen file of a variant does not exist',
  DW1309:
    'The added day of a variant is not a day its file could have entered main',
  DW1401: 'An index page the site links to is missing',
  DW1403: 'A page in the Atlas is no entry',
  DW1405: 'A page says it is a draft',
  DW1601: 'A decision is not at content/decisions/<slug>.mdx',
  DW1602: 'A decision names a variant that does not exist',
  DW1603: 'A decision names a variant twice',
  DW1605: "A page in the decisions' folder is no decision",
  DW1606: 'Two decisions have one title',
  DW1801: 'A pick is not at content/galleries/picks/<slug>.mdx',
  DW1802: 'The galleries are not on content/galleries/index.mdx',
  DW1803: 'Two galleries have one id or one name',
  DW1804: 'A pick names a gallery that does not exist',
  DW1805: "An address of a pick is not on its gallery's site",
  DW1806: 'Two picks have one title',
  DW1807: "A page in the galleries' folder is no galleries page and no pick",
  DW1808: 'A pick gives one address twice',
  DW2201: 'A line of CHANGELOG.md is not in the format of a version',
  DW2202:
    'A version of CHANGELOG.md lacks a field or a section, or has one twice',
  DW2203: 'A number or a date of CHANGELOG.md is not valid',
  DW2204: 'The versions of CHANGELOG.md are repeated or out of order',
  DW2205:
    'A version of CHANGELOG.md names an area that does not exist, or one twice',
  DW2206: 'The numbers of a version of CHANGELOG.md do not add up',
  DW1901: 'An exhibition is not at content/exhibitions/<slug>.mdx',
  DW1902: "A page in the exhibitions' folder is no exhibition",
  DW1903: 'Two exhibitions have one title',
  DW1904: 'An exhibition names an entry that does not exist',
  DW1905:
    'A piece id does not start with its exhibition, or two pieces share it',
  DW1906: 'The specimen file of a piece does not exist',
  DW1907: 'The index page of the exhibitions is missing',
  DW1701: 'A system is not at content/systems/<slug>.mdx',
  DW1702: "A page in the systems' folder is no system",
  DW1703: 'Two systems have one title',
  DW3101: 'A title is not in sentence case',
  DW3102: 'A text holds a curly quotation mark',
  DW3103: "A sentence of the site's own has an American spelling",
  DW3401: 'A Japanese name of an entry is no name',
  DW3402: 'A Japanese name of an entry is written twice',
  DW3403: 'The address of a Japanese name is no https address',
} as const

/**
 * The codes of problems the content can no longer have, each with the meaning it had: the rules behind them are gone
 * (drafts, the owner's reviews, the source files, the review helper), and so are their headings in `ERRORS.md`. They
 * stay on record so that no code is ever given a second meaning: a new problem takes a number that neither list holds.
 */
export const RETIRED_CONTENT_PROBLEMS = {
  DW1004: 'A source file is not YAML',
  DW1005: 'The list of checked variants is not JSON',
  DW1105: 'A lastSeen is later than tomorrow',
  DW1110: 'A use has the day of a review or its hash without the other',
  DW1111:
    'A variant is checked without the hash of its review, or a draft with one',
  DW1306: 'A checked variant is not on the list of checked variants',
  DW1307: 'An id on the list of checked variants names no variant',
  DW1402: 'An index page is a draft',
  DW1404: 'A page does not say whether it is a draft',
  DW1501: 'A source file is not at content/sources/<id>.yaml',
  DW1502: 'A use names a source that does not exist',
  DW1503: 'Two source files have one address',
  DW1604:
    'A published decision compares a variant that production does not show',
  DW2001: 'The review helper was started without a terminal',
  DW2002: 'The review helper was given an argument it does not know',
  DW2003: 'A variant to take down does not exist',
  DW2004: 'A variant to take down is not published',
} as const

/** The code of one kind of content problem, such as `DW1208`. */
type ContentProblemCode = keyof typeof CONTENT_PROBLEMS

/** One thing wrong with the content: its kind, the file, the key in it, and what is wrong with what to do next. */
export interface ContentProblem {
  readonly code: ContentProblemCode
  readonly file: string
  readonly key: string
  readonly message: string
}

/** The document that explains each code, from the project's root. */
const ERRORS_DOCUMENT = 'ERRORS.md'

/** The longest a quoted value is written in a problem, in characters: a longer one is cut, with an ellipsis. */
const QUOTED_VALUE_MAX_CHARACTERS = 80

/** How Zod begins its own message for a key that is not there: a value of the wrong type, or none of an enum's. */
const ZOD_OWN_OPENING = /^Invalid (?:input|option): /u

/** How Zod ends its own message for a value that is not there at all. */
const ZOD_RECEIVED_NOTHING = /, received undefined$/u

/**
 * Tells whether a value is the code of a content problem: a rule of a schema hands its code over as a parameter of
 * its issue, which Zod types as anything.
 *
 * @param value - What an issue carries as its problem.
 * @returns Whether it is one of the codes of {@link CONTENT_PROBLEMS}.
 *
 * @example
 * ```ts
 * isContentProblemCode('DW1104') // => true
 * isContentProblemCode(undefined) // => false
 * ```
 */
function isContentProblemCode(value: unknown): value is ContentProblemCode {
  return typeof value === 'string' && Object.hasOwn(CONTENT_PROBLEMS, value)
}

/**
 * Gives a rule of a schema the parameters that carry its problem's code to {@link problemsFromIssues}. A rule that
 * hands a code over writes the whole of its message itself: the value that is wrong and what to do.
 *
 * `lib/schemas.ts` calls it for each rule of the project's own (a check written twice, a variant id that does not
 * start with its entry id).
 *
 * @param code - The code of the problem the rule reports.
 * @returns The `params` of a Zod custom issue.
 *
 * @example
 * ```ts
 * context.addIssue({ code: 'custom', path: [index], message: 'repeats the check…', params: problemOf('DW1104') })
 * ```
 */
export function problemOf(code: ContentProblemCode): {
  readonly problem: ContentProblemCode
} {
  return { problem: code }
}

/**
 * Names the place in `ERRORS.md` that explains a code.
 *
 * @param code - A problem's code.
 * @returns The document and the heading's anchor, from the project's root.
 *
 * @example
 * ```ts
 * problemAnchor('DW1208') // => 'ERRORS.md#dw1208'
 * ```
 */
export function problemAnchor(code: ContentProblemCode): string {
  return `${ERRORS_DOCUMENT}#${code.toLowerCase()}`
}

/**
 * Writes every problem on a line of its own, file first and its code last, so that a failed build names each file and
 * key, and then where each code is explained.
 *
 * The catalog's error calls it for its message.
 *
 * @param problems - The problems the catalog found.
 * @returns The message of the error a command fails with.
 *
 * @example
 * ```ts
 * describeProblems([{ code: 'DW1302', file: 'variants/drawer/x.json', key: 'id', message: 'is wrong.' }])
 * // => 'The content has a problem:\n- variants/drawer/x.json, id: is wrong. (DW1302)\nERRORS.md explains each code under a heading of its own: ERRORS.md#dw1302'
 * ```
 */
export function describeProblems(problems: readonly ContentProblem[]): string {
  const lines = problems.map(
    (problem) =>
      `- ${problem.file}, ${problem.key}: ${problem.message} (${problem.code})`,
  )
  const anchors = [...new Set(problems.map((problem) => problem.code))]
    .toSorted()
    .map(problemAnchor)
  return [
    `The content has ${problems.length === 1 ? 'a problem' : `${problems.length} problems`}:`,
    ...lines,
    `${ERRORS_DOCUMENT} explains each code under a heading of its own: ${anchors.join(', ')}`,
  ].join('\n')
}

/**
 * Writes a schema issue's path the way a reader finds the key in the file (`notTheSameAs[0].entry`).
 *
 * @param path - The issue's path, as Zod gives it.
 * @returns The key, or `(whole file)` for an issue about the file as a whole.
 *
 * @example
 * ```ts
 * keyFromPath(['notTheSameAs', 0, 'entry']) // => 'notTheSameAs[0].entry'
 * keyFromPath([]) // => '(whole file)'
 * ```
 */
export function keyFromPath(path: readonly PropertyKey[]): string {
  const key = path.reduce<string>((written, part) => {
    // A list position reads as an index; a key follows a dot (none before the first)
    if (typeof part === 'number') {
      return `${written}[${part}]`
    }
    return written === '' ? String(part) : `${written}.${String(part)}`
  }, '')
  return key === '' ? '(whole file)' : key
}

/**
 * Finds the value a file holds at a path, so that a problem can quote it.
 *
 * @param data - The file's data, before any schema.
 * @param path - The path of a schema issue.
 * @returns The value there, or `undefined` when the file holds none.
 */
function valueAt(data: unknown, path: readonly PropertyKey[]): unknown {
  return path.reduce<unknown>((value, part) => {
    // Only a list or an object holds a value at a key
    if (typeof value !== 'object' || value === null) {
      return undefined
    }
    return Reflect.get(value, part)
  }, data)
}

/**
 * Writes a value as a problem quotes it: as JSON, cut where it runs long.
 *
 * @param value - The value a key holds.
 * @returns The value in at most {@link QUOTED_VALUE_MAX_CHARACTERS} characters.
 */
function quoteValue(value: unknown): string {
  const written = JSON.stringify(value) ?? String(value)
  return written.length > QUOTED_VALUE_MAX_CHARACTERS
    ? `${written.slice(0, QUOTED_VALUE_MAX_CHARACTERS - 1)}…`
    : written
}

/**
 * Says what is wrong with a key the file does not have, and what to add.
 *
 * @param message - The message of the schema's issue.
 * @returns
 * - For a message of the schema's own: that message
 * - For Zod's: that the key is missing, with what Zod expected there
 *
 * @example
 * ```ts
 * missingKeyMessage('Invalid input: expected string, received undefined') // => 'is missing: add it (expected string).'
 * ```
 */
function missingKeyMessage(message: string): string {
  // A schema that wrote its own message for the key says what to write
  if (!ZOD_OWN_OPENING.test(message)) {
    return message
  }
  const expectation = message
    .replace(ZOD_OWN_OPENING, '')
    .replace(ZOD_RECEIVED_NOTHING, '')
  return `is missing: add it (${expectation}).`
}

/**
 * Turns the issues of a schema into problems that name the file and the key, quote the value and carry a code: one
 * per issue, and one per unknown key.
 *
 * The catalog calls it for every file that fails its schema.
 *
 * @param file - The file the schema checked.
 * @param issues - The schema's issues.
 * @param data - The file's data as it was read, which the values are quoted from.
 * @returns
 * - For an unknown key: `DW1102`, naming that key
 * - For a rule that carries a code of its own ({@link problemOf}): that code, with the rule's message as it is
 * - For a key the file does not have: `DW1101`, saying what to add ({@link missingKeyMessage})
 * - For any other issue: `DW1103`, the value quoted before the schema's message
 *
 * @example
 * ```ts
 * problemsFromIssues('variants/drawer/drawer--push.json', issues, { platform: 'watch' })
 * // => [{ code: 'DW1103', file: 'variants/drawer/drawer--push.json', key: 'platform', message: 'is "watch": Invalid option: …' }]
 * ```
 */
export function problemsFromIssues(
  file: string,
  issues: readonly z.core.$ZodIssue[],
  data: unknown,
): ContentProblem[] {
  return issues.flatMap((issue): ContentProblem[] => {
    // Zod reports unknown keys on their parent; each unknown key is named on its own
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((unknownKey) => ({
        code: 'DW1102',
        file,
        key: keyFromPath([...issue.path, unknownKey]),
        message:
          'is not a key this file can have: remove it, or declare it in lib/schemas.ts.',
      }))
    }
    const key = keyFromPath(issue.path)
    const ownCode: unknown =
      issue.code === 'custom' ? issue.params?.problem : undefined
    // A rule of the project's own says the whole of what is wrong: the value and what to do
    if (isContentProblemCode(ownCode)) {
      return [{ code: ownCode, file, key, message: issue.message }]
    }
    const value = valueAt(data, issue.path)
    // A key that is not there has no value to quote
    if (value === undefined) {
      return [
        {
          code: 'DW1101',
          file,
          key,
          message: missingKeyMessage(issue.message),
        },
      ]
    }
    return [
      {
        code: 'DW1103',
        file,
        key,
        message: `is ${quoteValue(value)}: ${issue.message}`,
      },
    ]
  })
}
