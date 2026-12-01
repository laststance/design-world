import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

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

/** The addresses of the specimen pages: anything in their folder. */
const SPECIMEN_PAGES: AddressPattern = {
  literalStart: SPECIMEN_FOLDER,
  literalEnd: '',
  isLiteral: false,
}

/** The header that says which pages may frame a page. */
const POLICY_KEY = 'Content-Security-Policy'

/** The directive of {@link POLICY_KEY} that names the pages that may frame a page. */
const FRAME_ANCESTORS = 'frame-ancestors'

/** The one source of {@link FRAME_ANCESTORS} that lets the site itself, and nothing else, frame a page. */
const SELF_SOURCE = "'self'"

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

/** A line of `_headers` that starts a rule: a path, or a full address, which Cloudflare reads as a path too. */
const PATH_LINE = /^(?:\/|[^\s]+:\/\/)/u

/** Where one policy of a Content-Security-Policy ends and the next begins: a browser enforces each on its own. */
const POLICY_SEPARATOR = ','

/** Where one directive of a policy ends and the next begins. */
const DIRECTIVE_SEPARATOR = ';'

/** The whitespace between a directive's name and its sources: ASCII alone, so a no-break space is part of a word. */
const ASCII_WHITESPACE = /[\t\n\f\r ]+/u

/**
 * One part of a vercel.json source as path-to-regexp reads it: a character a backslash makes literal, a parameter's
 * name with its colon, one character of syntax (`:`, `(`, `)`, `{`, `}`, `*`, `+`, `?`, or a backslash with nothing
 * after it), or a plain character.
 */
const VERCEL_SOURCE_PART = /\\[\s\S]|:\w+|[\\:(){}*+?]|[^\\:(){}*+?]/gu

/** The characters of syntax that stand alone in a vercel.json source. */
const VERCEL_SOURCE_SYNTAX = '\\(){}*+?'

/** The backslash that makes a character literal in a vercel.json source. */
const ESCAPE_MARK = /^\\/u

/** A slash at the end of a path, which a host may match or not: the documentation of neither file says. */
const TRAILING_SLASH = /\/$/u

/**
 * The keys of a Vercel configuration that can give a page other headers in ways these checks do not read, each with
 * why. A route's `src` is a regular expression, a route can set or take off a header, and Vercel's documentation does
 * not say in which order routes and `headers` rules apply; a proxy runs code. So a configuration that has either one
 * is judged as none that these checks have read: it fails, the reading that fails closed.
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
])

/** A splat, or a placeholder (a colon before a letter), in a `_headers` path: from there on it matches more. */
const HEADERS_PATH_SYNTAX = /\*|:[a-z]/iu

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
 * Tells whether a header lets only the site itself frame the page, as a browser reads it: a Content-Security-Policy
 * whose comma-separated policies, each enforced on its own, bind framing in one of them at least, and in each one that
 * binds it, to `'self'` alone (spaces and case aside).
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
    bounds.length > 0 &&
    bounds.every((sources) => sources.join(' ') === SELF_SOURCE)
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
 * Tells whether a part of a vercel.json source ({@link VERCEL_SOURCE_PART}) can match more than its own text: a
 * parameter, or a character of syntax.
 *
 * @param part - The part.
 * @returns Whether it is syntax.
 */
function isSourceSyntax(part: string): boolean {
  return (
    part.startsWith(':') ||
    (part.length === 1 && VERCEL_SOURCE_SYNTAX.includes(part))
  )
}

/**
 * Gives the text that literal parts of a vercel.json source match: each character a backslash makes literal as itself.
 *
 * @param parts - Literal parts of a source.
 * @returns Their text.
 */
function literalTextOf(parts: readonly string[]): string {
  return parts.map((part) => part.replace(ESCAPE_MARK, '')).join('')
}

/**
 * Reads a vercel.json source as an {@link AddressPattern}, as Vercel matches it (case-sensitively, as its documentation
 * says of `source`): its literal parts before its first syntax of path-to-regexp and after its last. A source matches a
 * whole path ("any path under `/posts/` that only contain numerical digits", the documentation says of
 * `/posts/:path(\\d{1,})`), so every address it matches ends with its literal end; a parameter's name is no part of it.
 *
 * @param source - The source.
 * @returns What it can match.
 */
function vercelAddressPattern(source: string): AddressPattern {
  const parts = [...source.matchAll(VERCEL_SOURCE_PART)].map(([part]) => part)
  const firstSyntax = parts.findIndex(isSourceSyntax)
  // A source without syntax is the one address it names
  if (firstSyntax === -1) {
    const literal = literalTextOf(parts)
    return { literalStart: literal, literalEnd: literal, isLiteral: true }
  }
  return {
    literalStart: literalTextOf(parts.slice(0, firstSyntax)),
    literalEnd: literalTextOf(
      parts.slice(parts.findLastIndex(isSourceSyntax) + 1),
    ),
    isLiteral: false,
  }
}

/**
 * Reads a `_headers` path as an {@link AddressPattern}: the path of a full address (whose host may be the site's), up to
 * its first splat or placeholder. Neither host's documentation says whether case counts in a path, nor how the end of
 * a path with a splat is matched, so the path is read in lower case and nothing is taken from its end: the reading
 * that fails closed, by which more rules may match a specimen page.
 *
 * @param path - The path of a rule.
 * @returns What it can match.
 */
function headersFileAddressPattern(path: string): AddressPattern {
  const ownPath = path.replace(FULL_ADDRESS_START, '').toLowerCase()
  const syntaxIndex = ownPath.search(HEADERS_PATH_SYNTAX)
  // A path without a splat or a placeholder is the one address it names
  return syntaxIndex === -1
    ? { literalStart: ownPath, literalEnd: ownPath, isLiteral: true }
    : {
        literalStart: ownPath.slice(0, syntaxIndex),
        literalEnd: '',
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
 * Tells whether a pattern may match a specimen page: a rule of it then counts for what a specimen page gets.
 *
 * @param pattern - The pattern of a rule.
 * @returns Whether it may match a specimen page.
 */
function mayMatchSpecimenPage(pattern: AddressPattern): boolean {
  return mayMatchOneAddress(pattern, SPECIMEN_PAGES)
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
 * sends them a policy that lets other pages frame them, or none. Changing that policy would change those other pages,
 * and a later rule of the specimen pages' own would not be enough, so the build fails instead.
 *
 * @param file - The host file.
 * @param address - The address of the rule.
 * @returns The error.
 */
function framingConflict(file: string, address: string): Error {
  return new Error(
    `${file}: the rule for ${address} covers the specimen pages beside other pages, and its Content-Security-Policy gives them another frame-ancestors than 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off ${SPECIMEN_FOLDER}.`,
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
 * Reads the header rules of a Vercel configuration, which must have none of {@link UNREAD_KEYS}.
 *
 * @param config - The configuration's text.
 * @returns The configuration, and its header rules (none when it has no `headers`).
 * @throws When the configuration has `routes` or `proxy`, naming what it has: these checks do not read them.
 */
function vercelHeaderRules(config: string): {
  readonly parsed: Readonly<Record<string, unknown>>
  readonly rules: readonly VercelHeaderRule[]
} {
  const parsed: {
    readonly [key: string]: unknown
    readonly headers?: readonly VercelHeaderRule[]
  } = JSON.parse(config)
  const unread = [...UNREAD_KEYS].filter(([key]) => parsed[key] !== undefined)
  // A configuration with what these checks do not read is never taken for one they have read
  if (unread.length > 0) {
    throw new Error(
      `vercel.json has ${unread.map(([key, why]) => `${key} (${why})`).join(' and ')}, which these checks do not read, so they cannot tell what a specimen page gets. Write such rules as headers, redirects or rewrites instead.`,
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
 * `frame-ancestors 'none'`, before theirs or after, undoes theirs.
 *
 * {@link withSpecimenFrameRule} calls it before it adds the rule; the production tests judge the build's
 * `vercel.json` with it, and the root guard test the root's.
 *
 * @param config - The configuration's text.
 * @returns Whether it has the rule.
 * @throws When the configuration has `routes` or `proxy`, which these checks do not read ({@link UNREAD_KEYS}).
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
 * ({@link framingConflict}), or when the configuration has `routes` or `proxy` ({@link UNREAD_KEYS}).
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
 * Reads the rules of a `_headers` file as Netlify and Cloudflare read it: each line trimmed, a blank line or a `#`
 * comment skipped, a path (or a full address) starting a rule, a `Name: value` line a header of the rule above it,
 * and a `! Name` line (Cloudflare's, with the space or without it) a header that rule detaches. A line of neither kind,
 * or a line before any path, is no part of a rule, as hosts report and skip it.
 *
 * @param headersFile - The file's text.
 * @returns Its rules, in the file's order.
 */
function headersFileRules(headersFile: string): HeadersFileRule[] {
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
    if (PATH_LINE.test(content)) {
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
 * Tells whether a `_headers` file lets only the site itself frame a specimen page, as Netlify and Cloudflare read it
 * ({@link headersFileRules}). Cloudflare gives a page the headers of every rule whose path matches, joining two values
 * of one header with a comma (two policies, each enforced), and a `! Name` line takes off what earlier rules set;
 * Netlify's documentation does not say what a page gets from two such rules. So the reading that fails closed: a rule
 * for the specimen pages sends a Content-Security-Policy that no later rule for them detaches
 * ({@link rulesAfterLastDetach}), and every policy that any rule whose path may match a specimen page sends lets the
 * site alone frame it ({@link letsOnlyTheSiteFrame}). A rule in a comment, a header under another path, or a rule for
 * the specimen pages without the policy does not count.
 *
 * {@link headersFileWithSpecimenFrameRule} calls it before it adds the rule; the production tests judge the build's
 * `_headers` with it.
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
  const rules = headersFileRulesForSpecimenPages(headersFileRules(headersFile))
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
 * Gives the text of a `_headers` file that lets only the site itself frame a specimen page. A file that does already
 * ({@link headersFileHasSpecimenFrameRule}) stays as it was. Otherwise each policy line of a rule for the specimen
 * pages alone that lets other pages frame them, or none, gets `'self'` alone in its `frame-ancestors`, in its own line
 * and with its indent; then, unless a rule for the specimen pages after the last that detaches their policy now sends
 * one, the last such rule gets a policy line under its last line, and a file without such a rule gets the rule at its
 * end. Every other line stays as it was.
 *
 * {@link addSpecimenFrameRule} calls it for the `_headers` Blume writes into a build.
 *
 * @param headersFile - The file's text.
 * @returns The file with the rule, as it was when it had it already.
 * @throws When a rule that covers other pages besides the specimen pages sends them another policy
 * ({@link framingConflict}).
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
  const rules = headersFileRulesForSpecimenPages(headersFileRules(headersFile))
  const conflicting = rules.find(
    (rule) =>
      !matchesSpecimenPagesAlone(headersFileAddressPattern(rule.path)) &&
      rule.headers.some(isOtherFramingPolicy),
  )
  // A policy that covers other pages too cannot change for the specimen pages alone
  if (conflicting !== undefined) {
    throw framingConflict('_headers', conflicting.path)
  }
  const policies = new Map(
    rules
      .filter((rule) =>
        matchesSpecimenPagesAlone(headersFileAddressPattern(rule.path)),
      )
      .flatMap((rule) => rule.headers.filter(isOtherFramingPolicy))
      .map((policy) => [policy.line, policy]),
  )
  const lines = headersFile.split('\n').map((text, line) => {
    const policy = policies.get(line)
    const indent = text.slice(0, text.length - text.trimStart().length)
    // Only a policy line of a rule for the specimen pages alone changes, in its own place and with its indent
    return policy === undefined
      ? text
      : `${indent}${policy.key}: ${policyWithFrameAncestorsSelf(policy.value)}`
  })
  const keepers = rulesAfterLastDetach(rules).filter(
    ({ path }) => path === SPECIMEN_PATH,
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
 * Puts the rule that lets only the site itself frame a specimen page into the host files Blume writes into a build:
 * `vercel.json`, which a deploy of the build's folder with Vercel's command line reads, and `_headers`, which Netlify
 * and Cloudflare read. Blume has no setting for a header of the site's own, and a Git-connected Vercel project reads
 * the root `vercel.json` instead, which carries the rule beside Blume's own.
 *
 * The site's integration in `blume.config.ts` calls it once Astro and Blume are done with a build (its hook runs after
 * Blume's, which writes those files).
 *
 * @param outputFolder - The build's folder (`dist/`).
 * @throws When a host file has a rule for other pages besides the specimen pages that sends them another policy, or
 * when its `vercel.json` has `routes` or `proxy`, which these checks do not read: the build fails rather than deploy
 * specimen pages that the stage cannot frame, or another site can.
 *
 * @example
 * ```ts
 * addSpecimenFrameRule('/project/dist') // dist/vercel.json and dist/_headers now frame specimen pages from the site only
 * ```
 */
export function addSpecimenFrameRule(outputFolder: string): void {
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
