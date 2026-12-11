import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { join, relative, resolve } from 'node:path'

/** One header a host sends: its name and its value. */
interface HostHeader {
  readonly key: string
  readonly value: string
}

/** One header rule of a Vercel configuration: the addresses it covers, the headers it sends, and its conditions. */
interface VercelHeaderRule {
  readonly source: string
  readonly headers: readonly HostHeader[]
  /** Conditions on the request (a header, a cookie, a query): a rule that has them does not hold for every request. */
  readonly has?: unknown
  readonly missing?: unknown
}

/** A header line of a `_headers` file, with the index of its line. */
interface HeaderLine extends HostHeader {
  readonly line: number
}

/** A `! Name` line of a `_headers` file: the name of the header it detaches, with the index of its line. */
type DetachLine = Pick<HeaderLine, 'key' | 'line'>

/**
 * One rule of a `_headers` file: the path it covers, the index of the path's line, its header lines, and its `! Name`
 * lines, with which Cloudflare takes off a header that earlier rules set.
 */
interface HeadersFileRule {
  readonly path: string
  readonly line: number
  readonly headers: readonly HeaderLine[]
  readonly detaches: readonly DetachLine[]
}

/**
 * What an address pattern of a host file can match, as far as its literal parts tell: every address it matches begins
 * with its literal start and ends with its literal end (empty where the pattern says nothing of an address's end), and
 * a pattern that is literal throughout matches its own text alone.
 */
interface AddressPattern {
  readonly literalStart: string
  readonly literalEnd: string
  readonly isLiteral: boolean
}

/** The folder of the specimen pages: each is `/specimens/<variant-id>`. */
const SPECIMEN_FOLDER = '/specimens/'

/** The address of the specimen pages, as vercel.json writes it. */
const SPECIMEN_SOURCE = `${SPECIMEN_FOLDER}(.*)`

/** The path of the specimen pages, as `_headers` writes it. */
const SPECIMEN_PATH = `${SPECIMEN_FOLDER}*`

/**
 * What follows a variant's id in an address that serves its specimen page: nothing, a slash, or the page's own file,
 * which a host serves at its own address too (the build writes each page as `specimens/<variant-id>/index.html`).
 */
const SPECIMEN_PAGE_ENDS = ['', '/', '/index.html'] as const

/**
 * The characters a variant's id is made of ({@link VARIANT_ID}: lowercase letters, digits and hyphens), as many as it
 * has; the id's own order of them is not followed, so that more addresses are read as specimen pages, never fewer.
 */
const VARIANT_ID_CHARACTERS = /^[a-z0-9-]*$/u

/** An address that serves a specimen page ({@link SPECIMEN_PAGE_ENDS}), with a slash at its end or without. */
const SPECIMEN_PAGE_ADDRESS = /^\/specimens\/[a-z0-9-]+(?:\/index\.html)?\/?$/u

/** What a pattern that cannot be read may match: any address, the reading that fails closed. */
const ANY_ADDRESS: AddressPattern = {
  literalStart: '',
  literalEnd: '',
  isLiteral: false,
}

/** The header that says which pages may frame a page. */
const POLICY_KEY = 'Content-Security-Policy'

/** The directive of {@link POLICY_KEY} that names the pages that may frame a page. */
const FRAME_ANCESTORS = 'frame-ancestors'

/** The one source of {@link FRAME_ANCESTORS} that lets the site itself, and nothing else, frame a page. */
const SELF_SOURCE = "'self'"

/** The source of {@link FRAME_ANCESTORS} that lets any page frame a page, the site's own among them. */
const ANY_SOURCE = '*'

/** The directive of {@link POLICY_KEY} that lets only the site itself frame a page. */
const FRAME_ANCESTORS_SELF = `${FRAME_ANCESTORS} ${SELF_SOURCE}`

/** The header that lets only the site itself frame a page. */
const FRAME_POLICY: HostHeader = {
  key: POLICY_KEY,
  value: FRAME_ANCESTORS_SELF,
}

/**
 * The rule that lets only the site itself frame a specimen page: the stage frames them, and nothing else may (a page
 * of another site would have the reader press inside a specimen it hides).
 */
const SPECIMEN_FRAME_RULE: VercelHeaderRule = {
  source: SPECIMEN_SOURCE,
  headers: [FRAME_POLICY],
}

/** The same rule as `_headers` writes it, the file Netlify and Cloudflare read. */
const SPECIMEN_FRAME_LINES = `${SPECIMEN_PATH}\n  ${POLICY_KEY}: ${FRAME_ANCESTORS_SELF}\n`

/** The address of Astro's content-hashed static bundles, as `vercel.json` writes it. */
const ASTRO_ASSETS_SOURCE = '/_astro/(.*)'

/** The path of Astro's content-hashed static bundles, as `_headers` writes it. */
const ASTRO_ASSETS_PATH = '/_astro/*'

/** The response header that controls browser and CDN caching. */
const CACHE_CONTROL_KEY = 'Cache-Control'

/** Immutable one-year cache directive for content-hashed `/_astro/*` bundles. */
const IMMUTABLE_CACHE_VALUE = 'public, max-age=31536000, immutable'

/** The rule that tells hosts and browsers to cache content-hashed `/_astro/*` bundles for a year. */
const ASTRO_CACHE_RULE: VercelHeaderRule = {
  source: ASTRO_ASSETS_SOURCE,
  headers: [{ key: CACHE_CONTROL_KEY, value: IMMUTABLE_CACHE_VALUE }],
}

/** The same immutable cache rule as `_headers` writes it. */
const ASTRO_CACHE_LINES = `${ASTRO_ASSETS_PATH}\n  ${CACHE_CONTROL_KEY}: ${IMMUTABLE_CACHE_VALUE}\n`

/**
 * A line of `_headers` that starts a rule as Cloudflare reads it (`LINE_IS_PROBABLY_A_PATH` in its parser): a path, or
 * any run of characters without a space before `://`, which takes a header line such as
 * `Access-Control-Allow-Origin:https://example.test` for an address too.
 */
const CLOUDFLARE_PATH_LINE = /^(?:\/|[^\s]+:\/\/)/u

/** A line of `_headers` that starts a rule as Netlify reads it (`isPathLine` in its parser): a line that starts with `/`. */
const NETLIFY_PATH_LINE = /^\//u

/**
 * The ways the hosts read where the rules of `_headers` begin, each a test of a trimmed line: Cloudflare's first, which
 * begins more rules than Netlify's and so gives each rule its shortest reach.
 */
const HEADERS_FILE_READINGS: readonly RegExp[] = [
  CLOUDFLARE_PATH_LINE,
  NETLIFY_PATH_LINE,
]

/** Where one policy of a Content-Security-Policy ends and the next begins: a browser enforces each on its own. */
const POLICY_SEPARATOR = ','

/** Where one directive of a policy ends and the next begins. */
const DIRECTIVE_SEPARATOR = ';'

/** The whitespace between a directive's name and its sources: ASCII alone, so a no-break space is part of a word. */
const ASCII_WHITESPACE = /[\t\n\f\r ]+/u

/**
 * The kinds of the parts of a vercel.json source as path-to-regexp 6.1.0 tells them apart (its `lexer`; Vercel's
 * routing-utils pins that version): a plain character, one a backslash makes literal, a modifier (`?`, `*`, `+`), a
 * brace that opens or closes a group, a parameter's name, and the pattern of a parameter in parentheses.
 */
type SourcePartKind =
  'char' | 'escaped' | 'modifier' | 'open' | 'close' | 'name' | 'pattern'

/** One part of a vercel.json source: its kind, its value, and how many characters of the source it takes. */
interface SourcePart {
  readonly kind: SourcePartKind
  readonly value: string
  readonly length: number
}

/** The characters that are a part of a vercel.json source on their own, each with its kind. */
const ONE_CHARACTER_PARTS: ReadonlyMap<string, SourcePartKind> = new Map([
  ['?', 'modifier'],
  ['*', 'modifier'],
  ['+', 'modifier'],
  ['{', 'open'],
  ['}', 'close'],
])

/** A parameter's name after its colon: path-to-regexp's "word characters". */
const PARAMETER_NAME = /^[0-9A-Za-z_]+/u

/** The characters that, right before a parameter, are its prefix (path-to-regexp's `prefixes`): left out with it. */
const PARAMETER_PREFIXES: ReadonlySet<string> = new Set(['.', '/'])

/** The modifiers by which a parameter, its prefix and its suffix may be left out of an address altogether. */
const OPTIONAL_MODIFIERS: ReadonlySet<string> = new Set(['?', '*'])

/** How far a character takes a pattern in parentheses into its groups, or out of them. */
const PATTERN_DEPTH_CHANGES: ReadonlyMap<string, number> = new Map([
  ['(', 1],
  [')', -1],
])

/**
 * What an address pattern is made of, in order: text that every address it matches has there, or `null` for a part that
 * may match anything, or nothing.
 */
type AddressPiece = string | null

/** A slash at the end of a path, which a host may match or not: the documentation of neither file says. */
const TRAILING_SLASH = /\/$/u

/**
 * The keys of a Vercel configuration that can give a page other headers in ways these checks do not read, each with
 * why. A route's `src` is a regular expression, a route can set or take off a header, and Vercel's documentation does
 * not say in which order routes and `headers` rules apply; a proxy runs code; and a rewrite serves a page at an address
 * of its own, whose header rules are the ones a host applies. So a configuration that holds any of them is judged as
 * none that these checks have read: it fails, the reading that fails closed.
 */
const UNREAD_KEYS: ReadonlyMap<string, string> = new Map([
  [
    'routes',
    'a route matches by a regular expression and can set or take off any header',
  ],
  [
    'proxy',
    'it runs Routing Middleware, code that can answer a request with any header',
  ],
  [
    'rewrites',
    'a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for',
  ],
])

/**
 * The keys of {@link UNREAD_KEYS} that hold a list, of routes or of rewrites: an empty one holds nothing and gives a
 * host nothing. A proxy is no list, so a `proxy` of any value counts, an empty list too.
 */
const UNREAD_LISTS: ReadonlySet<string> = new Set(['routes', 'rewrites'])

/**
 * The files and folders at the root of a project a host deploys through which the host can rewrite an address, or
 * answer a request with code, which these checks do not read:
 * - Netlify's configuration (`netlify.toml`), the folder of its functions and edge functions (`netlify/`), and the
 *   folder of its Frameworks API (`.netlify/v1`), whose `config.json` "specifies redirect and rewrite rules" and whose
 *   folders hold functions and edge functions (Netlify's "Frameworks API" page).
 * - The folder of Cloudflare Pages' Functions (`functions/`), and Wrangler's configuration of a Cloudflare Worker or of
 *   a Pages project (`wrangler.toml`, `wrangler.json`, `wrangler.jsonc`: Wrangler's "Configuration" page, and the page
 *   on configuring Pages with Wrangler). A Worker named there answers what no static file matches, and every request
 *   it is set to run first for (`assets.run_worker_first`: the "Worker script" routing page of Workers' static
 *   assets), and `_headers` is "not applied to responses generated by your Worker code" (their "Headers" page).
 * - Vercel's configuration written as code (`vercel.ts` and its kin) and its Routing Middleware, at the root or under
 *   `src/`.
 *
 * It holds the ways these hosts' documentation describes today, and a new way needs its name added: it is a list, not
 * a proof. No list in a repository reaches a setting made in a host's own dashboard, nor a `.vercel/output` written by
 * hand (Vercel's own build, `vercel build`, writes that folder from the project and the `vercel.json` these checks
 * read), so a first deploy needs one look at what a specimen page's address answers.
 */
const HOST_REWRITE_FILES = [
  'netlify.toml',
  '.netlify/v1',
  'netlify',
  'functions',
  'wrangler.toml',
  'wrangler.json',
  'wrangler.jsonc',
  'vercel.ts',
  'vercel.mts',
  'vercel.js',
  'vercel.mjs',
  'vercel.cjs',
  'middleware.ts',
  'middleware.js',
  'middleware.mjs',
  'src/middleware.ts',
  'src/middleware.js',
  'src/middleware.mjs',
] as const

/**
 * The files that only a build's output has through which a host can rewrite an address, which these checks do not
 * read: the `_worker.js` that Cloudflare Pages runs in front of every request (a file, or a folder of modules), and the
 * `_routes.json` that says which requests its Functions take. Like {@link HOST_REWRITE_FILES}, it names the ways the
 * hosts document today, and a new way needs its name added: it is a list, not a proof.
 */
const OUTPUT_REWRITE_FILES = ['_worker.js', '_routes.json'] as const

/** A folder a host may deploy: the checkout's root, or a build's output (`dist/`), deployed as a project of its own. */
type DeployedFolder = 'checkout' | 'output'

/**
 * The names to look for in each folder a host may deploy: at the checkout's root {@link HOST_REWRITE_FILES}, and in a
 * build's output the same names and {@link OUTPUT_REWRITE_FILES} beside them.
 */
const REWRITE_FILES_BY_FOLDER: Readonly<
  Record<DeployedFolder, readonly string[]>
> = {
  checkout: HOST_REWRITE_FILES,
  output: [...HOST_REWRITE_FILES, ...OUTPUT_REWRITE_FILES],
}

/**
 * A splat, or a placeholder with the rest of its segment, in a `_headers` path: Cloudflare ends a placeholder's name at
 * its first character other than a letter, a digit or `_`, and Netlify's documentation does not say where it ends.
 */
const HEADERS_PATH_VARIABLE = /\*|:[a-z][^/]*/giu

/**
 * The status of a `_redirects` rule that sends the browser on to its destination, as these checks read it: a redirect's
 * code, with Netlify's `!` (which forces it) or without.
 */
const REDIRECT_STATUS = /^(?:301|302|303|307|308)!?$/u

/**
 * A word of a `_redirects` line that a host may read as a number, and so as the rule's status: Netlify reads it with
 * `parseInt` (`200abc`, `+200` and `0xc8` are 200) and Cloudflare with `Number` (`0200`, `2e2` and `.2e3` are 200).
 */
const NUMBER_WORD = /^[+-]?\.?\d/u

/** The whitespace between the words of a `_redirects` line, as both hosts split it (`\s`: a no-break space too). */
const REDIRECTS_WHITESPACE = /\s+/u

/** The scheme and host of a full address in `_headers`, which Cloudflare matches as a path on that host. */
const FULL_ADDRESS_START = /^[^\s/]+:\/\/[^/]*/u

/**
 * Tells whether a header is a Content-Security-Policy, whatever the case of its name: hosts and browsers read a
 * header's name in any case.
 *
 * @param header - The header, or the name a `! Name` line detaches.
 * @returns Whether it is a policy.
 */
function isPolicy({ key }: Pick<HostHeader, 'key'>): boolean {
  return key.toLowerCase() === POLICY_KEY.toLowerCase()
}

/**
 * Splits a directive into its words, its name first and then its sources.
 *
 * @param directive - One directive of a policy.
 * @returns Its words, without the whitespace around them.
 */
function wordsOf(directive: string): string[] {
  return directive.split(ASCII_WHITESPACE).filter((word) => word !== '')
}

/**
 * Tells whether a directive is a `frame-ancestors`, whatever the case of its name.
 *
 * @param directive - One directive of a policy.
 * @returns Whether it names the pages that may frame the page.
 */
function isFrameAncestors(directive: string): boolean {
  return wordsOf(directive)[0]?.toLowerCase() === FRAME_ANCESTORS
}

/**
 * Reads the sources of the `frame-ancestors` a browser applies in one policy: the first, since a browser ignores a
 * directive written again in the same policy (CSP Level 3, "parse a serialized CSP").
 *
 * @param policy - One policy of a Content-Security-Policy.
 * @returns Its sources in lower case, or nothing when the policy has none and so sets no bound on who frames the page.
 */
function framingSourcesOf(policy: string): string[] | null {
  const directive = policy.split(DIRECTIVE_SEPARATOR).find(isFrameAncestors)
  // A policy without the directive lets any page frame the page
  return directive === undefined
    ? null
    : wordsOf(directive)
        .slice(1)
        .map((source) => source.toLowerCase())
}

/**
 * Tells whether the sources of one policy's `frame-ancestors` let the site in: `'self'`, or `*`, which lets in any page.
 * A host name or a scheme is never read as letting the site in, though it may name it: the reading that fails closed.
 *
 * @param sources - The sources, in lower case ({@link framingSourcesOf}).
 * @returns Whether the site may frame the page by them.
 */
function letsTheSiteIn(sources: readonly string[]): boolean {
  return sources.includes(SELF_SOURCE) || sources.includes(ANY_SOURCE)
}

/**
 * Tells whether a header lets only the site itself frame the page, as a browser reads it: a Content-Security-Policy
 * whose comma-separated policies are each enforced on their own, so that a page may frame it only where every policy
 * that binds framing lets it. So each of those lets the site in ({@link letsTheSiteIn}: `'self'` or `*`, spaces and case
 * aside), and one of them lets nothing else in (`'self'` alone): their intersection is the site. Two policies that each
 * let in another site beside it (`'self' https://a.example`, `'self' https://b.example`) are not read for the sites they
 * share, whose sources can name one site in two ways: the reading that fails closed.
 *
 * @param header - The header.
 * @returns Whether it lets only the site frame the page.
 */
function letsOnlyTheSiteFrame(header: HostHeader): boolean {
  const bounds = header.value
    .split(POLICY_SEPARATOR)
    .map(framingSourcesOf)
    .filter((sources) => sources !== null)
  return (
    isPolicy(header) &&
    bounds.every(letsTheSiteIn) &&
    bounds.some((sources) => sources.every((source) => source === SELF_SOURCE))
  )
}

/**
 * Tells whether a header is a policy that lets other pages frame the page, or none, or any page at all: one a specimen
 * page must not get.
 *
 * @param header - The header.
 * @returns Whether it is a policy that does not let the site alone frame the page.
 */
function isOtherFramingPolicy(header: HostHeader): boolean {
  return isPolicy(header) && !letsOnlyTheSiteFrame(header)
}

/**
 * Gives one policy whose `frame-ancestors`, the one a browser applies, is `'self'` alone: the first keeps its place and
 * its indent, and a later one, which a browser would ignore, goes. A policy without one stays as it was.
 *
 * @param policy - One policy of a Content-Security-Policy.
 * @returns The policy, its other directives as they were.
 */
function withOwnFrameAncestorsSelf(policy: string): string {
  const directives = policy.split(DIRECTIVE_SEPARATOR)
  const first = directives.findIndex(isFrameAncestors)
  return directives
    .flatMap((directive, index) => {
      // Every other directive stays as it was
      if (!isFrameAncestors(directive)) {
        return [directive]
      }
      const indent = directive.slice(
        0,
        directive.length - directive.trimStart().length,
      )
      // The first frame-ancestors gets the site alone in its own place; a later one is dropped
      return index === first ? [`${indent}${FRAME_ANCESTORS_SELF}`] : []
    })
    .join(DIRECTIVE_SEPARATOR)
}

/**
 * Gives a policy that lets only the site itself frame the page: each of its comma-separated policies with a
 * `frame-ancestors` gets `'self'` alone there ({@link withOwnFrameAncestorsSelf}), and a value whose policies have
 * none gets the directive at its end.
 *
 * @param value - The value of a Content-Security-Policy that does not let the site alone frame the page.
 * @returns The value that does, its other directives as they were.
 *
 * @example
 * ```ts
 * policyWithFrameAncestorsSelf("default-src 'self'") // => "default-src 'self'; frame-ancestors 'self'"
 * policyWithFrameAncestorsSelf("frame-ancestors 'none'; frame-ancestors 'self'") // => "frame-ancestors 'self'"
 * ```
 */
function policyWithFrameAncestorsSelf(value: string): string {
  const policies = value.split(POLICY_SEPARATOR)
  // A policy with a frame-ancestors of its own binds framing: each such one gets the site alone
  if (policies.some((policy) => framingSourcesOf(policy) !== null)) {
    return policies.map(withOwnFrameAncestorsSelf).join(POLICY_SEPARATOR)
  }
  return `${value.replace(/[\s;]+$/u, '')}; ${FRAME_ANCESTORS_SELF}`
}

/**
 * Gives a header that lets only the site itself frame the page, when it is a policy that does not
 * ({@link policyWithFrameAncestorsSelf}); any other header stays as it was.
 *
 * @param header - The header.
 * @returns The header.
 */
function headerLettingOnlyTheSiteFrame(header: HostHeader): HostHeader {
  // Only a policy that lets other pages frame the page, or none, changes
  return isOtherFramingPolicy(header)
    ? { ...header, value: policyWithFrameAncestorsSelf(header.value) }
    : header
}

/**
 * Reads a backslash of a vercel.json source and the character it makes literal.
 *
 * @param source - The source.
 * @param index - Where the backslash stands.
 * @returns The part.
 * @throws When the backslash ends the source: path-to-regexp reads it as nothing, and these checks do not read it.
 */
function escapedPartAt(source: string, index: number): SourcePart {
  const character = source.charAt(index + 1)
  // A backslash with nothing after it makes nothing literal
  if (character === '') {
    throw new Error(`${source} ends with a backslash.`)
  }
  return { kind: 'escaped', value: character, length: 2 }
}

/**
 * Reads a parameter's name of a vercel.json source, with its colon.
 *
 * @param source - The source.
 * @param index - Where the colon stands.
 * @returns The part.
 * @throws When no name follows the colon, which path-to-regexp refuses.
 */
function namePartAt(source: string, index: number): SourcePart {
  const [name] = PARAMETER_NAME.exec(source.slice(index + 1)) ?? []
  // A colon without a name is no parameter
  if (name === undefined) {
    throw new Error(`${source} has a colon without a name.`)
  }
  return { kind: 'name', value: name, length: name.length + 1 }
}

/**
 * Reads a parameter's pattern of a vercel.json source, in its parentheses, as path-to-regexp does: up to the parenthesis
 * that closes it, a backslash taking the next character with it, and with groups inside that capture nothing (`(?:`).
 *
 * @param source - The source.
 * @param index - Where the opening parenthesis stands.
 * @returns The part.
 * @throws When the pattern opens with `?`, holds a capturing group, is never closed or is empty, which path-to-regexp
 * refuses.
 */
function patternPartAt(source: string, index: number): SourcePart {
  // A pattern may not open with a question mark
  if (source.charAt(index + 1) === '?') {
    throw new Error(`${source} has a pattern that opens with "?".`)
  }
  let depth = 1
  let end = index + 1
  // Each character up to the parenthesis that closes the pattern
  while (end < source.length && depth > 0) {
    const character = source.charAt(end)
    // A group inside the pattern must capture nothing
    if (character === '(' && source.charAt(end + 1) !== '?') {
      throw new Error(`${source} has a capturing group inside a pattern.`)
    }
    depth += PATTERN_DEPTH_CHANGES.get(character) ?? 0
    // A backslash makes the next character literal, a parenthesis too
    end += character === '\\' ? 2 : 1
  }
  // A pattern never closed, or with nothing inside, is no pattern
  if (depth > 0 || end === index + 2) {
    throw new Error(`${source} has a pattern that is empty or never closed.`)
  }
  return {
    kind: 'pattern',
    value: source.slice(index + 1, end - 1),
    length: end - index,
  }
}

/** The readers of the parts of a vercel.json source that run on past their first character, by that character. */
const LONGER_PART_READERS: ReadonlyMap<
  string,
  (source: string, index: number) => SourcePart
> = new Map([
  ['\\', escapedPartAt],
  [':', namePartAt],
  ['(', patternPartAt],
])

/**
 * Splits a vercel.json source into its parts, as path-to-regexp 6.1.0's lexer does.
 *
 * @param source - The source.
 * @returns Its parts, in order.
 * @throws When a part is none that path-to-regexp reads ({@link namePartAt}, {@link patternPartAt},
 * {@link escapedPartAt}).
 */
function sourcePartsOf(source: string): SourcePart[] {
  const parts: SourcePart[] = []
  let index = 0
  // Each part in its turn, read from the character it starts with
  while (index < source.length) {
    const character = source.charAt(index)
    const part = LONGER_PART_READERS.get(character)?.(source, index) ?? {
      kind: ONE_CHARACTER_PARTS.get(character) ?? 'char',
      value: character,
      length: 1,
    }
    parts.push(part)
    index += part.length
  }
  return parts
}

/** A reading of a source's parts, first to last, that takes each part once (path-to-regexp's `tryConsume`). */
interface PartsReading {
  /** Whether a part is left to take. */
  readonly hasMore: () => boolean
  /** Takes the next part when it is of the kind asked for, giving its value, and gives nothing otherwise. */
  readonly take: (kind: SourcePartKind) => string | undefined
}

/**
 * Starts a reading of a source's parts.
 *
 * @param parts - The parts ({@link sourcePartsOf}).
 * @returns The reading, at the first part.
 */
function readingOf(parts: readonly SourcePart[]): PartsReading {
  let index = 0
  return {
    hasMore: () => index < parts.length,
    take: (kind) => {
      const part = parts[index]
      // Only a part of the kind asked for is taken
      if (part?.kind !== kind) {
        return undefined
      }
      index += 1
      return part.value
    },
  }
}

/**
 * Takes the plain and escaped characters that come next, as text (path-to-regexp's `consumeText`).
 *
 * @param reading - The reading.
 * @returns Their text, empty when none comes.
 */
function textOf(reading: PartsReading): string {
  let text = ''
  let character = reading.take('char') ?? reading.take('escaped')
  // As many as follow one another
  while (character !== undefined) {
    text += character
    character = reading.take('char') ?? reading.take('escaped')
  }
  return text
}

/**
 * Gives what a parameter or a group of a vercel.json source adds to an address ({@link AddressPiece}), as path-to-regexp
 * 6.1.0 turns it into a regular expression: nothing certain when its modifier lets it be left out with its prefix and
 * its suffix (`?`, `*`: "The prefix is also optional", its documentation says); else its prefix and its suffix around
 * what its pattern matches (no modifier, or `+`), or, for a group without a pattern, its text once (no modifier) or at
 * least once (`+`).
 *
 * @param prefix - Its prefix: a slash or a dot before a parameter, or the text a group opens with.
 * @param suffix - Its suffix: the text a group closes with.
 * @param hasPattern - Whether it matches a pattern: a parameter, or a group with a name or a pattern.
 * @param modifier - Its modifier, or nothing.
 * @returns Its pieces.
 */
function parameterPieces(
  prefix: string,
  suffix: string,
  hasPattern: boolean,
  modifier: string,
): AddressPiece[] {
  // Left out altogether, with its prefix and its suffix
  if (OPTIONAL_MODIFIERS.has(modifier)) {
    return [null]
  }
  // What its pattern matches stands between its prefix and its suffix
  if (hasPattern) {
    return [prefix, null, suffix]
  }
  return modifier === '' ? [prefix + suffix] : [prefix + suffix, null]
}

/**
 * Gives what a parameter adds to an address with the character read right before it: a slash or a dot is its prefix,
 * left out with it, and any other character stands before it as itself.
 *
 * @param character - The plain character right before the parameter, if any.
 * @param modifier - The parameter's modifier, or nothing.
 * @returns The pieces.
 */
function parameterAfter(
  character: string | undefined,
  modifier: string,
): AddressPiece[] {
  // A slash or a dot is the parameter's prefix
  if (character !== undefined && PARAMETER_PREFIXES.has(character)) {
    return parameterPieces(character, '', true, modifier)
  }
  return [character ?? '', ...parameterPieces('', '', true, modifier)]
}

/**
 * Gives what a group in braces adds to an address: the text it opens with, its parameter if any, and the text it
 * closes with ({@link parameterPieces}).
 *
 * @param reading - The reading, right after the opening brace.
 * @returns The pieces.
 * @throws When the group is never closed.
 */
function groupPiecesOf(reading: PartsReading): AddressPiece[] {
  const opening = textOf(reading)
  const hasParameter = [reading.take('name'), reading.take('pattern')].some(
    (part) => part !== undefined,
  )
  const closing = textOf(reading)
  // A group must close where its text ends
  if (reading.take('close') === undefined) {
    throw new Error('A group in braces is not closed after its text.')
  }
  return parameterPieces(
    opening,
    closing,
    hasParameter,
    reading.take('modifier') ?? '',
  )
}

/**
 * Takes one step of path-to-regexp 6.1.0's parser: a parameter with the character before it, a character, or a group.
 *
 * @param reading - The reading.
 * @returns What the step adds to an address.
 * @throws When the next part starts none of them: a modifier after no parameter, or a closing brace alone.
 */
function nextPieces(reading: PartsReading): AddressPiece[] {
  const character = reading.take('char')
  const name = reading.take('name')
  const pattern = reading.take('pattern')
  // A parameter, named or a bare pattern
  if (name !== undefined || pattern !== undefined) {
    return parameterAfter(character, reading.take('modifier') ?? '')
  }
  const text = character ?? reading.take('escaped')
  // A character, as itself
  if (text !== undefined) {
    return [text]
  }
  // A group in braces
  if (reading.take('open') !== undefined) {
    return groupPiecesOf(reading)
  }
  throw new Error('A modifier or a closing brace stands after no parameter.')
}

/**
 * Gives the pattern of an address its pieces make ({@link AddressPiece}): the text before the first piece that may be
 * anything, and the text after the last; one made of text throughout is that one address.
 *
 * @param pieces - The pieces, in order.
 * @returns The pattern.
 */
function patternOfPieces(pieces: readonly AddressPiece[]): AddressPattern {
  const firstOpen = pieces.indexOf(null)
  // Text throughout is one address
  if (firstOpen === -1) {
    const literal = pieces.join('')
    return { literalStart: literal, literalEnd: literal, isLiteral: true }
  }
  return {
    literalStart: pieces.slice(0, firstOpen).join(''),
    literalEnd: pieces.slice(pieces.lastIndexOf(null) + 1).join(''),
    isLiteral: false,
  }
}

/**
 * Reads a vercel.json source as an {@link AddressPattern}, as Vercel matches it: by path-to-regexp 6.1.0, which its
 * routing-utils pins and calls with `strict` and `sensitive` (so in its own case, as Vercel's documentation says of
 * `source`) and the delimiter `/`. Every address it matches begins with the text before its first part that may be
 * anything, or left out, and ends with the text after its last; a parameter left out takes its prefix with it, so
 * `/report.:format?` begins with `/report`, not `/report.`. A source path-to-regexp does not read is read as one that
 * may match any address, the reading that fails closed.
 *
 * @param source - The source.
 * @returns What it can match.
 */
function vercelAddressPattern(source: string): AddressPattern {
  try {
    const reading = readingOf(sourcePartsOf(source))
    const pieces: AddressPiece[] = []
    // Each step of the parser, to the end of the source
    while (reading.hasMore()) {
      pieces.push(...nextPieces(reading))
    }
    return patternOfPieces(pieces)
  } catch {
    // A source path-to-regexp does not read may match any address
    return ANY_ADDRESS
  }
}

/**
 * Reads a `_headers` path as an {@link AddressPattern}: the path of a full address (whose host may be the site's), its
 * text before its first splat or placeholder and after its last. Cloudflare matches a whole path, a splat as any
 * characters and a placeholder as one segment (its rules engine wraps each rule in `^` and `$`), and Netlify's
 * documentation says a splat "can be used at any place inside of a path segment to match any character", so a path ends
 * with the text after its last splat. A placeholder takes the rest of its segment with it, since Netlify's
 * documentation does not say where its name ends. Neither host's documentation says whether case counts in a path, so
 * the path is read in lower case: the reading that fails closed, by which more rules may match a specimen page.
 *
 * @param path - The path of a rule.
 * @returns What it can match.
 */
function headersFileAddressPattern(path: string): AddressPattern {
  const ownPath = path.replace(FULL_ADDRESS_START, '').toLowerCase()
  const variables = [...ownPath.matchAll(HEADERS_PATH_VARIABLE)]
  const [first] = variables
  const last = variables.at(-1)
  // A path without a splat or a placeholder is the one address it names
  return first === undefined || last === undefined
    ? { literalStart: ownPath, literalEnd: ownPath, isLiteral: true }
    : {
        literalStart: ownPath.slice(0, first.index),
        literalEnd: ownPath.slice(last.index + last[0].length),
        isLiteral: false,
      }
}

/**
 * Gives a path, or a literal end of one, without the slash at its end that a host may match or not.
 *
 * @param text - The path or the literal end.
 * @returns The text without a slash at its end.
 */
function withoutTrailingSlash(text: string): string {
  return text.replace(TRAILING_SLASH, '')
}

/**
 * Tells whether either of two texts begins the other: two addresses that begin with them can then be one.
 *
 * @param first - One literal start.
 * @param second - The other.
 * @returns Whether one begins the other.
 */
function oneBeginsTheOther(first: string, second: string): boolean {
  return first.startsWith(second) || second.startsWith(first)
}

/**
 * Tells whether either of two literal ends ends the other, a slash at their ends aside: two addresses that end with
 * them can then be one.
 *
 * @param first - One literal end.
 * @param second - The other.
 * @returns Whether one ends the other.
 */
function oneEndsTheOther(first: string, second: string): boolean {
  const [one, other] = [
    withoutTrailingSlash(first),
    withoutTrailingSlash(second),
  ]
  return one.endsWith(other) || other.endsWith(one)
}

/**
 * Tells whether two address patterns may match an address in common, as far as their literal parts tell: a literal
 * pattern matches its own text alone, and any other only what begins with its literal start and ends with its literal
 * end. What comes between is not followed at all, and a slash at the end of a path counts for nothing (no host's
 * documentation says whether a pattern matches a path with one more), so two patterns count as meeting unless their
 * literal parts tell they cannot: the reading that fails closed.
 *
 * @param first - One pattern.
 * @param second - The other.
 * @returns Whether an address may match both.
 */
function mayMatchOneAddress(
  first: AddressPattern,
  second: AddressPattern,
): boolean {
  // Two literal patterns are two addresses, a slash at their ends aside
  if (first.isLiteral && second.isLiteral) {
    return (
      withoutTrailingSlash(first.literalStart) ===
      withoutTrailingSlash(second.literalStart)
    )
  }
  // A literal pattern is one address, which the other may match when it begins and ends as the other's literal parts
  if (first.isLiteral || second.isLiteral) {
    const [literal, open] = first.isLiteral ? [first, second] : [second, first]
    return (
      `${literal.literalStart}/`.startsWith(open.literalStart) &&
      withoutTrailingSlash(literal.literalStart).endsWith(
        withoutTrailingSlash(open.literalEnd),
      )
    )
  }
  // Two open patterns meet where one literal start begins the other and one literal end ends the other
  return (
    oneBeginsTheOther(first.literalStart, second.literalStart) &&
    oneEndsTheOther(first.literalEnd, second.literalEnd)
  )
}

/**
 * Tells whether two vercel.json sources may match one address ({@link mayMatchOneAddress}): two rules whose sources
 * cannot never meet, in whatever order they stand.
 *
 * The production tests call it to compare the order of the rules of the two vercel.json files.
 *
 * @param first - One source.
 * @param second - The other.
 * @returns Whether an address may match both.
 *
 * @example
 * ```ts
 * vercelSourcesMayMatchOneAddress('/(.*)', '/blog/:slug') // => true
 * vercelSourcesMayMatchOneAddress('/blume-assets/(.*).svg', '/specimens/(.*)') // => false
 * vercelSourcesMayMatchOneAddress('/(.*).md', '/(.*).txt') // => false
 * vercelSourcesMayMatchOneAddress('/report.:format?', '/report') // => true
 * ```
 */
export function vercelSourcesMayMatchOneAddress(
  first: string,
  second: string,
): boolean {
  return mayMatchOneAddress(
    vercelAddressPattern(first),
    vercelAddressPattern(second),
  )
}

/**
 * Lists the variant ids worth trying for an address of a specimen page that begins with a pattern's literal start and
 * ends with its literal end, `pageEnd` after the id: one long enough to keep the start and the end apart, made of what
 * they ask of its first and last characters; and each id that ends where the start runs on past it into `pageEnd`, or
 * begins where the end runs back past it into the folder. Any id that fits begins and ends as one of these, so none
 * fits when none of these does.
 *
 * @param start - The pattern's literal start.
 * @param end - The pattern's literal end.
 * @param pageEnd - What follows the id ({@link SPECIMEN_PAGE_ENDS}).
 * @returns The ids, which may be no ids at all: each is tried in full.
 */
function specimenIdsToTry(
  start: string,
  end: string,
  pageEnd: string,
): string[] {
  const afterFolder = start.slice(SPECIMEN_FOLDER.length)
  const beforePageEnd = end.slice(0, Math.max(0, end.length - pageEnd.length))
  const runningIntoPageEnd = Array.from(
    { length: Math.min(afterFolder.length, pageEnd.length) },
    (_, cut) => afterFolder.slice(0, afterFolder.length - cut - 1),
  )
  const runningIntoFolder = Array.from(
    { length: Math.min(beforePageEnd.length, SPECIMEN_FOLDER.length) },
    (_, cut) => beforePageEnd.slice(cut + 1),
  )
  return [
    `${afterFolder}${'a'.repeat(start.length + end.length + 1)}${beforePageEnd}`,
    ...runningIntoPageEnd,
    ...runningIntoFolder,
  ]
}

/**
 * Tells whether an address of a specimen page, with the variant id given and `pageEnd` after it, begins with a pattern's
 * literal start and ends with its literal end, both whole and apart.
 *
 * @param id - The variant id, which must be made of a variant id's characters ({@link VARIANT_ID_CHARACTERS}).
 * @param pageEnd - What follows the id.
 * @param start - The pattern's literal start.
 * @param end - The pattern's literal end.
 * @returns Whether the pattern may match that address.
 */
function specimenPageFits(
  id: string,
  pageEnd: string,
  start: string,
  end: string,
): boolean {
  const address = `${SPECIMEN_FOLDER}${id}${pageEnd}`
  return (
    id !== '' &&
    VARIANT_ID_CHARACTERS.test(id) &&
    address.length >= start.length + end.length &&
    address.startsWith(start) &&
    address.endsWith(end)
  )
}

/**
 * Tells whether a pattern may match an address that serves a specimen page: `/specimens/<variant-id>`, then one of
 * {@link SPECIMEN_PAGE_ENDS}. A literal pattern must be such an address; any other must begin with its literal start
 * and end with its literal end (a slash at its end aside) in such an address. Ids are read as any run of their
 * characters and what lies between the literal parts as anything, so more patterns may match than do, never fewer: a
 * rule for `/(.*).svg` cannot reach a specimen page, one for `/(.*).html` can (`/specimens/<variant-id>/index.html`).
 * A rule of a pattern that may match one counts for what a specimen page gets.
 *
 * @param pattern - The pattern of a rule.
 * @returns Whether it may match a specimen page.
 */
function mayMatchSpecimenPage(pattern: AddressPattern): boolean {
  // A literal pattern is one address
  if (pattern.isLiteral) {
    return SPECIMEN_PAGE_ADDRESS.test(pattern.literalStart)
  }
  const start = pattern.literalStart
  return [pattern.literalEnd, withoutTrailingSlash(pattern.literalEnd)].some(
    (end) =>
      SPECIMEN_PAGE_ENDS.some((pageEnd) =>
        specimenIdsToTry(start, end, pageEnd).some((id) =>
          specimenPageFits(id, pageEnd, start, end),
        ),
      ),
  )
}

/**
 * Tells whether a pattern matches nothing but the specimen pages, so that a policy of its rule can change without the
 * framing of any other page changing.
 *
 * @param pattern - The pattern of a rule.
 * @returns Whether every address it matches is in the specimen pages' folder.
 */
function matchesSpecimenPagesAlone(pattern: AddressPattern): boolean {
  return pattern.literalStart.startsWith(SPECIMEN_FOLDER)
}

/**
 * Says why a host file cannot be given the specimen pages' rule: a rule of it that covers other pages besides them
 * sends them a policy that does not let the site alone frame them, as these checks read it ({@link letsOnlyTheSiteFrame}),
 * which a host name or a scheme never satisfies. Changing that policy would change those other pages, and a later rule
 * of the specimen pages' own would not be enough, so the build fails instead.
 *
 * @param file - The host file.
 * @param address - The address of the rule.
 * @returns The error.
 */
function framingConflict(file: string, address: string): Error {
  return new Error(
    `${file}: the rule for ${address} covers the specimen pages beside other pages, and its Content-Security-Policy does not let the site alone frame them: each policy of it with a frame-ancestors must let the site in, by 'self' or * (these checks do not read a host name or a scheme as the site), and one of them must let in 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off ${SPECIMEN_FOLDER}.`,
  )
}

/**
 * Tells whether a rule of a Vercel configuration holds for every request to the specimen pages: their source, and no
 * condition on the request.
 *
 * @param rule - The rule.
 * @returns Whether it is such a rule.
 */
function coversSpecimenPages(rule: VercelHeaderRule): boolean {
  return (
    rule.source === SPECIMEN_SOURCE &&
    rule.has === undefined &&
    rule.missing === undefined
  )
}

/**
 * Tells whether a key of a Vercel configuration holds anything: one left out gives a host nothing, and so does an empty
 * list of a key that holds a list ({@link UNREAD_LISTS}). Any other value holds something, an empty list of another key
 * too.
 *
 * @param key - The key.
 * @param value - The key's value.
 * @returns Whether it holds anything.
 */
function holdsAnything(key: string, value: unknown): boolean {
  return (
    value !== undefined &&
    !(UNREAD_LISTS.has(key) && Array.isArray(value) && value.length === 0)
  )
}

/**
 * Reads the header rules of a Vercel configuration, which must hold none of {@link UNREAD_KEYS}: no route, no rewrite,
 * and no `proxy` of any value ({@link holdsAnything}: only an empty list of routes or of rewrites holds nothing).
 * Vercel matches a `headers` rule against "each incoming pathname", as its documentation says of `source`, so a rewrite
 * that serves a specimen page at another address gives it that address's headers; these checks do not read where a
 * rewrite leads, and refuse every one.
 *
 * @param config - The configuration's text.
 * @returns The configuration, and its header rules (none when it has no `headers`).
 * @throws When the configuration holds `routes`, `proxy` or `rewrites`, naming what it holds: these checks do not read
 * them.
 */
function vercelHeaderRules(config: string): {
  readonly parsed: Readonly<Record<string, unknown>>
  readonly rules: readonly VercelHeaderRule[]
} {
  const parsed: {
    readonly [key: string]: unknown
    readonly headers?: readonly VercelHeaderRule[]
  } = JSON.parse(config)
  const unread = [...UNREAD_KEYS].filter(([key]) =>
    holdsAnything(key, parsed[key]),
  )
  // A configuration with what these checks do not read is never taken for one they have read
  if (unread.length > 0) {
    throw new Error(
      `vercel.json has ${unread.map(([key, why]) => `${key} (${why})`).join(' and ')}, which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.`,
    )
  }
  return { parsed, rules: parsed.headers ?? [] }
}

/**
 * Lists the rules of a Vercel configuration that may send a specimen page a header: each whose source may match one
 * ({@link mayMatchSpecimenPage}), with a condition on the request or without.
 *
 * @param rules - The configuration's header rules.
 * @returns Those rules, in their order.
 */
function vercelRulesForSpecimenPages(
  rules: readonly VercelHeaderRule[],
): VercelHeaderRule[] {
  return rules.filter((rule) =>
    mayMatchSpecimenPage(vercelAddressPattern(rule.source)),
  )
}

/**
 * Tells whether a Vercel configuration lets only the site itself frame a specimen page. Vercel applies every
 * `headers` rule whose source matches, in the list's order, and its documentation does not say which value a page gets
 * when two of them set one header (the first, the last, or both). So the reading that fails closed: a rule for every
 * specimen page, with no condition on the request, sends a Content-Security-Policy, and every policy that any rule
 * whose source may match a specimen page sends lets the site alone frame it ({@link letsOnlyTheSiteFrame}). A rule for
 * them without a policy (only a `Cache-Control`, say) does not count, and a `/(.*)` rule whose policy says
 * `frame-ancestors 'none'`, before theirs or after, undoes theirs, as does `/(.*).html`, since a specimen page is its
 * folder's `index.html` too; a rule for `/(.*).svg` cannot reach one ({@link mayMatchSpecimenPage}).
 *
 * {@link withSpecimenFrameRule} calls it before it adds the rule; the production tests judge the build's
 * `vercel.json` with it, and the root guard test the root's.
 *
 * @param config - The configuration's text.
 * @returns Whether it has the rule.
 * @throws When the configuration holds `routes`, `proxy` or `rewrites`, which these checks do not read
 * ({@link UNREAD_KEYS}).
 *
 * @example
 * ```ts
 * const rule = (key: string, value: string) => JSON.stringify({ headers: [{ source: '/specimens/(.*)', headers: [{ key, value }] }] })
 * vercelConfigHasSpecimenFrameRule(rule('Content-Security-Policy', "frame-ancestors 'self'")) // => true
 * vercelConfigHasSpecimenFrameRule(rule('Cache-Control', 'no-store')) // => false
 * ```
 */
export function vercelConfigHasSpecimenFrameRule(config: string): boolean {
  const rules = vercelRulesForSpecimenPages(vercelHeaderRules(config).rules)
  return (
    rules.some(
      (rule) => coversSpecimenPages(rule) && rule.headers.some(isPolicy),
    ) &&
    rules
      .flatMap((rule) => rule.headers.filter(isPolicy))
      .every(letsOnlyTheSiteFrame)
  )
}

/**
 * Gives the header rules of a Vercel configuration with a rule for every specimen page that sends a policy: the first
 * rule for every specimen page gets {@link FRAME_POLICY} after its other headers when none of them sends one, and
 * without any {@link SPECIMEN_FRAME_RULE} goes after the others.
 *
 * @param rules - The configuration's header rules, each policy for the specimen pages letting the site alone frame them.
 * @returns The rules.
 */
function withPolicyForEverySpecimenPage(
  rules: readonly VercelHeaderRule[],
): readonly VercelHeaderRule[] {
  const covering = rules.filter(coversSpecimenPages)
  // A rule for every specimen page that sends a policy is all they need
  if (covering.some((rule) => rule.headers.some(isPolicy))) {
    return rules
  }
  const [first] = covering
  // Without a rule for every specimen page, the whole rule goes after the others
  if (first === undefined) {
    return [...rules, SPECIMEN_FRAME_RULE]
  }
  return rules.map((rule) =>
    // The first rule for every specimen page gets the policy after its other headers; every other rule stays
    rule === first
      ? { ...rule, headers: [...rule.headers, FRAME_POLICY] }
      : rule,
  )
}

/**
 * Gives the text of a Vercel configuration that lets only the site itself frame a specimen page. A configuration that
 * does already ({@link vercelConfigHasSpecimenFrameRule}) stays as it was. Otherwise each policy of a rule for the
 * specimen pages alone that lets other pages frame them, or none, gets `'self'` alone in its `frame-ancestors`
 * ({@link policyWithFrameAncestorsSelf}); a rule for every specimen page without a policy gets one beside its other
 * headers; and any other configuration gets {@link SPECIMEN_FRAME_RULE} after the rules it has. Every other key of the
 * configuration stays.
 *
 * {@link addSpecimenFrameRule} calls it for the `vercel.json` Blume writes into a build, which a deploy of the build's
 * folder reads.
 *
 * @param config - The configuration's text.
 * @returns The configuration with the rule, as it was when it had it already.
 * @throws When a rule that covers other pages besides the specimen pages sends them another policy
 * ({@link framingConflict}), or when the configuration holds `routes`, `proxy` or `rewrites`, which these checks do not
 * read ({@link UNREAD_KEYS}).
 *
 * @example
 * ```ts
 * withSpecimenFrameRule('{"headers":[]}') // => '{\n  "headers": [\n    {\n      "source": "/specimens/(.*)", …'
 * ```
 */
export function withSpecimenFrameRule(config: string): string {
  // A configuration that has the rule keeps it as it is
  if (vercelConfigHasSpecimenFrameRule(config)) {
    return config
  }
  const { parsed, rules } = vercelHeaderRules(config)
  const conflicting = vercelRulesForSpecimenPages(rules).find(
    (rule) =>
      !matchesSpecimenPagesAlone(vercelAddressPattern(rule.source)) &&
      rule.headers.some(isOtherFramingPolicy),
  )
  // A policy that covers other pages too cannot change for the specimen pages alone
  if (conflicting !== undefined) {
    throw framingConflict('vercel.json', conflicting.source)
  }
  const headers = withPolicyForEverySpecimenPage(
    rules.map((rule) =>
      // Only a rule for the specimen pages alone changes its policies
      matchesSpecimenPagesAlone(vercelAddressPattern(rule.source))
        ? { ...rule, headers: rule.headers.map(headerLettingOnlyTheSiteFrame) }
        : rule,
    ),
  )
  return `${JSON.stringify({ ...parsed, headers }, null, 2)}\n`
}

/**
 * Reads the rules of a `_headers` file as one host reads it: each line trimmed, a blank line or a `#` comment skipped,
 * a line that host takes for a path ({@link HEADERS_FILE_READINGS}) starting a rule, a `Name: value` line a header of
 * the rule above it, and a `! Name` line (Cloudflare's, with the space or without it) a header that rule detaches. A
 * line of neither kind, or a line before any path, is no part of a rule, as hosts report and skip it.
 *
 * @param headersFile - The file's text.
 * @param pathLine - Which trimmed lines the host takes for a path.
 * @returns Its rules, in the file's order.
 */
function headersFileRules(
  headersFile: string,
  pathLine: RegExp,
): HeadersFileRule[] {
  const rules: {
    path: string
    line: number
    headers: HeaderLine[]
    detaches: DetachLine[]
  }[] = []
  // Each line, with its index for a change made in its place
  for (const [line, text] of headersFile.split('\n').entries()) {
    const content = text.trim()
    const rule = rules.at(-1)
    // A blank line and a comment are skipped: a rule written in a comment counts for nothing
    if (content === '' || content.startsWith('#')) {
      continue
    }
    // A path starts a rule
    if (pathLine.test(content)) {
      rules.push({ path: content, line, headers: [], detaches: [] })
      continue
    }
    // A line before any path belongs to no rule
    if (rule === undefined) {
      continue
    }
    // A `! Name` line detaches the header of that name
    if (content.startsWith('!')) {
      const key = content.slice(1).replace(/:.*$/u, '').trim()
      rule.detaches.push({ key, line })
      continue
    }
    const separator = content.indexOf(':')
    // A header has a name before its colon; a line without one counts for nothing
    if (separator > 0) {
      rule.headers.push({
        key: content.slice(0, separator).trim(),
        value: content.slice(separator + 1).trim(),
        line,
      })
    }
  }
  return rules
}

/**
 * Lists the rules of a `_headers` file that may send a specimen page a header: each whose path may match one
 * ({@link mayMatchSpecimenPage}).
 *
 * @param rules - The file's rules.
 * @returns Those rules, in the file's order.
 */
function headersFileRulesForSpecimenPages(
  rules: readonly HeadersFileRule[],
): HeadersFileRule[] {
  return rules.filter((rule) =>
    mayMatchSpecimenPage(headersFileAddressPattern(rule.path)),
  )
}

/**
 * Lists the rules whose policy a specimen page keeps, as Cloudflare applies them: from the last rule that detaches the
 * policy on, since rules apply in the file's order and a `! Name` line takes off only what earlier rules set (that
 * rule's own policy stays). Netlify's documentation names no such line; reading it as Cloudflare does fails closed.
 *
 * @param rules - The rules that may match a specimen page, in the file's order.
 * @returns The rules from the last that detaches the policy, or all of them when none does.
 */
function rulesAfterLastDetach(
  rules: readonly HeadersFileRule[],
): readonly HeadersFileRule[] {
  return rules.slice(
    Math.max(
      0,
      rules.findLastIndex((rule) => rule.detaches.some(isPolicy)),
    ),
  )
}

/**
 * Lists, for each host's reading of a `_headers` file ({@link HEADERS_FILE_READINGS}), its rules that may send a
 * specimen page a header ({@link headersFileRulesForSpecimenPages}).
 *
 * @param headersFile - The file's text.
 * @returns The rules of each reading, Cloudflare's first, in the file's order.
 */
function specimenRulesOfEachReading(headersFile: string): HeadersFileRule[][] {
  return HEADERS_FILE_READINGS.map((pathLine) =>
    headersFileRulesForSpecimenPages(headersFileRules(headersFile, pathLine)),
  )
}

/**
 * Tells whether one host's reading of a `_headers` file lets only the site itself frame a specimen page: a rule for the
 * specimen pages sends a Content-Security-Policy that no later rule for them detaches ({@link rulesAfterLastDetach}),
 * and every policy that any rule whose path may match a specimen page sends lets the site alone frame it
 * ({@link letsOnlyTheSiteFrame}).
 *
 * @param rules - The rules of the reading that may match a specimen page, in the file's order.
 * @returns Whether the reading has the rule.
 */
function readingHasSpecimenFrameRule(
  rules: readonly HeadersFileRule[],
): boolean {
  return (
    rulesAfterLastDetach(rules).some(
      (rule) => rule.path === SPECIMEN_PATH && rule.headers.some(isPolicy),
    ) &&
    rules
      .flatMap((rule) => rule.headers.filter(isPolicy))
      .every(letsOnlyTheSiteFrame)
  )
}

/**
 * The maximum number of header rules Cloudflare Pages reads from `_headers` (its documented limit): rules past the
 * 100th are silently ignored, which would drop a trailing `/specimens/*` framing rule or `/_astro/*` cache rule.
 */
const CLOUDFLARE_MAX_RULES = 100

/**
 * Counts the rules Cloudflare Pages reads from a `_headers` file.
 *
 * @param headersFile - The file's text.
 * @returns How many path-headed rules Cloudflare counts.
 */
function cloudflareRuleCount(headersFile: string): number {
  return headersFileRules(headersFile, CLOUDFLARE_PATH_LINE).length
}

/**
 * Fails when a `_headers` file exceeds Cloudflare Pages' 100-rule limit ({@link CLOUDFLARE_MAX_RULES}).
 *
 * @param headersFile - The file's text.
 * @throws When Cloudflare counts more than 100 rules in the file.
 */
function assertWithinCloudflareRuleLimit(headersFile: string): void {
  const count = cloudflareRuleCount(headersFile)
  // Cloudflare Pages silently ignores rules past its 100-rule limit
  if (count > CLOUDFLARE_MAX_RULES) {
    throw new Error(
      `_headers has ${count} rules, over Cloudflare's ${CLOUDFLARE_MAX_RULES}-rule limit: rules past ${CLOUDFLARE_MAX_RULES} are ignored.`,
    )
  }
}

/**
 * Tells whether a `_headers` file lets only the site itself frame a specimen page, as Netlify and Cloudflare read it
 * ({@link headersFileRules}). Cloudflare gives a page the headers of every rule whose path matches, joining two values
 * of one header with a comma (two policies, each enforced), and a `! Name` line takes off what earlier rules set;
 * Netlify's documentation does not say what a page gets from two such rules. And the two hosts begin rules at other
 * lines: Cloudflare also at a header line whose value is a full address (`Name:https://…`), Netlify only at a path. So
 * the reading that fails closed, in both hosts' readings: the file stays within Cloudflare's 100-rule limit
 * ({@link CLOUDFLARE_MAX_RULES}), a rule for the specimen pages sends a Content-Security-Policy
 * that no later rule for them detaches, and every policy that any rule whose path may match a specimen page sends lets
 * the site alone frame it ({@link readingHasSpecimenFrameRule}). A rule in a comment, a header under another path, or a
 * rule for the specimen pages without the policy does not count.
 *
 * {@link headersFileWithSpecimenFrameRule} calls it before it adds the rule, and on what it writes; the production
 * tests judge the build's `_headers` with it.
 *
 * @param headersFile - The file's text.
 * @returns Whether it has the rule.
 *
 * @example
 * ```ts
 * headersFileHasSpecimenFrameRule("/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n") // => true
 * headersFileHasSpecimenFrameRule("# /specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n") // => false
 * ```
 */
export function headersFileHasSpecimenFrameRule(headersFile: string): boolean {
  return (
    cloudflareRuleCount(headersFile) <= CLOUDFLARE_MAX_RULES &&
    specimenRulesOfEachReading(headersFile).every(readingHasSpecimenFrameRule)
  )
}

/**
 * Lists the policy lines of a `_headers` file that can get `'self'` alone without the framing of any other page
 * changing: each that lets other pages frame the specimen pages, or none, in a rule for the specimen pages alone, in
 * every host's reading.
 *
 * @param readings - The rules of each reading that may match a specimen page ({@link specimenRulesOfEachReading}).
 * @returns Those lines, by their index.
 */
function policiesForSpecimenPagesAlone(
  readings: readonly (readonly HeadersFileRule[])[],
): Map<number, HeaderLine> {
  const policiesOf = (rules: readonly HeadersFileRule[]): HeaderLine[] =>
    rules
      .filter((rule) =>
        matchesSpecimenPagesAlone(headersFileAddressPattern(rule.path)),
      )
      .flatMap((rule) => rule.headers.filter(isOtherFramingPolicy))
  const [first = [], ...others] = readings.map(policiesOf)
  return new Map(
    first
      .filter(({ line }) =>
        others.every((policies) =>
          policies.some((policy) => policy.line === line),
        ),
      )
      .map((policy) => [policy.line, policy]),
  )
}

/**
 * Gives the lines of a `_headers` file with a policy for the specimen pages that they keep in every host's reading:
 * as they are when a rule for them after the last that detaches their policy, in every reading, sends one; else with a
 * policy line under the last line of the last such rule, as Cloudflare reads it (where the rule reaches least far); else
 * with the whole rule at the end of the file.
 *
 * @param lines - The file's lines, their policies for the specimen pages alone giving the site alone already.
 * @param readings - The rules of each reading that may match a specimen page, Cloudflare's first.
 * @returns The file's text.
 */
function withPolicyKeptBySpecimenPages(
  lines: readonly string[],
  readings: readonly (readonly HeadersFileRule[])[],
): string {
  const [shortest = [], ...others] = readings.map((rules) =>
    rulesAfterLastDetach(rules).filter(({ path }) => path === SPECIMEN_PATH),
  )
  const keepers = shortest.filter((rule) =>
    others.every((keepersOfReading) =>
      keepersOfReading.some(({ line }) => line === rule.line),
    ),
  )
  // A rule for the specimen pages whose policy they keep now lets the site alone frame them
  if (keepers.some((rule) => rule.headers.some(isPolicy))) {
    return lines.join('\n')
  }
  const keeper = keepers.at(-1)
  // Without such a rule, the whole rule goes at the end, after every rule that detaches the policy
  if (keeper === undefined) {
    return `${lines.join('\n').trimEnd()}\n${SPECIMEN_FRAME_LINES}`
  }
  // A rule without a policy gets one under its last line, indented as Blume writes it
  const lastLine = Math.max(
    keeper.line,
    ...[...keeper.headers, ...keeper.detaches].map(({ line }) => line),
  )
  return lines
    .toSpliced(lastLine + 1, 0, `  ${POLICY_KEY}: ${FRAME_ANCESTORS_SELF}`)
    .join('\n')
}

/**
 * Gives the text of a `_headers` file that lets only the site itself frame a specimen page. A file that does already
 * ({@link headersFileHasSpecimenFrameRule}) stays as it was. Otherwise each policy line of a rule for the specimen
 * pages alone that lets other pages frame them, or none, gets `'self'` alone in its `frame-ancestors`, in its own line
 * and with its indent ({@link policiesForSpecimenPagesAlone}); then, unless a rule for the specimen pages after the
 * last that detaches their policy now sends one, the last such rule gets a policy line under its last line, and a file
 * without such a rule gets the rule at its end ({@link withPolicyKeptBySpecimenPages}). Every other line stays as it
 * was. Both hosts' readings count, and what it writes must have the rule in both.
 *
 * {@link addSpecimenFrameRule} calls it for the `_headers` Blume writes into a build.
 *
 * @param headersFile - The file's text.
 * @returns The file with the rule, as it was when it had it already.
 * @throws When a rule that covers other pages besides the specimen pages sends them another policy
 * ({@link framingConflict}); when the hosts read a policy line of the specimen pages as part of other rules, so that no
 * change in its place gives them the rule in both readings.
 *
 * @example
 * ```ts
 * headersFileWithSpecimenFrameRule('/*\n  X-Powered-By: Blume\n')
 * // => "/*\n  X-Powered-By: Blume\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n"
 * ```
 */
export function headersFileWithSpecimenFrameRule(headersFile: string): string {
  // A file that has the rule keeps it as it is
  if (headersFileHasSpecimenFrameRule(headersFile)) {
    return headersFile
  }
  const readings = specimenRulesOfEachReading(headersFile)
  const conflicting = readings
    .flat()
    .find(
      (rule) =>
        !matchesSpecimenPagesAlone(headersFileAddressPattern(rule.path)) &&
        rule.headers.some(isOtherFramingPolicy),
    )
  // A policy that covers other pages too cannot change for the specimen pages alone
  if (conflicting !== undefined) {
    throw framingConflict('_headers', conflicting.path)
  }
  const policies = policiesForSpecimenPagesAlone(readings)
  const lines = headersFile.split('\n').map((text, line) => {
    const policy = policies.get(line)
    const indent = text.slice(0, text.length - text.trimStart().length)
    // Only a policy line of a rule for the specimen pages alone changes, in its own place and with its indent
    return policy === undefined
      ? text
      : `${indent}${policy.key}: ${policyWithFrameAncestorsSelf(policy.value)}`
  })
  const withRule = withPolicyKeptBySpecimenPages(lines, readings)
  assertWithinCloudflareRuleLimit(withRule)
  // What is written has the rule in every host's reading, or the build stops on why
  if (!headersFileHasSpecimenFrameRule(withRule)) {
    throw new Error(
      `_headers: Netlify and Cloudflare read a policy line for the specimen pages as part of different rules, so no change in its place gives them frame-ancestors 'self' alone in both. Write each header line under the path it belongs to, with no header line whose value is a full address.`,
    )
  }
  return withRule
}

/**
 * Tells whether a line of a `_redirects` file is a redirect, by its status alone, its words split as both hosts split
 * them ({@link REDIRECTS_WHITESPACE}): the one word of it that a host may read as a number ({@link NUMBER_WORD}) is a
 * redirect's status ({@link REDIRECT_STATUS}), or no word is (both hosts then redirect: Netlify with 301, Cloudflare
 * with 302). Any other status, a rewrite (200), a page for an error (404) or anything else, is no redirect whatever the
 * destination, which is never read; so is a line with two such words, whose status these checks cannot tell. A comment
 * at the end of a line is read as words too: the reading that fails closed.
 *
 * @param line - The line, trimmed, neither blank nor a comment.
 * @returns Whether it is a redirect.
 */
function isRedirect(line: string): boolean {
  const statuses = line
    .split(REDIRECTS_WHITESPACE)
    .filter((word) => NUMBER_WORD.test(word))
  return (
    statuses.length <= 1 &&
    statuses.every((status) => REDIRECT_STATUS.test(status))
  )
}

/**
 * Lists the rules of a `_redirects` file that are no redirects ({@link isRedirect}): a rewrite, a proxy, a page for an
 * error. These checks do not read them, since such a rule can serve a specimen page at an address its frame rule does
 * not cover: Netlify and Cloudflare match `_headers` against the address a request asks for. Blank lines and `#`
 * comments are no rules.
 *
 * {@link addSpecimenFrameRule} calls it for the `_redirects` a build has; the production tests judge the build's with
 * it.
 *
 * @param redirectsFile - The file's text.
 * @returns Each such rule's line, trimmed, in the file's order.
 *
 * @example
 * ```ts
 * nonRedirectRulesOf('/app/* /index.html 200\n/old /new 301\n/plain /elsewhere\n') // => ['/app/* /index.html 200']
 * ```
 */
export function nonRedirectRulesOf(redirectsFile: string): string[] {
  return redirectsFile
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#') && !isRedirect(line))
}

/**
 * Tells whether a name stands in a folder: a file, a folder, or a link of that name, wherever it leads (one that leads
 * nowhere too). A name whose way holds a file where a folder would be (`src/middleware.ts` beside a file `src`, as a
 * static file of the site gives a build's output) is not there; any other failure of the look is no answer, and throws.
 *
 * @param folder - The folder.
 * @param name - The name, a path from the folder.
 * @returns Whether it stands there.
 * @throws When the look fails otherwise than on a file in a folder's place (a link that leads round to itself, a folder
 * that may not be read).
 */
function standsIn(folder: string, name: string): boolean {
  try {
    return (
      lstatSync(join(folder, name), { throwIfNoEntry: false }) !== undefined
    )
  } catch (error) {
    // A file where a folder of the name's way would be holds nothing: the name is not there
    if (error instanceof Error && 'code' in error && error.code === 'ENOTDIR') {
      return false
    }
    throw error
  }
}

/**
 * Lists the names of a list that stand in a folder ({@link standsIn}).
 *
 * @param folder - The folder.
 * @param names - The names to look for, each a path from the folder.
 * @returns Those that stand there, in the list's order.
 */
function namesIn(folder: string, names: readonly string[]): string[] {
  return names.filter((name) => standsIn(folder, name))
}

/**
 * Lists the files and folders in a folder a host may deploy through which the host can rewrite an address
 * ({@link REWRITE_FILES_BY_FOLDER}, a list of the ways the hosts document today): a rewrite there can serve a specimen
 * page at an address its frame rule does not cover, and these checks do not read them. A build's output can be deployed
 * as a project of its own, so what is refused at the checkout's root is refused there too, beside the names only an
 * output has. A link of such a name counts too, wherever it leads.
 *
 * The root guard test and {@link assertCheckoutRootLetsOnlyTheSiteFrame} call it on the checkout's root,
 * {@link addSpecimenFrameRule} on a build's output, and the production tests on the build's; each must hold none of
 * them.
 *
 * @param folder - The folder.
 * @param kind - Which folder it is: the checkout's root, or a build's output.
 * @returns The names of those it holds, in the order of {@link REWRITE_FILES_BY_FOLDER}.
 *
 * @example
 * ```ts
 * hostRewriteFilesIn(process.cwd(), 'checkout') // => []
 * hostRewriteFilesIn('/project/dist', 'output') // => []
 * ```
 */
export function hostRewriteFilesIn(
  folder: string,
  kind: DeployedFolder,
): string[] {
  return namesIn(folder, REWRITE_FILES_BY_FOLDER[kind])
}

/**
 * Puts the rule that lets only the site itself frame a specimen page into the host files Blume writes into a build:
 * `vercel.json`, which a deploy of the build's folder with Vercel's command line reads, and `_headers`, which Netlify
 * and Cloudflare read. Blume has no setting for a header of the site's own, and a Git-connected Vercel project reads
 * the root `vercel.json` instead, which carries the rule beside Blume's own. A file in the build's output through which
 * a host can rewrite an address stops the build ({@link hostRewriteFilesIn}: what the root guard refuses at the
 * checkout's root, since the output can be deployed as a project of its own, a `_worker.js` and a `_routes.json`), and
 * so does a `_redirects` of the build with a rule that is no redirect ({@link nonRedirectRulesOf}), as rewrites in
 * `vercel.json` do ({@link withSpecimenFrameRule}): these checks do not read where such a rewrite leads. A build that
 * lacks either of the two host files is stopped next, by {@link assertOutputCarriesTheRule}.
 *
 * The site's integration in `blume.config.ts` calls it once Astro and Blume are done with a build (its hook runs after
 * Blume's, which writes those files).
 *
 * @param outputFolder - The build's folder (`dist/`).
 * @throws When a host file has a rule for other pages besides the specimen pages that sends them another policy, when
 * its `vercel.json` holds `routes`, `proxy` or `rewrites`, when its `_redirects` holds a rule that is no redirect, or
 * when the output holds a file through which a host can rewrite an address, which these checks do not read: the build
 * fails rather than deploy specimen pages that the stage cannot frame, or another site can.
 *
 * @example
 * ```ts
 * addSpecimenFrameRule('/project/dist') // dist/vercel.json and dist/_headers now frame specimen pages from the site only
 * ```
 */
export function addSpecimenFrameRule(outputFolder: string): void {
  const unreadFiles = hostRewriteFilesIn(outputFolder, 'output')
  // A file through which the host rewrites an address may serve a specimen page where no rule of these files reaches
  if (unreadFiles.length > 0) {
    throw new Error(
      `The build's output holds ${unreadFiles.join(' and ')} (a host can rewrite an address through it, and so serve a specimen page at an address its frame rule does not cover), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.`,
    )
  }
  const redirectsFile = join(outputFolder, '_redirects')
  const unreadRules = existsSync(redirectsFile)
    ? nonRedirectRulesOf(readFileSync(redirectsFile, 'utf8'))
    : []
  // A rule that is no redirect may serve a specimen page where no rule of these files reaches
  if (unreadRules.length > 0) {
    throw new Error(
      `_redirects has rules other than redirects (${unreadRules.join('; ')}), which these checks do not read: such a rule can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for. A rule is read as a redirect by its status alone: 301, 302, 303, 307 or 308, or none. Remove those rules, or teach lib/host-headers.ts to read them.`,
    )
  }
  const vercelConfig = join(outputFolder, 'vercel.json')
  // A build for a host that reads no vercel.json has none
  if (existsSync(vercelConfig)) {
    writeFileSync(
      vercelConfig,
      withSpecimenFrameRule(readFileSync(vercelConfig, 'utf8')),
    )
  }
  const headersFile = join(outputFolder, '_headers')
  // Nor a _headers, for a host that reads none
  if (existsSync(headersFile)) {
    writeFileSync(
      headersFile,
      headersFileWithSpecimenFrameRule(readFileSync(headersFile, 'utf8')),
    )
  }
}

/** The host files {@link addSpecimenFrameRule} puts the rule into, both of which Blume's default static build writes. */
const HOST_FILES: readonly string[] = ['vercel.json', '_headers']

/**
 * Makes sure that a build Blume publishes carries the rule that lets only the site itself frame a specimen page in
 * each host file {@link addSpecimenFrameRule} puts it into: its output holds both `vercel.json` and `_headers`. This
 * project's build is Blume's default static one (`deployment: { site }`), which writes both, and nothing in a build's
 * output says which host it will go to: a deploy of the folder to Vercel reads `vercel.json`, one to Netlify or
 * Cloudflare Pages reads `_headers`, and the host whose file is missing would send no rule. A static build for one host
 * alone has that host's file alone (Blume writes `_headers` alone for `netlify()` and `cloudflare()`, and `vercel.json`
 * alone for `vercel()`), and one for `node()` neither, so such a build stops until `lib/host-headers.ts` is taught which
 * host it is for. A build in a runtime folder of its own (`BLUME_RUNTIME_DIR`, as the review build, or `--isolated`)
 * keeps its output in that folder's `dist/`, which Blume never publishes and writes no host file into, so it passes.
 *
 * The site's integration in `blume.config.ts` calls it right after {@link addSpecimenFrameRule}, with Astro's root.
 *
 * @param outputFolder - The build's folder.
 * @param runtimeFolder - Astro's root, Blume's runtime folder for this build, if known; unknown, the build is checked.
 * @throws When the output of a build Blume publishes lacks `vercel.json` or `_headers`, naming what it lacks and saying
 * that a build for one host alone needs `lib/host-headers.ts` taught which host it is for.
 *
 * @example
 * ```ts
 * assertOutputCarriesTheRule('/project/dist', '/project/.blume') // passes when dist/ has vercel.json and _headers
 * assertOutputCarriesTheRule('/project/.blume-review/dist', '/project/.blume-review') // passes: never published
 * ```
 */
export function assertOutputCarriesTheRule(
  outputFolder: string,
  runtimeFolder: string | undefined,
): void {
  // The output of a build in a runtime folder of its own lies in that folder: never published, it gets no host file
  if (
    runtimeFolder !== undefined &&
    resolve(outputFolder) === join(resolve(runtimeFolder), 'dist')
  ) {
    return
  }
  const missing = HOST_FILES.filter(
    (name) => !existsSync(join(outputFolder, name)),
  )
  // Nothing in a build's output says which host it goes to, and a host whose file is missing would send no rule
  if (missing.length > 0) {
    throw new Error(
      `The build's output lacks ${missing.join(' and ')}. Blume's default static build (deployment: { site }) writes both vercel.json and _headers, and nothing in a build's output says which host it will go to: a deploy of it to Vercel reads vercel.json, one to Netlify or Cloudflare Pages reads _headers, so each must carry the specimen pages' ${FRAME_ANCESTORS_SELF}, or the host whose file is missing sends no rule and any site can frame a specimen page. A build for one host alone (a host adapter with output: "static") needs lib/host-headers.ts taught which host it is for.`,
    )
  }
}

/**
 * Makes sure that a build is a static one, the only kind whose host files these checks read. Blume's host adapters
 * (`netlify()`, `vercel()`, `cloudflare()`, `node()`) make a server build unless they are given `output: "static"`, and
 * a server build answers through code: Netlify then reads the Frameworks API folder Blume moves to the project's root
 * and no `_headers`, Vercel the Build Output folder its adapter writes, Cloudflare a Worker that Blume's wrapper has
 * run first, and Node's own server reads no host file at all (`readsHeaderFiles` of each of Blume's platforms). So
 * these checks would find nothing to put the rule into, or put it into a file that the code which answers does not
 * read, and could not tell what a specimen page gets.
 *
 * The site's integration in `blume.config.ts` calls it once a build is done, with what Astro said the build is.
 *
 * @param buildOutput - What Astro says the build is (`astro:config:done`): static, or a server build.
 * @throws When it is a server build, saying what to build instead.
 *
 * @example
 * ```ts
 * assertStaticBuild('static') // passes
 * assertStaticBuild('server') // throws 'This is a server build: these checks read only what a static build writes …'
 * ```
 */
export function assertStaticBuild(buildOutput: 'static' | 'server'): void {
  // A server build answers through code that no host file reaches
  if (buildOutput !== 'static') {
    throw new Error(
      'This is a server build: these checks read only what a static build writes (its vercel.json, _headers and _redirects), and a server build answers through code they do not read (a function, a Worker, a server of its own), which no host file reaches. Build the site static (deployment: { site }, or a host adapter with output: "static"), or teach lib/host-headers.ts to read that build.',
    )
  }
}

/**
 * The folder of Vercel's functions at a project's root. Each file in it is a function at `/api/` and its path without
 * the extension, but a file or a folder whose name starts with `_` or `.`, and a type declaration (Vercel's "Functions"
 * page for a project with no framework): the site's MCP server is one (`api/mcp.ts`).
 */
const VERCEL_FUNCTION_FOLDER = 'api'

/** The files of {@link VERCEL_FUNCTION_FOLDER} that Vercel runs as functions: a module, not its type declaration. */
const VERCEL_FUNCTION_FILE = /^(?!.*\.d\.[cm]?ts$).+\.(?:[cm]?[jt]s)$/u

/**
 * Lists the addresses at which Vercel answers with the functions of a project's `api/` folder. A function answers only
 * at its own address, under `/api/`, and none of them is a specimen page's, so the specimen pages' rule still covers
 * every specimen page; a rewrite that would send a specimen page's address to one fails these checks already
 * ({@link UNREAD_KEYS}).
 *
 * {@link assertCheckoutRootLetsOnlyTheSiteFrame} reads them on the checkout's root, and `host-headers.test.ts` on this
 * checkout's.
 *
 * @param projectRoot - The checkout's root.
 * @returns Each function's address, such as `/api/mcp`, in the order of their paths; none without the folder.
 *
 * @example
 * ```ts
 * vercelFunctionAddressesIn(process.cwd()) // => ['/api/mcp']
 * ```
 */
export function vercelFunctionAddressesIn(projectRoot: string): `/${string}`[] {
  const folder = join(projectRoot, VERCEL_FUNCTION_FOLDER)
  // A project with no api/ folder has no function
  if (!existsSync(folder)) {
    return []
  }
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter(
      (path) =>
        VERCEL_FUNCTION_FILE.test(path) &&
        !path.split(/[/\\]/u).some((part) => /^[_.]/u.test(part)),
    )
    .toSorted()
    .map(
      (path): `/${string}` =>
        `/${relative(projectRoot, join(folder, path))
          .replace(/\\/gu, '/')
          .replace(/\.[cm]?[jt]s$/u, '')}`,
    )
}

/**
 * Makes sure that the checkout's root lets only the site itself frame a specimen page, as a host that builds from the
 * checkout reads it: it holds no file or folder through which a host can rewrite an address
 * ({@link hostRewriteFilesIn}), and its `vercel.json`, which a Git-connected Vercel project reads instead of the
 * build's, carries the rule as these checks read it ({@link vercelConfigHasSpecimenFrameRule}); a missing one counts as
 * one without it. The root guard test checks the same in CI, but a host builds a preview of every push without waiting
 * for CI, so the build checks it too.
 *
 * The site's integration in `blume.config.ts` calls it once a build has put the rule into its own host files, with the
 * project's root; the sample of a partly published site, a copy of the project, has the root files of its own.
 *
 * @param projectRoot - The checkout's root.
 * @throws When the root holds a name of the list, or has no `vercel.json` with the rule, naming the file and saying
 * what to do; when its `vercel.json` holds `routes`, `proxy` or `rewrites`, which these checks do not read.
 *
 * @example
 * ```ts
 * assertCheckoutRootLetsOnlyTheSiteFrame(process.cwd()) // passes in this checkout
 * ```
 */
export function assertCheckoutRootLetsOnlyTheSiteFrame(
  projectRoot: string,
): void {
  const unreadRootFiles = hostRewriteFilesIn(projectRoot, 'checkout')
  // A file at the root through which a host rewrites an address may serve a specimen page where no rule reaches
  if (unreadRootFiles.length > 0) {
    throw new Error(
      `The project's root holds ${unreadRootFiles.join(' and ')} (a host that builds from the checkout can rewrite an address through it, and so serve a specimen page at an address its frame rule does not cover), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.`,
    )
  }
  const functionsAtSpecimenPages = vercelFunctionAddressesIn(
    projectRoot,
  ).filter((address) => mayMatchSpecimenPage(vercelAddressPattern(address)))
  // A function answers with its own headers: one at a specimen page's address would send no frame rule
  if (functionsAtSpecimenPages.length > 0) {
    throw new Error(
      `The project's functions answer at ${functionsAtSpecimenPages.join(' and ')}, a specimen page's address, with headers of their own that no frame rule reaches. Move them under /api/.`,
    )
  }
  const vercelConfig = join(projectRoot, 'vercel.json')
  // A Git-connected Vercel project reads the root's vercel.json, not the build's: without the rule there, none applies
  if (
    !existsSync(vercelConfig) ||
    !vercelConfigHasSpecimenFrameRule(readFileSync(vercelConfig, 'utf8'))
  ) {
    throw new Error(
      `The project's root has no vercel.json that lets only the site frame a specimen page as these checks read it, and a Git-connected Vercel project reads that file instead of the build's. Give it the rule the build writes into its own: for ${SPECIMEN_SOURCE}, ${POLICY_KEY}: ${FRAME_ANCESTORS_SELF}, and no rule that sends the specimen pages another policy.`,
    )
  }
}

/**
 * Says whether a single host header sets the immutable one-year cache policy for hashed assets.
 *
 * @param header - A header from `vercel.json` or `_headers`.
 * @returns Whether the header is `Cache-Control: public, max-age=31536000, immutable`.
 */
function isImmutableCacheHeader(header: HostHeader): boolean {
  return (
    header.key.toLowerCase() === CACHE_CONTROL_KEY.toLowerCase() &&
    header.value.trim() === IMMUTABLE_CACHE_VALUE
  )
}

/**
 * Says whether a `vercel.json` configuration serves content-hashed `/_astro/*` bundles with immutable caching.
 *
 * `host-headers.test.ts` and {@link withImmutableAssetCacheRule} call it.
 *
 * @param config - The JSON text of a `vercel.json` file.
 * @returns Whether `/_astro/(.*)` has an unconditional `Cache-Control: public, max-age=31536000, immutable` rule.
 *
 * @example
 * ```ts
 * vercelConfigHasImmutableAssetCacheRule('{"headers":[]}') // => false
 * ```
 */
export function vercelConfigHasImmutableAssetCacheRule(
  config: string,
): boolean {
  const { rules } = vercelHeaderRules(config)
  return rules.some(
    (rule) =>
      rule.source === ASTRO_ASSETS_SOURCE &&
      rule.has === undefined &&
      rule.missing === undefined &&
      rule.headers.some(isImmutableCacheHeader),
  )
}

/**
 * Adds the immutable cache rule for `/_astro/(.*)` to a `vercel.json` configuration when it is not already there.
 *
 * {@link addImmutableAssetCacheRule} calls it on `dist/vercel.json`.
 *
 * @param config - The JSON text of a `vercel.json` file.
 * @returns The updated JSON text, or the input unchanged when the rule is already present.
 *
 * @example
 * ```ts
 * withImmutableAssetCacheRule('{"headers":[]}')
 * // => '{\n  "headers": [\n    {\n      "source": "/_astro/(.*)", …'
 * ```
 */
export function withImmutableAssetCacheRule(config: string): string {
  // Leave a configuration that already sets immutable caching untouched
  if (vercelConfigHasImmutableAssetCacheRule(config)) {
    return config
  }
  const { parsed, rules } = vercelHeaderRules(config)
  const headers = [...rules, ASTRO_CACHE_RULE]
  return `${JSON.stringify({ ...parsed, headers }, null, 2)}\n`
}

/**
 * Says whether a `_headers` file serves `/_astro/*` bundles with immutable caching under both Cloudflare and Netlify
 * path-line readings.
 *
 * {@link headersFileWithImmutableAssetCacheRule} calls it.
 *
 * @param headersFile - The text of a `_headers` file.
 * @returns Whether `/_astro/*` sets `Cache-Control: public, max-age=31536000, immutable` in every host reading.
 *
 * @example
 * ```ts
 * headersFileHasImmutableAssetCacheRule('/*\n  X-Powered-By: Blume\n') // => false
 * ```
 */
export function headersFileHasImmutableAssetCacheRule(
  headersFile: string,
): boolean {
  return (
    cloudflareRuleCount(headersFile) <= CLOUDFLARE_MAX_RULES &&
    HEADERS_FILE_READINGS.every((pathLine) =>
      headersFileRules(headersFile, pathLine).some(
        (rule) =>
          rule.path === ASTRO_ASSETS_PATH &&
          rule.headers.some(isImmutableCacheHeader),
      ),
    )
  )
}

/**
 * Appends the immutable cache rule for `/_astro/*` to a `_headers` file when it is not already there.
 *
 * {@link addImmutableAssetCacheRule} calls it on `dist/_headers`.
 *
 * @param headersFile - The text of a `_headers` file.
 * @returns The updated `_headers` text, or the input unchanged when the rule is already present.
 *
 * @example
 * ```ts
 * headersFileWithImmutableAssetCacheRule('/*\n  X-Powered-By: Blume\n')
 * // => '/*\n  X-Powered-By: Blume\n/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n'
 * ```
 */
export function headersFileWithImmutableAssetCacheRule(
  headersFile: string,
): string {
  // Leave a file that already sets immutable caching untouched
  if (headersFileHasImmutableAssetCacheRule(headersFile)) {
    return headersFile
  }
  const prefix =
    headersFile === '' || headersFile.endsWith('\n')
      ? headersFile
      : `${headersFile}\n`
  const withRule = `${prefix}${ASTRO_CACHE_LINES}`
  assertWithinCloudflareRuleLimit(withRule)
  return withRule
}

/**
 * Adds immutable caching for content-hashed `/_astro/*` bundles to the build's host files (`dist/vercel.json` and
 * `dist/_headers`).
 *
 * The site's integration in `blume.config.ts` calls it after {@link addSpecimenFrameRule} once Astro finishes building.
 *
 * @param outputFolder - The build's output directory (`dist/`).
 *
 * @example
 * ```ts
 * addImmutableAssetCacheRule('/project/dist')
 * ```
 */
export function addImmutableAssetCacheRule(outputFolder: string): void {
  const vercelConfig = join(outputFolder, 'vercel.json')
  // Update dist/vercel.json when this build wrote one
  if (existsSync(vercelConfig)) {
    writeFileSync(
      vercelConfig,
      withImmutableAssetCacheRule(readFileSync(vercelConfig, 'utf8')),
    )
  }
  const headersFile = join(outputFolder, '_headers')
  // Update dist/_headers when this build wrote one
  if (existsSync(headersFile)) {
    writeFileSync(
      headersFile,
      headersFileWithImmutableAssetCacheRule(readFileSync(headersFile, 'utf8')),
    )
  }
}
