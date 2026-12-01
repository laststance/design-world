import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { decodeHTML, decodeHTMLAttribute } from 'entities'

/** What is looked for in a build's files: a text, or a value that has to stand alone ({@link whole}). */
type Needle = string | RegExp

/**
 * Gives a file's text as a browser shows it, by HTML's own rules for character references (the `entities` decoder,
 * which happy-dom parses pages with): every name HTML has (`&sol;` for a slash too), a number's replacements, and a
 * legacy name without its semicolon where HTML still reads one. Read once as a page's text reads it, and once as an
 * attribute's value does, which leaves such a name before `=` or a letter as it is written. So a draft's sentence whose
 * apostrophe a page writes as `&#39;`, or a link whose every slash it writes as `&sol;`, is found as the reader gets it.
 *
 * @param text - The file's text.
 * @returns The text read both ways.
 */
function asShown(text: string): string[] {
  return [decodeHTML(text), decodeHTMLAttribute(text)]
}

/** The last code point of Unicode: an escape of a number beyond it stands for no character. */
const LAST_CODE_POINT = 0x10ffff

/**
 * An escape that JSON or a script writes in a string: a hexadecimal number (a code point in braces after `\u`, a code
 * unit of four digits after `\u`, as JSON writes a control character, or a byte of two after `\x`), or one of the
 * characters that follow a backslash there (`\"`, `\\`, `\/`, `\b`, `\f`, `\n`, `\r`, `\t`, which `JSON.stringify`
 * writes, and a script's `\'`, `\v` and `\0`). A backslash before any other character is no escape of theirs: a style
 * sheet writes `\:` in the name of a class, which only a style sheet reads so ({@link STYLE_SHEET_ESCAPE}).
 */
const SCRIPT_ESCAPE =
  /\\(?:u\{([\da-fA-F]+)\}|[ux]((?<=u)[\da-fA-F]{4}|(?<=x)[\da-fA-F]{2})|(["'\\/bfnrtv0]))/gu

/** The character each one after a backslash in {@link SCRIPT_ESCAPE} stands for: a letter a control character. */
const ESCAPED_CHARACTERS = new Map([
  ['"', '"'],
  ["'", "'"],
  ['\\', '\\'],
  ['/', '/'],
  ['b', '\b'],
  ['f', '\f'],
  ['n', '\n'],
  ['r', '\r'],
  ['t', '\t'],
  ['v', '\v'],
  ['0', '\0'],
])

/**
 * Gives a file's text as JSON or a script gives it once read: each escape ({@link SCRIPT_ESCAPE}) read as the character
 * it stands for, so that a draft's sentence whose double quote a JSON file writes as `\"` is found as a reader gets it.
 *
 * @param text - The file's text.
 * @returns The text with its escapes read.
 */
function fromScriptEscapes(text: string): string {
  return text.replaceAll(
    SCRIPT_ESCAPE,
    (
      escape: string,
      codePoint: string | undefined,
      codeUnit: string | undefined,
      character: string | undefined,
    ) => {
      const number = codePoint ?? codeUnit
      // A number stands for its character (a code unit for half of a pair too, which the next escape completes)
      if (number !== undefined) {
        const value = Number.parseInt(number, 16)
        // A number beyond Unicode stays as it is written
        return value > LAST_CODE_POINT ? escape : String.fromCodePoint(value)
      }
      return ESCAPED_CHARACTERS.get(character ?? '') ?? escape
    },
  )
}

/**
 * An escape of a style sheet as a browser reads it (CSS Syntax, "consume an escaped code point"): one to six
 * hexadecimal digits with the one whitespace after them, or any other character but a line break. Tailwind writes the
 * name of a class so: `md\:data-open\:w-\[360px\]`.
 */
const STYLE_SHEET_ESCAPE =
  /\\(?:([\da-fA-F]{1,6})[\t\n\f\r ]?|([^\n\f\r\da-fA-F]))/gu

/** The character a browser reads for an escaped number that stands for none: zero, half of a pair, or beyond Unicode. */
const REPLACEMENT_CHARACTER = '�'

/** The first and the last code unit of the halves of a pair, which stand for no character alone. */
const SURROGATES = { first: 0xd800, last: 0xdfff }

/**
 * Gives a style sheet's text as a browser reads it: each escape ({@link STYLE_SHEET_ESCAPE}) as its character, so that
 * a rule for a class of a specimen is found by the class's name.
 *
 * @param text - The style sheet's text.
 * @returns The text with its escapes read.
 */
function asStyleSheetReads(text: string): string {
  return text.replaceAll(
    STYLE_SHEET_ESCAPE,
    (
      escape: string,
      hexadecimal: string | undefined,
      character: string | undefined,
    ) => {
      // Any character but a hexadecimal digit stands for itself
      if (hexadecimal === undefined) {
        return character ?? escape
      }
      const value = Number.parseInt(hexadecimal, 16)
      const isNoCharacter =
        value === 0 ||
        (value >= SURROGATES.first && value <= SURROGATES.last) ||
        value > LAST_CODE_POINT
      // A number that stands for no character is read as the replacement character
      return isNoCharacter ? REPLACEMENT_CHARACTER : String.fromCodePoint(value)
    },
  )
}

/**
 * A style element of a page and its text, up to the end tag at which HTML's tokenizer ends it (`</style` before a
 * space, a slash or `>`, in any case) or to the end of the file. Its text is a style sheet, which no character
 * reference of HTML touches.
 */
const STYLE_ELEMENT =
  /<style(?=[\t\n\f\r />])[^>]*>([\s\S]*?)(?:<\/style(?=[\t\n\f\r />])|$)/giu

/**
 * Lists the style sheets in a file, which a browser reads with a style sheet's escapes: a style sheet whole, and each
 * style element of a page. A page's script, and any other file, holds none.
 *
 * @param file - The file's path.
 * @param written - The file's text.
 * @returns The style sheets' texts.
 */
function styleSheetsOf(file: string, written: string): string[] {
  // A style sheet is one whole
  if (file.endsWith('.css')) {
    return [written]
  }
  // A page holds a style sheet in each of its style elements
  return file.endsWith('.html')
    ? [...written.matchAll(STYLE_ELEMENT)].map(
        ([, styleSheet]) => styleSheet ?? '',
      )
    : []
}

/**
 * Gives the readings of a file in which a reader may meet a text: as it is written, as a browser shows it
 * ({@link asShown}), as JSON or a script gives it ({@link fromScriptEscapes}), the two over each other (JSON in a
 * page's attribute, as the props of an island are written, or a page's text in a script), and each style sheet in it
 * as a browser reads it ({@link styleSheetsOf}, {@link asStyleSheetReads}).
 *
 * @param file - The file's path.
 * @param written - The file's text.
 * @returns Its readings.
 */
function readingsOf(file: string, written: string): string[] {
  const shown = asShown(written)
  const unescaped = fromScriptEscapes(written)
  return [
    written,
    unescaped,
    ...shown,
    ...shown.map(fromScriptEscapes),
    ...asShown(unescaped),
    // A style sheet's escapes are its own: only a style sheet, whole or in a page's style element, is read with them
    ...styleSheetsOf(file, written).map(asStyleSheetReads),
  ]
}

/**
 * Lists every file of a build. The bundler names its chunks by hash, so the build's files are read from disk rather
 * than asked for by address.
 *
 * @param output - The build's folder.
 * @returns The files' paths.
 */
function filesOf(output: string): string[] {
  return readdirSync(output, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
}

/**
 * Makes a value (an id, an address) something to look for that only matches where it stands alone: the address of a
 * draft `/atlas/components/menu` is not in `/atlas/components/menu-button`. An address begins with its own boundary,
 * the slash, so it is found after a host's name too (an absolute link) and after a folder (a JSON page's path).
 *
 * The production tests call it for the ids and the addresses of drafts.
 *
 * @param value - The id or the address.
 * @returns What to look for.
 *
 * @example
 * ```ts
 * whole('drawer--push').test('"drawer--push"') // => true
 * whole('drawer--push').test('nav-drawer--push-over') // => false
 * whole('/atlas/components/menu').test('https://example.com/atlas/components/menu') // => true
 * ```
 */
export function whole(value: string): RegExp {
  // Whatever stands before an address's slash still names it; an id needs a boundary of its own
  const start = value.startsWith('/') ? '' : '(?<![\\w-])'
  return new RegExp(`${start}${RegExp.escape(value)}(?![\\w-])`, 'u')
}

/**
 * Looks through every file of a build for what must not be in it, each file read as it is written, as a browser shows
 * it, as JSON or a script gives it, and each style sheet in it, whole or in a page's style element, as a browser reads
 * it ({@link readingsOf}).
 *
 * The production tests call it with what belongs to drafts.
 *
 * @param output - The build's folder.
 * @param needles - What must not be in any file.
 * @returns How many files the build holds, and each finding as the file's path with what it carries.
 *
 * @example
 * ```ts
 * findInBuild('/project/dist', [whole('drawer--push')]) // => { fileCount: 73, found: [] }
 * findInBuild('/project/dist', ["the page's layout"]) // => { …, found: ['atlas/…/index.html: …'] } for "page&#39;s"
 * findInBuild('/project/dist', [whole('/atlas/components/modal')]) // => { …, found: ['index.html: …'] } for '&sol;atlas…'
 * findInBuild('/project/dist', ['the label "Close"']) // => { …, found: ['variants/….json: …'] } for '\"Close\"'
 * findInBuild('/project/dist', ['md:data-open:w-[360px]']) // => { …, found: ['_astro/….css: …'] } for 'md\:data-open…'
 * ```
 */
export function findInBuild(
  output: string,
  needles: readonly Needle[],
): { readonly fileCount: number; readonly found: readonly string[] } {
  const files = filesOf(output)
  const found = files.flatMap((file) => {
    const texts = readingsOf(file, readFileSync(file, 'utf8'))
    return needles
      .filter((needle) =>
        texts.some((text) =>
          typeof needle === 'string'
            ? text.includes(needle)
            : needle.test(text),
        ),
      )
      .map((needle) => `${relative(output, file)}: ${String(needle)}`)
  })
  return { fileCount: files.length, found }
}

/**
 * A class selector as a style sheet writes it: a full stop and the class's name, any character of which may be escaped
 * (CSS Syntax: the code points of an ident, or a backslash before any character but a line break).
 */
const CLASS_SELECTOR =
  /\.((?:[\w-]|\P{ASCII}|\\(?:[\da-fA-F]{1,6}[\t\n\f\r ]?|[^\n\f\r\da-fA-F]))+)/gu

/**
 * Lists the classes a build's style sheets hold a rule for: the class selectors of each style sheet in it, whole or in
 * a page's style element ({@link styleSheetsOf}), each name read as a browser reads it ({@link asStyleSheetReads}). A
 * script that names a class gives it no rule, so only the style sheets tell whether a build styles a specimen.
 *
 * The production tests call it to tell which variants' specimens a build styles, by a class that only one specimen
 * asks for.
 *
 * @param output - The build's folder.
 * @returns The classes' names.
 *
 * @example
 * ```ts
 * classesSelectedIn('/project/.blume-review/dist').has('md:data-open:w-[360px]') // => true, for 'md\:data-open\:w-…'
 * classesSelectedIn('/project/dist').has('md:data-open:w-[360px]') // => false while Push is a draft
 * ```
 */
export function classesSelectedIn(output: string): ReadonlySet<string> {
  return new Set(
    filesOf(output)
      // Only a style sheet or a page holds a style sheet; a picture or a script is not read at all
      .filter((file) => file.endsWith('.css') || file.endsWith('.html'))
      .flatMap((file) =>
        styleSheetsOf(file, readFileSync(file, 'utf8')).flatMap((styleSheet) =>
          [...styleSheet.matchAll(CLASS_SELECTOR)].map(([, name]) =>
            asStyleSheetReads(name ?? ''),
          ),
        ),
      ),
  )
}
