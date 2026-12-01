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
 * A part of a page that the reader of its style elements tells apart, as HTML's tokenizer meets them from the start: a
 * comment (`<!--` up to `-->` or `--!>`, ended at once by `<!-->` and `<!--->`, or running to the end of the file),
 * `<plaintext>` and everything after it (the rest of the page is its text), and a script, a style or another element
 * whose content is text (`textarea`, `title`, `iframe`, `noembed`, `noframes`, `noscript` as a browser that runs scripts
 * reads it, `xmp`) with its text, up to the end tag at which the tokenizer ends it (`</` and the element's name before a
 * space, a slash or `>`, in any case) or to the end of the file. Only a style element's text is a style sheet, which no
 * character reference of HTML touches: one written in a comment, a script or any other text styles nothing.
 */
const PAGE_PART =
  /<!--(?:-?>|[\s\S]*?(?:--!?>|$))|<plaintext(?=[\t\n\f\r />])[\s\S]*|<(script|style|textarea|title|iframe|noembed|noframes|noscript|xmp)(?=[\t\n\f\r />])[^>]*>([\s\S]*?)(?:<\/\1(?=[\t\n\f\r />])|$)/giu

/**
 * Lists the style sheets in a file, which a browser reads with a style sheet's escapes: a style sheet whole, and each
 * style element of a page ({@link PAGE_PART}), not one that a comment, a script or another element whose content is
 * text holds. Any other file holds none.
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
  // A page holds a style sheet in each of its style elements, and none in a comment, a script or any other text
  return file.endsWith('.html')
    ? [...written.matchAll(PAGE_PART)].flatMap(([, element, text]) =>
        element?.toLowerCase() === 'style' ? [text ?? ''] : [],
      )
    : []
}

/**
 * A tag of a page or a comment, which a reader does not see: the text on either side of it runs on, as the words of a
 * sentence do around a word that a page sets in `<em>` or `<a>`.
 */
const PAGE_TAG = /<!--[\s\S]*?(?:-->|$)|<[^>]*>/gu

/** A run of spaces and line breaks, which a browser lays out as one space. */
const WHITESPACE_RUN = /\s+/gu

/**
 * Gives a page's text as a reader reads it, across the tags in it: each tag and comment taken out
 * ({@link PAGE_TAG}), the character references read as a browser shows them, and each run of spaces and line breaks
 * one space. So a draft's sentence that a page writes with a word in `<em>` is found as the reader gets it.
 *
 * @param text - The file's text.
 * @returns The text as a reader reads it.
 */
function asTextRead(text: string): string {
  return decodeHTML(text.replaceAll(PAGE_TAG, '')).replaceAll(
    WHITESPACE_RUN,
    ' ',
  )
}

/**
 * Gives the readings of a file in which a reader may meet a text: as it is written, as a browser shows it
 * ({@link asShown}), as JSON or a script gives it ({@link fromScriptEscapes}), the two over each other (JSON in a
 * page's attribute, as the props of an island are written, or a page's text in a script), as a reader reads a page's
 * text across its tags ({@link asTextRead}), and each style sheet in it as a browser reads it ({@link styleSheetsOf},
 * {@link asStyleSheetReads}).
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
    // A page's text runs on across the tags inside it, as a reader reads a sentence with a word in <em>
    asTextRead(written),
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
 * it, as JSON or a script gives it, as a reader reads a page's text across its tags, and each style sheet in it, whole
 * or in a page's style element, as a browser reads it ({@link readingsOf}).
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
 * findInBuild('/project/dist', ['in a drawer anchored']) // => { …, found: ['index.html: …'] } for 'in a <em>drawer</em>…'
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
 * A part of a style sheet as CSS Syntax reads it: a comment (to `*\/`, or to the end of the sheet), a string (to its
 * own quote, or up to a line break or the end of the sheet, a backslash escaping any character in it), a `url(` whose
 * address has no quotes, one value up to its `)` or the end of the sheet (a brace in it opens and closes nothing), an
 * escape, a brace or a semicolon, or a run of anything else, which stops at each `u` that may begin such a `url(`.
 */
const STYLE_SHEET_PART =
  /\/\*[\s\S]*?(?:\*\/|$)|(["'])(?:\\[\s\S]|(?!\1)[^\\\n\r\f])*(?:\1|(?=[\n\r\f])|$)|(?<![\w-])url\((?!\s*["'])(?:\\[\s\S]|[^\\)])*\)?|\\[\s\S]?|[{};]|[^{};"'\\/uU]+|[\s\S]/giu

/** The prelude of a `@keyframes` rule, prefixed or not: the selectors of its blocks are keyframes (`from`, `50%`). */
const KEYFRAMES_PRELUDE = /^@(?:-[a-z]+-)?keyframes\b/iu

/** What a `{` of a style sheet opens: a style rule, another at-rule, a `@keyframes` rule, or one keyframe in it. */
type StyleBlock = 'rule' | 'at-rule' | 'keyframes' | 'keyframe'

/**
 * Tells what a `{` opens by the prelude before it: an at-rule's prelude is a condition or a name, never a selector, and
 * a block inside `@keyframes` is a keyframe; anything else is a style rule, at the top of the sheet, inside an at-rule
 * or nested in another style rule.
 *
 * @param prelude - The prelude, without its comments and strings.
 * @param parent - The block the `{` stands in, or none at the top of the sheet.
 * @returns What the block is.
 */
function styleBlockOf(
  prelude: string,
  parent: StyleBlock | undefined,
): StyleBlock {
  // A keyframes rule holds keyframes, whose selectors name no class
  if (KEYFRAMES_PRELUDE.test(prelude)) {
    return 'keyframes'
  }
  // Any other at-rule's prelude is a condition or a name (@media, @supports selector(…), @layer)
  if (prelude.startsWith('@')) {
    return 'at-rule'
  }
  // In a keyframes rule a block is one keyframe; anywhere else it is a style rule
  return parent === 'keyframes' ? 'keyframe' : 'rule'
}

/**
 * Lists the selectors of a style sheet: the prelude of each style rule, the text before its `{`, as CSS Syntax reads
 * the sheet ({@link STYLE_SHEET_PART}). A comment is nothing, a string is a value (also inside an attribute selector)
 * and stands as an empty one, a declaration ends at its `;` or at the block's `}`, and the prelude of an at-rule or a
 * keyframe is no selector ({@link styleBlockOf}). So a class named in a comment, in a declaration's value or in a
 * string has no rule.
 *
 * @param styleSheet - The style sheet's text.
 * @returns The selectors, as written.
 */
function selectorsOf(styleSheet: string): string[] {
  const selectors: string[] = []
  const blocks: StyleBlock[] = []
  let prelude = ''
  // Each part in order, a block opened at each { and closed at each }
  for (const [part, quote] of styleSheet.matchAll(STYLE_SHEET_PART)) {
    // A { opens a block, whose prelude is what stood before it since the last {, } or ;
    if (part === '{') {
      const block = styleBlockOf(prelude.trim(), blocks.at(-1))
      // Only a style rule's prelude selects elements
      if (block === 'rule') {
        selectors.push(prelude)
      }
      blocks.push(block)
      prelude = ''
    } else if (part === '}' || part === ';') {
      // A block or a declaration ends, and what follows begins anew
      if (part === '}') {
        blocks.pop()
      }
      prelude = ''
    } else if (quote !== undefined) {
      // A string is a value, never a selector
      prelude += '""'
    } else if (!part.startsWith('/*')) {
      // Anything but a comment is part of what the next { or ; ends
      prelude += part
    }
  }
  return selectors
}

/**
 * Lists the classes a build's style sheets hold a rule for: the class selectors of each style sheet in it, whole or in
 * a page's style element but not in a page's comment or script ({@link styleSheetsOf}), read in the selectors of its
 * rules alone ({@link selectorsOf}: not in a comment, a declaration's value or a string), each name read as a browser
 * reads it ({@link asStyleSheetReads}). A script that names a class gives it no rule, so only the style sheets tell
 * whether a build styles a specimen.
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
          selectorsOf(styleSheet).flatMap((selector) =>
            [...selector.matchAll(CLASS_SELECTOR)].map(([, name]) =>
              asStyleSheetReads(name ?? ''),
            ),
          ),
        ),
      ),
  )
}
