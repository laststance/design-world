import { readdirSync, readFileSync, realpathSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

import type { Page, Route } from '@playwright/test'
import { decodeHTML, decodeHTMLAttribute } from 'entities'

import { shardOfTestAt } from '../../lib/e2e-shard.ts'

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
 * sheet writes `\:` in the name of a class, which only the browser reads in a style sheet ({@link rulesOf}).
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
 * Gives the readings of a file as it is written in which a reader may meet a text: as it is written, as a browser
 * shows it ({@link asShown}), as JSON or a script gives it ({@link fromScriptEscapes}), and the two over each other
 * (JSON in a page's attribute, as the props of an island are written, or a page's text in a script). What a page says
 * across its tags, and what a style sheet writes, is the browser's to read: the tests parse no HTML or CSS themselves.
 *
 * @param written - The file's text.
 * @returns Its readings.
 */
function readingsOf(written: string): string[] {
  const shown = asShown(written)
  const unescaped = fromScriptEscapes(written)
  return [
    written,
    unescaped,
    ...shown,
    ...shown.map(fromScriptEscapes),
    ...asShown(unescaped),
  ]
}

/** A run of spaces and line breaks, which a browser lays out as one space. */
const WHITESPACE_RUN = /\s+/gu

/**
 * Writes a text on one line, as a reader reads it: each run of spaces and line breaks one space, so that two words a
 * line break or a `<br>` parts are read side by side.
 *
 * @param text - A text of a file, or one looked for in it.
 * @returns The text on one line.
 */
function asOneLine(text: string): string {
  return text.replaceAll(WHITESPACE_RUN, ' ')
}

/**
 * Writes a text as the search compares it whatever the case of its letters: on one line, in small letters. A page's
 * text as the browser lays it out shows a text-transform, so it is compared so, and so is a draft's sentence with what
 * is published when the tests tell which prose only drafts have.
 *
 * The scan of a page's laid-out text calls it, and {@link draftOnlyProse} of the content's state, so that a sentence a draft
 * shares with a published text is told shared exactly as the search would find it.
 *
 * @param text - A text.
 * @returns The text on one line, in small letters.
 *
 * @example
 * ```ts
 * asSearched('ONE QUESTION, TWO ANSWERS,\nNOTHING ELSE ON THE SCREEN.')
 * // => 'one question, two answers, nothing else on the screen.'
 * ```
 */
export function asSearched(text: string): string {
  return asOneLine(text).toLowerCase()
}

/**
 * Makes what is looked for match a text as the search compares it ({@link asSearched}), whatever the case of letters.
 *
 * @param needle - What is looked for.
 * @returns The same on one line in small letters, or matching letters of either case.
 */
function caseless(needle: Needle): Needle {
  return typeof needle === 'string'
    ? asSearched(needle)
    : new RegExp(needle, `${needle.flags.replace('i', '')}i`)
}

/**
 * Tells whether a text holds what is looked for.
 *
 * @param text - A reading of a file.
 * @param needle - What is looked for.
 * @returns Whether the text holds it.
 */
function holds(text: string, needle: Needle): boolean {
  return typeof needle === 'string' ? text.includes(needle) : needle.test(text)
}

/**
 * Lists every file of a build, from disk: the bundler names its chunks by hash, so no address of the site leads to all
 * of them.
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
 * Gives a file's path in a build as an address writes it, with slashes.
 *
 * @param output - The build's folder.
 * @param file - The file's path.
 * @returns The path in the build.
 */
function pathOf(output: string, file: string): string {
  return relative(output, file).split(sep).join('/')
}

/** The end of a page's path that a host leaves out of its address: a folder's `index.html`, or `.html`. */
const PAGE_FILE_END = /(?:^|\/)index\.html$|\.html$/u

/**
 * Extracts the bare lowercase media type from a `Content-Type` header value, stripping any parameters such as
 * `; charset=utf-8` so `text/plain; charset=utf-8` matches `text/plain`.
 *
 * The site and agent tests call it when asserting response content types.
 *
 * @param contentType - The raw `Content-Type` header value, if any.
 * @returns The trimmed lowercase media type, or an empty string when absent.
 *
 * @example
 * ```ts
 * mediaTypeOf('text/plain; charset=utf-8') // => 'text/plain'
 * mediaTypeOf('TEXT/HTML; charset=UTF-8') // => 'text/html'
 * ```
 */
export function mediaTypeOf(contentType: string | undefined): string {
  return (contentType ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
}

/**
 * Produces every spelling of the checkout root that a build must never leak into output files: given and native real
 * path, with and without trailing slashes, and in both POSIX and Windows slash forms.
 *
 * @param projectRoot - The checkout's root directory path.
 * @returns Non-empty distinct path strings to check against build outputs.
 *
 * @example
 * ```ts
 * machineFolderNeedles('/Users/dev/project/') // => ['/Users/dev/project', '/Users/dev/project/', ...]
 * ```
 */
export function machineFolderNeedles(projectRoot: string): string[] {
  const given = resolve(projectRoot)
  let real = given
  try {
    real = realpathSync.native(given)
  } catch {
    // Non-existent synthetic paths in unit tests keep their resolved spelling
  }
  const bases = new Set<string>()
  // Include both POSIX and Windows slash spellings, with and without trailing separators
  for (const raw of [given, real]) {
    const posix = raw.replaceAll('\\', '/').replace(/\/+$/u, '')
    const win = posix.replaceAll('/', '\\')
    // Non-empty base paths with and without a trailing separator
    if (posix !== '') {
      bases.add(posix)
      bases.add(`${posix}/`)
      bases.add(win)
      bases.add(`${win}\\`)
    }
  }
  return [...bases]
}

/**
 * Encodes each segment of a slash-separated address path with `encodeURIComponent` so characters like `#` and `?` in
 * file names are kept as part of the URL pathname rather than parsed as a fragment or query.
 *
 * @param path - A slash-separated path (with or without a leading slash).
 * @returns The encoded path, keeping `/` separators intact.
 */
function encodedAddressPath(path: string): string {
  return path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

/**
 * Gives the address at which a static host serves a page of a build, which the site's links name: `/` for `index.html`,
 * `/a/b` for `a/b/index.html` or `a/b.html`.
 *
 * @param path - The page's path in the build ({@link pathOf}).
 * @returns The page's address.
 */
function pageAddressOf(path: string): string {
  return `/${encodedAddressPath(path.replace(PAGE_FILE_END, ''))}`
}

/**
 * The origin at which the browser is given a build's files: a name that no network resolves (`.invalid` is kept for
 * that), which only the route of {@link serveBuild} answers.
 */
const BUILD_ORIGIN = 'http://build.invalid'

/**
 * Tells which file of a build a static host gives at each address: every file at its own path, and every page also at
 * its address and that address with a slash at its end (`/a/b` and `/a/b/` give `a/b/index.html`, or `a/b.html` where
 * the build writes that and no folder's index). An address keeps the first file it is given.
 *
 * @param output - The build's folder.
 * @param files - The build's files.
 * @returns Each address's path, with its file.
 */
function addressesOf(
  output: string,
  files: readonly string[],
): Map<string, string> {
  const fileAt = new Map<string, string>()
  const give = (address: string, file: string): void => {
    const key = new URL(address, `${BUILD_ORIGIN}/`).pathname
    // An address a file has at its own path, or a folder's index has, keeps it
    if (!fileAt.has(key)) {
      fileAt.set(key, file)
    }
  }
  const pages = files.filter((file) => file.endsWith('.html'))
  const isIndex = (file: string): boolean =>
    /(?:^|\/)index\.html$/u.test(pathOf(output, file))
  // Every file at its own path first
  for (const file of files) {
    give(`/${encodedAddressPath(pathOf(output, file))}`, file)
  }
  // Then every page at its address, with a slash at its end or without, a folder's index before a page of its name
  for (const file of [
    ...pages.filter(isIndex),
    ...pages.filter((file) => !isIndex(file)),
  ]) {
    const pageAddress = pageAddressOf(pathOf(output, file))
    give(pageAddress, file)
    give(`${pageAddress.replace(/\/$/u, '')}/`, file)
  }
  return fileAt
}

/**
 * Gives the address at which the browser visits a page of a build: the address a static host gives it
 * ({@link pageAddressOf}), or the page's own path where that address gives another file of the build (`/atlas` gives
 * `atlas/index.html`, not `atlas.html` beside it), so that every page of the build is read as itself, at least once.
 *
 * @param fileAt - Each address's path, with its file ({@link addressesOf}).
 * @param output - The build's folder.
 * @param file - The page's path.
 * @returns The page's address, at the build's origin.
 */
function visitAddressOf(
  fileAt: ReadonlyMap<string, string>,
  output: string,
  file: string,
): string {
  const path = pathOf(output, file)
  const hostAddress = new URL(pageAddressOf(path), `${BUILD_ORIGIN}/`)
  // The other file at the host's address is visited there under its own name; this page is visited at its own path
  return fileAt.get(hostAddress.pathname) === file
    ? hostAddress.href
    : new URL(`/${encodedAddressPath(path)}`, `${BUILD_ORIGIN}/`).href
}

/**
 * Has the page given a build's files as a static host gives them ({@link addressesOf}), whatever an address's query,
 * with the content type of each file's extension, and the build's `404.html` with 404 at any other address, of the
 * build's origin or another, so that nothing reaches the network. The suite serves no sample of a partly published
 * site, nor a build a test writes itself, so every build is given to the browser so. The route stays with the page.
 *
 * @param page - A page of the tests.
 * @param fileAt - Each address's path in the build, with its file ({@link addressesOf}).
 */
async function serveBuild(
  page: Page,
  fileAt: ReadonlyMap<string, string>,
): Promise<void> {
  const notFound = fileAt.get('/404.html')
  await page.route('**/*', async (route: Route): Promise<void> => {
    const address = new URL(route.request().url())
    const file =
      address.origin === BUILD_ORIGIN ? fileAt.get(address.pathname) : undefined
    // A file of the build comes as it is; any other address gets the build's 404 page, as a host answers it
    await route.fulfill(
      file === undefined ? { status: 404, path: notFound } : { path: file },
    )
  })
}

/**
 * Opens a page of a build at the address a static host gives it, the build's files given to the browser
 * ({@link serveBuild}) for as long as the page lasts: its style sheets, its scripts, and the specimen page an entry's
 * frame asks for.
 *
 * The production tests call it to look at a built page as a reader with scripts has it, without a server of the suite.
 *
 * @param page - The test's page.
 * @param output - The build's folder.
 * @param address - The page's address, as the site's links name it.
 *
 * @example
 * ```ts
 * await openBuildPage(page, '/project/dist/', '/atlas/components/drawer')
 * ```
 */
export async function openBuildPage(
  page: Page,
  output: string,
  address: string,
): Promise<void> {
  await serveBuild(page, addressesOf(output, filesOf(output)))
  await page.goto(new URL(address, `${BUILD_ORIGIN}/`).href)
}

/**
 * Opens a page beside the test's own, in a context of the same browser whose JavaScript is off, for the reader without
 * scripts: a `noscript` element's content is part of its page there.
 *
 * @param page - The test's page.
 * @returns The page without scripts, whose context the caller closes.
 * @throws When the test's page has no browser to open a context in (a persistent context, which no test uses).
 */
async function openScriptlessPage(page: Page): Promise<Page> {
  const browser = page.context().browser()
  // Every test's page belongs to a launched browser; only a persistent context has none
  if (browser === null) {
    throw new Error(
      'The scan reads every page without scripts too, in a context of its own: run it on a page of a launched browser.',
    )
  }
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: page.viewportSize(),
  })
  return context.newPage()
}

/**
 * Runs a reading of a build with the test's page and a page without scripts beside it ({@link openScriptlessPage}),
 * both given the build's files ({@link serveBuild}), and closes the page without scripts however the reading ends.
 *
 * {@link findInBuild} and {@link classRulesIn} read every page through it, as a reader with scripts gets it and as one
 * without them does.
 *
 * @param page - The test's page.
 * @param fileAt - Each address's path in the build, with its file ({@link addressesOf}).
 * @param read - The reading, given the page without scripts.
 * @returns What the reading gives.
 */
async function withScriptlessPage<Reading>(
  page: Page,
  fileAt: ReadonlyMap<string, string>,
  read: (scriptless: Page) => Promise<Reading>,
): Promise<Reading> {
  const scriptless = await openScriptlessPage(page)
  // The page without scripts goes with the reading, however the reading ends
  try {
    await serveBuild(page, fileAt)
    await serveBuild(scriptless, fileAt)
    return await read(scriptless)
  } finally {
    await scriptless.context().close()
  }
}

/** What the browser parsed of some style sheets. */
interface ParsedRules {
  /** Each rule as the browser writes it back (`cssText`), with the rules inside it. */
  readonly rules: readonly string[]
  /** The selector of every style rule, inside a rule that holds rules too, as the browser writes it back. */
  readonly selectors: readonly string[]
}

/**
 * Reads the rules the browser parsed of a page's style sheets (its style elements and the sheets it links), or of a
 * style sheet's text alone, which the browser makes a sheet of: every rule as the browser writes it back, and the
 * selector of every style rule, walking into every rule that holds rules whatever its condition (`@media`,
 * `@supports`, `@layer`, `@container`, a rule nested in a rule). A sheet a page imports is a file of the build, read
 * alone too. It runs in the page (Playwright hands it over as its source), so it uses nothing from outside its body.
 *
 * @param styleSheetText - A style sheet file's text, or nothing for the page's own style sheets.
 * @returns The rules as written back, and the style rules' selectors.
 */
function rulesOf(styleSheetText: string | null): ParsedRules {
  const sheets: CSSStyleSheet[] = []
  // A style sheet file is read alone, as a sheet the browser makes of its text; a page gives the sheets it has
  if (styleSheetText === null) {
    sheets.push(...document.styleSheets)
  } else {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(styleSheetText)
    sheets.push(sheet)
  }
  const rules: string[] = []
  const selectors: string[] = []
  const visited = new Set<CSSStyleSheet>()
  const walkSheet = (sheet: CSSStyleSheet): void => {
    // Guard against cyclic @import chains
    if (visited.has(sheet)) {
      return
    }
    visited.add(sheet)
    const walk = (list: CSSRuleList): void => {
      // Every rule in its order
      for (const rule of list) {
        rules.push(rule.cssText)
        // A style rule selects by its selector
        if (rule instanceof CSSStyleRule) {
          selectors.push(rule.selectorText)
        }
        // An @import rule loads another sheet whose rules belong to this page too
        if (rule instanceof CSSImportRule && rule.styleSheet !== null) {
          walkSheet(rule.styleSheet)
        }
        // A rule that holds rules is walked into, whatever its condition
        if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) {
          walk(rule.cssRules)
        }
      }
    }
    walk(sheet.cssRules)
  }
  // Each sheet's rules and selectors, walking @import sheets and nested rules
  for (const sheet of sheets) {
    walkSheet(sheet)
  }
  return { rules, selectors }
}

/**
 * How many levels of markup inside a page (a comment's text, a frame's `srcdoc`) the parsed reading of a page parses
 * again ({@link parsedTextOf}): the markup in the page, the markup in that markup, and the markup in that one. Markup
 * below them is read as it is written.
 */
const MARKUP_DEPTH = 3

/** What the parsed reading of a page is given ({@link parsedTextOf}). */
interface ParsedTextInput {
  /** The page's file as it is written. */
  readonly html: string
  /** How many levels of markup inside the page to parse again ({@link MARKUP_DEPTH}). */
  readonly markupDepth: number
}

/**
 * Gives the text of every text node of the document the browser's parser makes of a page's file (`DOMParser`: no
 * script runs in it, and a `noscript` element holds markup there), in the document's order, going into the content of
 * each `template`, however deep, into each comment, whose text the parser reads as markup once more, and into each
 * frame's `srcdoc`, the markup of the document the frame shows, which the parser reads as it reads a comment's text,
 * before the frame's own children. So a sentence a tag parts inside a template, a comment or a `srcdoc` is read whole,
 * as the parser holds it. No reading opens an address that holds a document in itself (`data:`), nor words a script
 * puts together when it runs, beyond what the page holds once it has loaded: a sentence there is found only as it is
 * written. It runs in the page (Playwright hands it over as its source), so it uses nothing from outside its body.
 *
 * @param input - The page's file, and how many levels of markup inside it to parse again.
 * @returns The text of the document's text nodes, one after another.
 */
function parsedTextOf({ html, markupDepth }: ParsedTextInput): string {
  const parser = new DOMParser()
  const textOf = (node: Node, depth: number): string => {
    // Markup inside the page is parsed once more, down to the last level, below which it is read as written
    const textOfMarkup = (markup: string): string =>
      depth < markupDepth
        ? textOf(parser.parseFromString(markup, 'text/html'), depth + 1)
        : markup
    const textOfChild = (child: ChildNode): string => {
      // A text node gives its text
      if (child instanceof Text) {
        return child.data
      }
      // A line break parts words with a space, inside a frame's srcdoc too
      if (child instanceof HTMLBRElement) {
        return ' '
      }
      // A comment's text is markup to the parser once more
      if (child instanceof Comment) {
        return textOfMarkup(child.data)
      }
      // A frame's srcdoc, as the browser gives it, is the markup of the document the frame shows
      const srcdoc =
        child instanceof HTMLIFrameElement ? child.getAttribute('srcdoc') : null
      // A template holds its content in a fragment of its own, which no list of children reaches
      const children =
        child instanceof HTMLTemplateElement ? child.content : child
      return (
        (srcdoc === null ? '' : textOfMarkup(srcdoc)) + textOf(children, depth)
      )
    }
    return Array.from(node.childNodes, textOfChild).join('')
  }
  return textOf(parser.parseFromString(html, 'text/html'), 0)
}

/** The readings of one file of a build in which a reader may meet a text, by how a text is looked for in them. */
interface FileReadings {
  /** The file as it is written ({@link readingsOf}), where a text is looked for as it is. */
  readonly asIs: readonly string[]
  /**
   * The same on one line, a page's head's `title` and body as the browser holds them (`textContent`, hidden text too),
   * with scripts and without, and the text of the document the browser's parser makes of a page's file, its templates'
   * content, its comments' markup and its frames' `srcdoc` too ({@link parsedTextOf}), each on one line: a text is
   * looked for on one line there.
   */
  readonly onOneLine: readonly string[]
  /**
   * A page's text as the browser lays it out (`innerText`: a line break for a `<br>`, the letters a text-transform
   * makes, nothing hidden), with scripts and without, as the search compares it ({@link asSearched}).
   */
  readonly laidOut: readonly string[]
  /**
   * The rules of a page's style sheets, or of a style sheet file alone, as the browser writes them back
   * ({@link rulesOf}): a text is looked for there as it is and as the browser writes a name (`CSS.escape`).
   */
  readonly rules: readonly string[]
}

/**
 * Reads a file of a build as it is written, including its own relative path in the build (so a file named after a
 * forbidden id is found even when its bytes do not contain that name), as it is and on one line.
 *
 * @param output - The build's folder.
 * @param file - The file's path.
 * @returns Its readings as written, with no reading of the browser.
 */
function writtenReadingsOf(output: string, file: string): FileReadings {
  const relPath = pathOf(output, file)
  const written = [
    relPath,
    `/${relPath}`,
    ...readingsOf(readFileSync(file, 'utf8')),
  ]
  return {
    asIs: written,
    onOneLine: written.map(asOneLine),
    laidOut: [],
    rules: [],
  }
}

/** What the browser gives of a page it has loaded, read on one line. */
interface PageTexts {
  /** The page's text as the browser lays it out, as the search compares it. */
  readonly laidOut: string
  /** Its head's title and its body as the browser holds them, each on one line. */
  readonly content: readonly string[]
  /** The rules of its style sheets as the browser writes them back. */
  readonly rules: readonly string[]
}

/**
 * Loads a page of a build in a page of the browser and reads what the browser gives of it: its laid-out text, its
 * title's and its body's text, and its style sheets' rules.
 *
 * @param page - A page that is given the build's files ({@link serveBuild}), with scripts or without.
 * @param address - The page's address, at the build's origin.
 * @returns What the browser gives of it.
 */
async function pageTextsOf(page: Page, address: string): Promise<PageTexts> {
  await page.goto(address)
  const { laidOut, content } = await page.evaluate(() => ({
    laidOut: document.documentElement.innerText,
    content: [
      document.head.querySelector('title')?.textContent ?? '',
      document.body.textContent,
    ],
  }))
  const { rules } = await page.evaluate(rulesOf, null)
  return {
    laidOut: asSearched(laidOut),
    content: content.map(asOneLine),
    rules,
  }
}

/**
 * Reads one file of a build every way a reader may meet a text in it: as it is written ({@link writtenReadingsOf}),
 * a style sheet file also as the browser parses it alone, and a page also as the browser gives it once it has loaded
 * it with the build's files at the address it visits ({@link visitAddressOf}), as a reader with scripts has it and as
 * one without has it (a `noscript` element's content), and as the browser's parser makes a document of its file
 * ({@link parsedTextOf}), so that a sentence a tag parts, wherever the parser puts it, or one a style sheet writes into
 * the page, is read as the reader reads it.
 *
 * @param scripted - The test's page, which is given the build's files.
 * @param scriptless - A page without scripts, which is given the build's files.
 * @param fileAt - Each address's path in the build, with its file ({@link addressesOf}).
 * @param output - The build's folder.
 * @param file - The file's path.
 * @returns Its readings.
 */
async function readingsOfFile(
  scripted: Page,
  scriptless: Page,
  fileAt: ReadonlyMap<string, string>,
  output: string,
  file: string,
): Promise<FileReadings> {
  const written = writtenReadingsOf(output, file)
  // A style sheet file is read by the browser alone too, for its rules as the browser writes them back
  if (file.endsWith('.css')) {
    const { rules } = await scripted.evaluate(
      rulesOf,
      readFileSync(file, 'utf8'),
    )
    return { ...written, rules }
  }
  // Only a page is shown by the browser; any other file a reader meets as it is written
  if (!file.endsWith('.html')) {
    return written
  }
  const address = visitAddressOf(fileAt, output, file)
  const withScripts = await pageTextsOf(scripted, address)
  const withoutScripts = await pageTextsOf(scriptless, address)
  // Parsed in the page without scripts, where no script of the build's stands in the reading's way
  const parsed = await scriptless.evaluate(parsedTextOf, {
    html: readFileSync(file, 'utf8'),
    markupDepth: MARKUP_DEPTH,
  })
  return {
    asIs: written.asIs,
    onOneLine: [
      ...written.onOneLine,
      ...withScripts.content,
      ...withoutScripts.content,
      asOneLine(parsed),
    ],
    laidOut: [withScripts.laidOut, withoutScripts.laidOut],
    rules: [...withScripts.rules, ...withoutScripts.rules],
  }
}

/**
 * Tells whether one file's readings hold what is looked for ({@link FileReadings}).
 *
 * @param readings - The file's readings.
 * @param needle - What is looked for.
 * @param escaped - A text's name as the browser writes a name (`CSS.escape`), or nothing for a value to stand alone.
 * @returns Whether any reading holds it.
 */
function isFoundIn(
  readings: FileReadings,
  needle: Needle,
  escaped: string | undefined,
): boolean {
  // A reading on one line holds a text with a line break on one line too
  const oneLine = typeof needle === 'string' ? asOneLine(needle) : needle
  return (
    readings.asIs.some((text) => holds(text, needle)) ||
    readings.onOneLine.some((text) => holds(text, oneLine)) ||
    readings.laidOut.some((text) => holds(text, caseless(needle))) ||
    readings.rules.some(
      (text) =>
        holds(text, needle) ||
        (escaped !== undefined && text.includes(escaped)),
    )
  )
}

/**
 * Writes a finding: the file's path in the build with what it carries.
 *
 * @param output - The build's folder.
 * @param file - The file's path.
 * @param needle - What it carries.
 * @returns The finding.
 */
function findingOf(output: string, file: string, needle: Needle): string {
  return `${relative(output, file)}: ${String(needle)}`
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
 * Looks through every file of a build for what must not be in it: each file as it is written, as a browser shows it
 * and as JSON or a script gives it, as it is and on one line; a style sheet file also as the browser parses it alone;
 * each page also as the browser gives it once it has loaded it with the build's files, at the address a host gives it
 * or at its own path where that address gives another file, with scripts and without (its laid-out text whatever the
 * case of its letters, its title's and its body's text, hidden text too), its style sheets' rules as the browser writes
 * them back, where a text is looked for also as the browser writes a name, and the text of the document the browser's
 * parser makes of its file, its templates' content, its comments' markup and its frames' `srcdoc` too, on one line.
 *
 * The production tests call it with what belongs to drafts.
 *
 * @param page - The test's page, which shows the build's pages one after another.
 * @param output - The build's folder.
 * @param needles - What must not be in any file.
 * @returns How many files the build holds, and each finding as the file's path with what it carries.
 *
 * @example
 * ```ts
 * await findInBuild(page, '/project/dist', [whole('drawer--push')]) // => { fileCount: 73, found: [] }
 * await findInBuild(page, '/project/dist', ["the page's layout"]) // => { …, found: ['atlas/…/index.html: …'] } for "page&#39;s"
 * await findInBuild(page, '/project/dist', ['in a drawer anchored']) // => { …, found: ['index.html: …'] } for 'in a<br>drawer…'
 * await findInBuild(page, '/project/dist', [whole('drawer--push')]) // => { …, found: ['index.html: …'] } for 'content:"drawer--\70 ush"'
 * await findInBuild(page, '/project/dist', ['md:data-open:w-[360px]']) // => { …, found: ['_astro/….css: …'] } for 'md\:data-open…'
 * ```
 */
export async function findInBuild(
  page: Page,
  output: string,
  needles: readonly Needle[],
): Promise<{ readonly fileCount: number; readonly found: readonly string[] }> {
  const files = filesOf(output)
  const fileAt = addressesOf(output, files)
  const texts = needles.filter((needle) => typeof needle === 'string')
  const escapedTexts = await page.evaluate(
    (names) => names.map((name) => CSS.escape(name)),
    texts,
  )
  const escapedOf = new Map(
    texts.map((text, index) => [text, escapedTexts[index]]),
  )
  const found = await withScriptlessPage(page, fileAt, async (scriptless) => {
    const findings: string[] = []
    // One file after another: a page shows one document at a time
    for (const file of files) {
      const readings = await readingsOfFile(
        page,
        scriptless,
        fileAt,
        output,
        file,
      )
      findings.push(
        ...needles
          .filter((needle) =>
            isFoundIn(
              readings,
              needle,
              typeof needle === 'string' ? escapedOf.get(needle) : undefined,
            ),
          )
          .map((needle) => findingOf(output, file, needle)),
      )
    }
    return findings
  })
  return { fileCount: files.length, found }
}

/**
 * Scans a selected list of built files by path and written readings for any matching needle.
 *
 * @param output - The build's folder.
 * @param files - Absolute file paths inside `output`.
 * @param needles - Strings or regexes to match.
 * @returns Each matching `path: needle` finding.
 */
function findInFiles(
  output: string,
  files: readonly string[],
  needles: readonly Needle[],
): readonly string[] {
  return files.flatMap((file) => {
    const readings = writtenReadingsOf(output, file)
    return needles
      .filter((needle) => isFoundIn(readings, needle, undefined))
      .map((needle) => findingOf(output, file, needle))
  })
}

/**
 * Looks through the script files of a build alone, each read as it is written, as it is and on one line: a
 * specimen's code ships in a script, and a style sheet that names one of its classes is no code of it.
 *
 * The production tests call it to tell that a build bundles the specimens of the variants it shows.
 *
 * @param output - The build's folder.
 * @param needles - What the scripts must hold.
 * @returns How many scripts the build holds, and each finding as the script's path with what it carries.
 *
 * @example
 * ```ts
 * findInScripts('/project/dist', ['[transform:translateX(var(--drawer-swipe-movement-x))]'])
 * // => { scriptCount: 61, found: ['_astro/Overlay.K2fzR6lv.js: [transform:…]'] }
 * ```
 */
export function findInScripts(
  output: string,
  needles: readonly Needle[],
): { readonly scriptCount: number; readonly found: readonly string[] } {
  const scripts = filesOf(output).filter((file) => file.endsWith('.js'))
  return {
    scriptCount: scripts.length,
    found: findInFiles(output, scripts, needles),
  }
}

/**
 * Scans every file in a build directory on disk (including `sitemap.xml`, `og/`, and `.well-known/` files) by both
 * file path and written readings without opening every page in a browser, for fast leak checks across full builds.
 *
 * A scan of a whole build reads every file in eight readings: the two builds' 12,888 files took 54 to 66 s on CI's
 * runners, twice a test's 30 s (#1061). So a test may scan one part of the build: the files in the order of their paths,
 * dealt out to the parts one by one as the shard reporter deals tests to CI's jobs, so that every part holds files of
 * every kind and each file stands in exactly one part.
 *
 * The production tests call it for each part of the two builds, and for a small build they write.
 *
 * @param output - The build's folder.
 * @param needles - Strings or regexes that must not appear in any file path or content.
 * @param part - Which part of the files to scan: its index from 1, and how many parts there are; every file when it
 * is left out.
 * @returns The count of files scanned and every matching `path: needle` finding.
 *
 * @example
 * ```ts
 * findInBuiltFiles('/project/dist', machineFolderNeedles(process.cwd())) // => { fileCount: 1800, found: [] }
 * findInBuiltFiles('/project/dist', ['leaked'], { index: 2, count: 4 }) // => { fileCount: 450, found: [] }
 * ```
 */
export function findInBuiltFiles(
  output: string,
  needles: readonly Needle[],
  part?: { readonly index: number; readonly count: number },
): { readonly fileCount: number; readonly found: readonly string[] } {
  const files = filesOf(output).toSorted()
  // A part takes every file whose place in the sorted list is dealt to it; a whole scan takes them all
  const scanned =
    part === undefined
      ? files
      : files.filter(
          (_file, place) => shardOfTestAt(place, part.count) === part.index,
        )
  return {
    fileCount: scanned.length,
    found: findInFiles(output, scanned, needles),
  }
}

/**
 * A part of a selector as the browser writes it back (CSSOM, "serialize a selector") in which no class's full stop
 * stands: an escape (a backslash with the character after it, or with up to six hexadecimal digits and the space after
 * them) and a string (an attribute's value, which the browser writes in double quotes, a quote and a backslash in it
 * escaped).
 */
const ESCAPE_OR_STRING = String.raw`\\(?:[\da-fA-F]{1,6} ?|[\s\S])|"(?:\\[\s\S]|[^"\\])*"`

/** A character of a name in a selector (CSS Syntax): a letter, a digit, `_`, `-`, any character beyond ASCII, or an escape's backslash. */
const NAME_CHARACTER = String.raw`[\w\-\\\u0080-\u{10FFFF}]`

/**
 * Tells whether selectors, as the browser writes them back, name a class: its full stop and its name as the browser
 * writes a name (`CSS.escape`), outside every escape and string, followed by the end or by a character that is no
 * part of a name. So `[data-note=".hidden"]`, `.note\.hidden` and `.hidden-row` name no class `hidden`.
 *
 * @param selectors - Selectors as the browser writes them back, one to a line.
 * @param escapedName - The class's name as `CSS.escape` writes it.
 * @returns Whether a selector names the class.
 */
function namesClass(selectors: string, escapedName: string): boolean {
  const parts = new RegExp(
    String.raw`${ESCAPE_OR_STRING}|(\.${RegExp.escape(escapedName)})(?!${NAME_CHARACTER})`,
    'gu',
  )
  return [...selectors.matchAll(parts)].some(([, name]) => name !== undefined)
}

/** A class and its name as the browser writes a name. */
interface EscapedClass {
  readonly name: string
  readonly escaped: string
}

/** What the walk of a build's rules read in one document: a page, or a style sheet file alone. */
interface DocumentRules {
  /** The document's path in the build. */
  readonly path: string
  /** Its style rules' selectors as a reader with scripts gets them, one to a line. */
  readonly selectorsWithScripts: string
  /**
   * Its style rules' selectors as a reader without scripts gets them (a style element in a page's `noscript` too), one
   * to a line; a style sheet file alone gives both readers the same.
   */
  readonly selectorsWithoutScripts: string
  /** How many style rules it holds for a reader with scripts. */
  readonly ruleCount: number
  /** The classes its elements bear with scripts, for a page; none for a style sheet. */
  readonly classes: readonly EscapedClass[]
}

/**
 * Loads a page of a build in a page of the browser and gives the selectors of the style rules the browser parsed of
 * the page's style sheets, its style elements and the sheets it links ({@link rulesOf}).
 *
 * @param page - A page that is given the build's files ({@link serveBuild}), with scripts or without.
 * @param address - The page's address, at the build's origin.
 * @returns The selectors, as the browser writes them back.
 */
async function selectorsAt(
  page: Page,
  address: string,
): Promise<readonly string[]> {
  await page.goto(address)
  const { selectors } = await page.evaluate(rulesOf, null)
  return selectors
}

/**
 * Maps each asked class to the documents that hold a matching rule according to the given document predicate.
 *
 * @param documents - The parsed rules of every page and style sheet in the build.
 * @param asked - The classes with their CSS-escaped names.
 * @param matches - Predicate telling whether a document holds a rule for `escaped`.
 * @returns A map from class name to the paths of documents holding a matching rule.
 */
function ruledMapOf(
  documents: readonly DocumentRules[],
  asked: readonly EscapedClass[],
  matches: (doc: DocumentRules, escaped: string) => boolean,
): Map<string, readonly string[]> {
  return new Map(
    asked
      .map(({ name, escaped }) => ({
        name,
        holders: documents
          .filter((doc) => matches(doc, escaped))
          .map(({ path }) => path),
      }))
      .filter(({ holders }) => holders.length > 0)
      .map(({ name, holders }) => [name, holders]),
  )
}

/**
 * Tells which of some classes a build has a style rule for, from the rules the browser parsed ({@link rulesOf}) of
 * every page of the build, at the address a host gives it or at its own path where that address gives another file
 * ({@link visitAddressOf}), as a reader with scripts gets it and as one without does (a style element in a `noscript`
 * element counts for the second), and of each style sheet file alone, so that a sheet no page links is read too: a
 * class has a rule in `ruled` where a style rule's selector names it ({@link namesClass}) for either reader, and in
 * `ruledWithScripts` only where a reader with scripts gets a rule (excluding `<noscript>`-only rules).
 *
 * @param page - The test's page.
 * @param output - The build's folder.
 * @param classes - The classes.
 * @returns How many style rules the walk read with scripts, a class an element of the build's home page bears that has
 *   a rule among the home page's own (none when it found no such class), each class asked for that has a rule for
 *   either reader (`ruled`), and each class that has a rule with scripts enabled (`ruledWithScripts`).
 *
 * @example
 * ```ts
 * await classRulesIn(page, '/project/dist', ['md:data-open:w-[360px]'])
 * // => { ruleCount: 7239, homeClass: 'bg-background', ruled: Map {}, ruledWithScripts: Map {} }
 * ```
 */
export async function classRulesIn(
  page: Page,
  output: string,
  classes: readonly string[],
): Promise<{
  readonly ruleCount: number
  readonly homeClass: string | undefined
  readonly ruled: ReadonlyMap<string, readonly string[]>
  readonly ruledWithScripts: ReadonlyMap<string, readonly string[]>
}> {
  const files = filesOf(output)
  const fileAt = addressesOf(output, files)
  const pages = await withScriptlessPage(page, fileAt, async (scriptless) => {
    const read: DocumentRules[] = []
    // Every page where it is visited, with its style elements and the sheets it links, for a reader with scripts and
    // for one without, and the classes its elements bear
    // The page tree's fragments (the rows of a closed group) are partials, no page a reader visits
    for (const file of files.filter(
      (path) =>
        path.endsWith('.html') &&
        !pathOf(output, path).startsWith('blume-nav/'),
    )) {
      const address = visitAddressOf(fileAt, output, file)
      const withScripts = await selectorsAt(page, address)
      const borne = await page.evaluate(() =>
        [
          ...new Set(
            Array.from(document.querySelectorAll('[class]'), (element) => [
              ...element.classList,
            ]).flat(),
          ),
        ].map((name) => ({ name, escaped: CSS.escape(name) })),
      )
      const withoutScripts = await selectorsAt(scriptless, address)
      read.push({
        path: pathOf(output, file),
        selectorsWithScripts: withScripts.join('\n'),
        selectorsWithoutScripts: withoutScripts.join('\n'),
        ruleCount: withScripts.length,
        classes: borne,
      })
    }
    return read
  })
  const sheets: DocumentRules[] = []
  // Every style sheet file alone, as a sheet the browser makes of its text, the same for either reader
  for (const file of files.filter((sheet) => sheet.endsWith('.css'))) {
    const { selectors } = await page.evaluate(
      rulesOf,
      readFileSync(file, 'utf8'),
    )
    const selectorsOfSheet = selectors.join('\n')
    sheets.push({
      path: pathOf(output, file),
      selectorsWithScripts: selectorsOfSheet,
      selectorsWithoutScripts: selectorsOfSheet,
      ruleCount: selectors.length,
      classes: [],
    })
  }
  const documents = [...pages, ...sheets]
  const asked = await page.evaluate(
    (names) => names.map((name) => ({ name, escaped: CSS.escape(name) })),
    classes,
  )
  const home = documents.find(({ path }) => path === 'index.html')
  return {
    ruleCount: documents.reduce((count, { ruleCount }) => count + ruleCount, 0),
    // The home page's class counts by a rule of its own document alone, with scripts: none of another page or sheet
    homeClass:
      home === undefined
        ? undefined
        : home.classes.find(({ escaped }) =>
            namesClass(home.selectorsWithScripts, escaped),
          )?.name,
    ruled: ruledMapOf(
      documents,
      asked,
      ({ selectorsWithScripts, selectorsWithoutScripts }, escaped) =>
        namesClass(selectorsWithScripts, escaped) ||
        namesClass(selectorsWithoutScripts, escaped),
    ),
    ruledWithScripts: ruledMapOf(
      documents,
      asked,
      ({ selectorsWithScripts }, escaped) =>
        namesClass(selectorsWithScripts, escaped),
    ),
  }
}
