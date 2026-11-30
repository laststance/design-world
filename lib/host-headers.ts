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

/** One rule of a `_headers` file: the path it covers, the index of the path's line, and its header lines. */
interface HeadersFileRule {
  readonly path: string
  readonly line: number
  readonly headers: readonly HeaderLine[]
}

/** The address of the specimen pages, as vercel.json writes it. */
const SPECIMEN_SOURCE = '/specimens/(.*)'

/** The path of the specimen pages, as `_headers` writes it. */
const SPECIMEN_PATH = '/specimens/*'

/** The header that says which pages may frame a page. */
const POLICY_KEY = 'Content-Security-Policy'

/** The directive of {@link POLICY_KEY} that lets only the site itself frame a page. */
const FRAME_ANCESTORS_SELF = "frame-ancestors 'self'"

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

/** A `frame-ancestors` directive anywhere in a policy, or in policies joined by commas. */
const HAS_FRAME_ANCESTORS = /(?:^|[;,])\s*frame-ancestors(?=[\s;,]|$)/iu

/** Each `frame-ancestors` directive of a policy, with what comes before it and its sources up to the next separator. */
const FRAME_ANCESTORS_DIRECTIVES =
  /(?<before>^|[;,])(?<space>\s*)frame-ancestors(?=[\s;,]|$)[^;,]*/giu

/**
 * Tells whether a header is a Content-Security-Policy, whatever the case of its name: hosts and browsers read a
 * header's name in any case.
 *
 * @param header - The header.
 * @returns Whether it is a policy.
 */
function isPolicy({ key }: HostHeader): boolean {
  return key.toLowerCase() === POLICY_KEY.toLowerCase()
}

/**
 * Tells whether a header lets only the site itself frame the page: a Content-Security-Policy with the directive
 * `frame-ancestors 'self'`, the site and nothing else (spaces and case aside, as browsers read it).
 *
 * @param header - The header.
 * @returns Whether it lets only the site frame the page.
 */
function letsOnlyTheSiteFrame(header: HostHeader): boolean {
  return (
    isPolicy(header) &&
    header.value
      .split(/[;,]/u)
      .some(
        (directive) =>
          directive.trim().split(/\s+/u).join(' ').toLowerCase() ===
          FRAME_ANCESTORS_SELF,
      )
  )
}

/**
 * Gives a policy that lets only the site itself frame the page: a `frame-ancestors` of its own becomes
 * `frame-ancestors 'self'`, and a policy without one gets it at its end.
 *
 * @param policy - The value of a Content-Security-Policy that lacks `frame-ancestors 'self'`.
 * @returns The policy with it, its other directives as they were.
 *
 * @example
 * ```ts
 * policyWithFrameAncestorsSelf("default-src 'self'") // => "default-src 'self'; frame-ancestors 'self'"
 * policyWithFrameAncestorsSelf('frame-ancestors *') // => "frame-ancestors 'self'"
 * ```
 */
function policyWithFrameAncestorsSelf(policy: string): string {
  // Other sources would let other sites frame the page; no source would keep the stage from framing it
  if (HAS_FRAME_ANCESTORS.test(policy)) {
    return policy.replaceAll(
      FRAME_ANCESTORS_DIRECTIVES,
      `$<before>$<space>${FRAME_ANCESTORS_SELF}`,
    )
  }
  return `${policy.replace(/[\s;]+$/u, '')}; ${FRAME_ANCESTORS_SELF}`
}

/**
 * Gives a rule's headers with the policy that lets only the site itself frame the page: the rule's first policy gets
 * the directive ({@link policyWithFrameAncestorsSelf}), and a rule without a policy gets {@link FRAME_POLICY} after
 * its other headers.
 *
 * @param headers - The rule's headers.
 * @returns The headers, the others as they were.
 */
function headersWithFramePolicy(headers: readonly HostHeader[]): HostHeader[] {
  const policyIndex = headers.findIndex(isPolicy)
  // A rule without a policy of its own gets the one that lets only the site frame the page
  if (policyIndex === -1) {
    return [...headers, FRAME_POLICY]
  }
  // Only the first policy changes; every other header stays as it was
  return headers.map((header, index) =>
    index === policyIndex
      ? { ...header, value: policyWithFrameAncestorsSelf(header.value) }
      : header,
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
 * Reads the header rules of a Vercel configuration.
 *
 * @param config - The configuration's text.
 * @returns The configuration, and its header rules (none when it has no `headers`).
 */
function vercelHeaderRules(config: string): {
  readonly parsed: Readonly<Record<string, unknown>>
  readonly rules: readonly VercelHeaderRule[]
} {
  const parsed: {
    readonly [key: string]: unknown
    readonly headers?: readonly VercelHeaderRule[]
  } = JSON.parse(config)
  return { parsed, rules: parsed.headers ?? [] }
}

/**
 * Tells whether a Vercel configuration lets only the site itself frame a specimen page: one of its rules for the
 * specimen pages, with no condition on the request, sends a Content-Security-Policy whose `frame-ancestors` is the
 * site alone. A rule for them without it (only a `Cache-Control`, say) does not count.
 *
 * {@link withSpecimenFrameRule} calls it before it adds the rule; the production tests judge the build's
 * `vercel.json` with it.
 *
 * @param config - The configuration's text.
 * @returns Whether it has the rule.
 *
 * @example
 * ```ts
 * const rule = (key: string, value: string) => JSON.stringify({ headers: [{ source: '/specimens/(.*)', headers: [{ key, value }] }] })
 * vercelConfigHasSpecimenFrameRule(rule('Content-Security-Policy', "frame-ancestors 'self'")) // => true
 * vercelConfigHasSpecimenFrameRule(rule('Cache-Control', 'no-store')) // => false
 * ```
 */
export function vercelConfigHasSpecimenFrameRule(config: string): boolean {
  return vercelHeaderRules(config).rules.some(
    (rule) =>
      coversSpecimenPages(rule) && rule.headers.some(letsOnlyTheSiteFrame),
  )
}

/**
 * Gives the text of a Vercel configuration that lets only the site itself frame a specimen page. A configuration that
 * does already ({@link vercelConfigHasSpecimenFrameRule}) stays as it was; one with a rule for the specimen pages
 * without it has the policy put into that rule, beside its other headers; any other gets {@link SPECIMEN_FRAME_RULE}
 * after the rules it has. Every other key of the configuration stays.
 *
 * {@link addSpecimenFrameRule} calls it for the `vercel.json` Blume writes into a build, which a deploy of the build's
 * folder reads.
 *
 * @param config - The configuration's text.
 * @returns The configuration with the rule, as it was when it had it already.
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
  const specimenIndex = rules.findIndex(coversSpecimenPages)
  // Without a rule for the specimen pages the whole rule goes after the others; else the first of theirs gets the policy
  const headers =
    specimenIndex === -1
      ? [...rules, SPECIMEN_FRAME_RULE]
      : rules.map((rule, index) =>
          index === specimenIndex
            ? { ...rule, headers: headersWithFramePolicy(rule.headers) }
            : rule,
        )
  return `${JSON.stringify({ ...parsed, headers }, null, 2)}\n`
}

/**
 * Reads the rules of a `_headers` file as Netlify and Cloudflare read it: each line trimmed, a blank line or a `#`
 * comment skipped, a path (or a full address) starting a rule, and a `Name: value` line a header of the rule above
 * it. A line of neither kind, or a header before any path, is no part of a rule, as hosts report and skip it.
 *
 * @param headersFile - The file's text.
 * @returns Its rules, in the file's order.
 */
function headersFileRules(headersFile: string): HeadersFileRule[] {
  const rules: { path: string; line: number; headers: HeaderLine[] }[] = []
  // Each line, with its index for a change made in its place
  for (const [line, text] of headersFile.split('\n').entries()) {
    const content = text.trim()
    // A blank line and a comment are skipped: a rule written in a comment counts for nothing
    if (content === '' || content.startsWith('#')) {
      continue
    }
    // A path starts a rule
    if (PATH_LINE.test(content)) {
      rules.push({ path: content, line, headers: [] })
      continue
    }
    const separator = content.indexOf(':')
    const rule = rules.at(-1)
    // A header belongs to the rule above it; without a rule or a name it counts for nothing
    if (rule !== undefined && separator > 0) {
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
 * Tells whether a `_headers` file lets only the site itself frame a specimen page: one of its rules for the specimen
 * pages sends a Content-Security-Policy whose `frame-ancestors` is the site alone, as Netlify and Cloudflare read the
 * file ({@link headersFileRules}). A rule in a comment, a header under another path, or a rule for the specimen pages
 * without the policy does not count.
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
  return headersFileRules(headersFile).some(
    (rule) =>
      rule.path === SPECIMEN_PATH && rule.headers.some(letsOnlyTheSiteFrame),
  )
}

/**
 * Gives the text of a `_headers` file that lets only the site itself frame a specimen page. A file that does already
 * ({@link headersFileHasSpecimenFrameRule}) stays as it was; one with a rule for the specimen pages without it has
 * the policy put into that rule (the directive added to the rule's own policy, or a policy line under its headers);
 * any other gets the rule at its end. Every other line stays as it was.
 *
 * {@link addSpecimenFrameRule} calls it for the `_headers` Blume writes into a build.
 *
 * @param headersFile - The file's text.
 * @returns The file with the rule, as it was when it had it already.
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
  const rule = headersFileRules(headersFile).find(
    ({ path }) => path === SPECIMEN_PATH,
  )
  // Without a rule for the specimen pages, the whole rule goes at the end
  if (rule === undefined) {
    return `${headersFile.trimEnd()}\n${SPECIMEN_FRAME_LINES}`
  }
  const lines = headersFile.split('\n')
  const policy = rule.headers.find(isPolicy)
  // The rule's own policy gets the directive, in its line and with its indent
  if (policy !== undefined) {
    const indent = /^\s*/u.exec(lines[policy.line] ?? '')?.[0] ?? ''
    return lines
      .with(
        policy.line,
        `${indent}${policy.key}: ${policyWithFrameAncestorsSelf(policy.value)}`,
      )
      .join('\n')
  }
  // A rule without a policy gets one under its last header, indented as Blume writes it
  const lastLine = rule.headers.at(-1)?.line ?? rule.line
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
