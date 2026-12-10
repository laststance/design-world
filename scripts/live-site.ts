import { z } from 'zod'

import type { GitHubCli } from './pull-request-qa.ts'

/** What an address of the deployed site answered, as far as the checks read it. */
export interface LiveAnswer {
  readonly status: number
  /** Where a redirect leads, or `null` without one. */
  readonly location: string | null
  /** The answer's Content-Security-Policy, or `null` without one. */
  readonly policy: string | null
  readonly body: string
}

/** What a binary file's address on the deployed site answered, as far as the checks read it. */
export interface LiveBinaryAnswer {
  readonly status: number
  /** The raw bytes of the body. */
  readonly bytes: Uint8Array
}

/** The address of the production site. */
export const PRODUCTION_ADDRESS = 'https://design-world-two.vercel.app'

/** The paths of the search meaning files the dialog fetches, each with its wire-size budget in bytes. */
export const LIVE_MEANING_FILES = {
  english: {
    path: '/search-meaning.bin.gz',
    budgetBytes: 4_600_000,
  },
  japanese: {
    path: '/search-meaning-ja.bin.gz',
    budgetBytes: 4_400_000,
  },
} as const

/** Where Vercel sends a reader of a protected deployment who is not signed in. */
const VERCEL_SIGN_IN = 'https://vercel.com/sso-api?'

/** The status of an answer that asks for a sign-in. */
const UNAUTHORIZED = 401

/** The status of a page that is there. */
const OK = 200

/** The status of an address that holds nothing. */
const NOT_FOUND = 404

/** The first two bytes of a gzip stream (`1f 8b`). */
const GZIP_MAGIC_FIRST = 0x1f
const GZIP_MAGIC_SECOND = 0x8b

/** The header prefix of an unzipped meaning file (`DWSM1` or `DWSM2`) when a host undoes gzip encoding. */
const UNZIPPED_HEADERS = ['DWSM2', 'DWSM1'] as const

/**
 * Says whether a binary body starts with the gzip magic bytes or with an unzipped meaning file header.
 *
 * @param bytes - The raw body bytes.
 * @returns `true` when the bytes open with `1f 8b`, `DWSM2`, or `DWSM1`.
 */
function hasMeaningFileMagic(bytes: Uint8Array): boolean {
  // Gzip stream served as written by the build
  if (
    bytes.byteLength >= 2 &&
    bytes[0] === GZIP_MAGIC_FIRST &&
    bytes[1] === GZIP_MAGIC_SECOND
  ) {
    return true
  }
  // A host or CDN that undid the gzip encoding sends the raw DWSM header
  if (bytes.byteLength >= 5) {
    const prefix = new TextDecoder().decode(bytes.subarray(0, 5))
    return UNZIPPED_HEADERS.some((header) => header === prefix)
  }
  return false
}

/**
 * Says what is wrong with a deployed search meaning file: it must answer 200, be non-empty and within its byte budget,
 * and open with gzip magic bytes (`1f 8b`) or a meaning header (`DWSM2` / `DWSM1`).
 *
 * {@link productionProblems} calls it for each meaning file the search dialog fetches.
 *
 * @param path - The file's root-relative path, for diagnostic sentences.
 * @param answer - What the deployed site answered for that path.
 * @param budgetBytes - The largest byte length allowed.
 * @returns One sentence for each thing that is wrong; none when all is well.
 *
 * @example
 * ```ts
 * meaningFileProblems('/search-meaning.bin.gz', { status: 200, bytes: new Uint8Array([0x1f, 0x8b, 0x08]) }, 4_600_000) // => []
 * ```
 */
export function meaningFileProblems(
  path: string,
  answer: LiveBinaryAnswer,
  budgetBytes: number,
): string[] {
  const problems: string[] = []
  // The file must be served with HTTP 200
  if (answer.status !== OK) {
    problems.push(`${path} answered ${answer.status}, not 200.`)
    return problems
  }
  // An empty body cannot carry a meaning table
  if (answer.bytes.byteLength === 0) {
    problems.push(`${path} answered with an empty body.`)
    return problems
  }
  // The wire budget protects readers opening the search dialog on slow links
  if (answer.bytes.byteLength > budgetBytes) {
    problems.push(
      `${path} weighed ${answer.bytes.byteLength} bytes, over the ${budgetBytes}-byte budget.`,
    )
  }
  // A CDN rewrite or HTML fallback would break DecompressionStream in the dialog
  if (!hasMeaningFileMagic(answer.bytes)) {
    problems.push(
      `${path} did not start with gzip magic bytes (1f 8b) or DWSM2/DWSM1.`,
    )
  }
  return problems
}

/**
 * Says what is wrong with the production site as it answers: its home page and its licence page are there under their
 * titles, an address nobody wrote holds nothing, a specimen page lets the site alone frame it, and the search meaning
 * files are served within budget as valid gzip or meaning binaries.
 *
 * The live check calls it after each production deployment (`scripts/check-live-site.ts`).
 *
 * @param answers - What the home page, the licence page, an address nobody wrote, a specimen page's address and the
 * search meaning files answered.
 * @returns One sentence for each thing that is wrong; none when all is well.
 *
 * @example
 * ```ts
 * productionProblems({ home, licence, missing, specimen, meaning, japaneseMeaning }) // => []
 * ```
 */
export function productionProblems(answers: {
  readonly home: LiveAnswer
  readonly licence: LiveAnswer
  readonly missing: LiveAnswer
  readonly specimen: LiveAnswer
  readonly meaning: LiveBinaryAnswer
  readonly japaneseMeaning: LiveBinaryAnswer
}): string[] {
  const { home, licence, missing, specimen, meaning, japaneseMeaning } = answers
  const isHomeThere =
    home.status === OK && home.body.includes('<title>Design World</title>')
  const isLicenceThere =
    licence.status === OK &&
    licence.body.includes('<title>Licence - Design World</title>')
  const framesItself = /frame-ancestors\s+'self'/u.test(specimen.policy ?? '')
  return [
    isHomeThere
      ? null
      : `The home page answered ${home.status}, not 200 with the title "Design World".`,
    isLicenceThere
      ? null
      : `The licence page answered ${licence.status} without the title "Licence - Design World".`,
    missing.status === NOT_FOUND
      ? null
      : `An address nobody wrote answered ${missing.status}, not 404.`,
    framesItself
      ? null
      : `A specimen page came without \`frame-ancestors 'self'\` in its Content-Security-Policy (it had ${specimen.policy ?? 'none'}): the stage would be blank, or another site could frame the specimen.`,
    ...meaningFileProblems(
      LIVE_MEANING_FILES.english.path,
      meaning,
      LIVE_MEANING_FILES.english.budgetBytes,
    ),
    ...meaningFileProblems(
      LIVE_MEANING_FILES.japanese.path,
      japaneseMeaning,
      LIVE_MEANING_FILES.japanese.budgetBytes,
    ),
  ].filter((problem) => problem !== null)
}

/**
 * Says what is wrong with a preview as it answers a reader who is not signed in: it must send that reader to Vercel's
 * sign-in, since a preview is for the owner's team alone.
 *
 * The live check calls it after each preview deployment.
 *
 * @param address - The preview's address.
 * @param answer - What it answered, with no redirect followed.
 * @returns One sentence when the preview answers anyone; none when it asks for the sign-in.
 *
 * @example
 * ```ts
 * previewProblems('https://design-world-git-main-laststance.vercel.app/', { status: 302, location: 'https://vercel.com/sso-api?url=…', policy: null, body: '' }) // => []
 * ```
 */
export function previewProblems(address: string, answer: LiveAnswer): string[] {
  const asksForSignIn =
    answer.status === UNAUTHORIZED ||
    (answer.location?.startsWith(VERCEL_SIGN_IN) ?? false)
  // A preview behind the sign-in shows nothing to anyone else
  if (asksForSignIn) {
    return []
  }
  const answered =
    answer.location === null
      ? String(answer.status)
      : `${answer.status} to ${answer.location}`
  return [
    `${address} answered ${answered} to a reader who is not signed in: a preview is for the owner’s Vercel team alone. Turn on Vercel Authentication for the project’s previews (Settings, Deployment Protection).`,
  ]
}

/**
 * Says why a preview gave no answer at all, naming the branch and the address asked, so that a run that read nothing
 * says what it asked and not only `fetch failed`.
 *
 * The live check calls it when the request for a preview's address throws (the host does not exist, or the network
 * fails).
 *
 * @param branch - The branch whose preview was asked.
 * @param address - The address asked.
 * @param error - What the request threw: Node's `fetch` throws `fetch failed` with the network's reason as its cause.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * unreachablePreviewProblem('fix/x', 'https://design-world-git-fix-x-laststance.vercel.app/', new TypeError('fetch failed', { cause: new Error('getaddrinfo ENOTFOUND design-world-git-fix-x-laststance.vercel.app') }))
 * // => 'The preview of fix/x did not answer at https://design-world-git-fix-x-laststance.vercel.app/ (getaddrinfo ENOTFOUND design-world-git-fix-x-laststance.vercel.app).'
 * ```
 */
export function unreachablePreviewProblem(
  branch: string,
  address: string,
  error: unknown,
): string {
  // The network's own reason, which `fetch` keeps as the cause, says more than its "fetch failed"
  const reason =
    error instanceof Error && error.cause instanceof Error
      ? error.cause.message
      : String(error)
  return `The preview of ${branch} did not answer at ${address} (${reason}).`
}

/** The Vercel project of the site, the first word of every generated address of its deployments. */
const VERCEL_PROJECT = 'design-world'

/** The slug of the Vercel team that holds the project, the last word of a branch's address. */
const VERCEL_TEAM = 'laststance'

/** The GitHub login of the Vercel app, which comments on each pull request with the addresses of its preview. */
const VERCEL_BOT = 'vercel[bot]'

/** The longest label of a host name (RFC 1035): Vercel shortens a longer one, in a way its documentation does not give. */
const HOST_LABEL_MAX_CHARACTERS = 63

/** A host name: labels of letters, digits and hyphens, joined by dots. */
const HOST_NAME = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/u

/** The first line of Vercel's comment: `[vc]: #<signature>:<the comment's data, as base64 JSON>`. */
const VERCEL_COMMENT_DATA = /^\[vc\]: #[^:\s]*:(?<data>[A-Za-z0-9+/=]+)/u

/** The part of the data of Vercel's comment that names each project's preview of the branch. */
const VERCEL_COMMENT_PROJECTS = z.object({
  projects: z.array(
    z.object({ name: z.string(), previewUrl: z.string().nullish() }),
  ),
})

/** What GitHub lists for the pull requests of a branch, as far as the live check reads it. */
const BRANCH_PULL_REQUESTS = z.array(z.object({ number: z.int() }))

/** What GitHub lists for the comments of a pull request, page by page (`gh api --paginate --slurp`). */
const COMMENT_PAGES = z.array(
  z.array(
    z.object({
      user: z.object({ login: z.string() }).nullable(),
      body: z.string(),
    }),
  ),
)

/** Where the live check reads a branch's preview, or why it reads nothing. */
type PreviewLocation =
  | { readonly kind: 'found'; readonly address: string }
  | { readonly kind: 'not-found'; readonly problem: string }

/**
 * Reads the data of a comment of Vercel's, which is JSON in base64 on its first line.
 *
 * @param body - The comment's text.
 * @returns The data, or `null` when the comment holds none that parses.
 */
function vercelCommentData(body: string): unknown {
  const data = VERCEL_COMMENT_DATA.exec(body)?.groups?.data
  // A comment without the line holds no data
  if (data === undefined) {
    return null
  }
  // Vercel does not document the line, so a form it changes reads as no data rather than as a crash
  try {
    return JSON.parse(Buffer.from(data, 'base64').toString('utf8'))
  } catch {
    return null
  }
}

/**
 * Finds the address that Vercel's comment on a pull request names for the project's preview of the branch.
 *
 * @param comments - The pull request's comments.
 * @returns The address with its closing slash, or `null` when no comment of Vercel's names one.
 */
function addressNamedByVercel(
  comments: z.infer<typeof COMMENT_PAGES>[number],
): string | null {
  // The first comment of Vercel's that names the project's preview gives the address
  for (const comment of comments) {
    // Only the Vercel app's own comment is read: anyone can write the same line into a comment of a public repository
    if (comment.user?.login !== VERCEL_BOT) {
      continue
    }
    const data = VERCEL_COMMENT_PROJECTS.safeParse(
      vercelCommentData(comment.body),
    )
    const previewHost = data.success
      ? data.data.projects.find((project) => project.name === VERCEL_PROJECT)
          ?.previewUrl
      : null
    // The comment names this project's preview by a host name, and an empty or broken one names nothing
    if (typeof previewHost === 'string' && HOST_NAME.test(previewHost)) {
      return `https://${previewHost}/`
    }
  }
  return null
}

/**
 * Asks GitHub for the pull requests of a branch and finds the address that Vercel's comment on one of them names.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`.
 * @param branch - The branch's name.
 * @returns The address with its closing slash, or `null` when no comment of Vercel's names one.
 * @throws When GitHub does not answer ({@link GitHubCli}) or answers in a shape other than its lists of pull requests
 * and comments.
 */
function addressNamedOnPullRequests(
  gh: GitHubCli,
  repo: string,
  branch: string,
): string | null {
  const [owner = ''] = repo.split('/')
  const head = encodeURIComponent(`${owner}:${branch}`)
  const pullRequests = BRANCH_PULL_REQUESTS.parse(
    JSON.parse(gh(['api', `repos/${repo}/pulls?state=all&head=${head}`])),
  )
  // The newest pull request of the branch first, as GitHub lists them; a branch's address is the same in each
  for (const pullRequest of pullRequests) {
    const pages = COMMENT_PAGES.parse(
      JSON.parse(
        gh([
          'api',
          `repos/${repo}/issues/${pullRequest.number}/comments`,
          '--paginate',
          '--slurp',
        ]),
      ),
    )
    const named = addressNamedByVercel(pages.flat())
    // A pull request whose comments name the preview ends the search
    if (named !== null) {
      return named
    }
  }
  return null
}

/**
 * Finds where to read the preview of a branch: the address that Vercel names in its comment on a pull request of the
 * branch (the "Preview" link, where Vercel's documentation sends a reader for a branch's address), or else the address
 * Vercel's documentation gives a branch, `<project>-git-<branch>-<team>.vercel.app`, while its first label holds 63
 * characters or fewer. Vercel shortens a longer label and puts a hash in it by a rule its documentation does not give
 * (https://vercel.com/docs/deployments/generated-urls#truncation), so such a branch is found through the comment only.
 * A GitHub that does not answer leaves the second way, so a short branch is still read while GitHub is down.
 *
 * The live check calls it with the branch of the commit Vercel has just deployed, before it asks the preview anything.
 *
 * @param gh - The GitHub command line.
 * @param repo - The repository, `owner/name`.
 * @param branch - The branch's name.
 * @returns The address with its closing slash; or, when no address of Vercel's was found and the branch's own would be
 * too long, a sentence that names the branch, that address and why Vercel's was not found.
 *
 * @example
 * ```ts
 * previewLocationOf(gh, 'laststance/design-world', 'fix/cookie-dialog-placed-before-read')
 * // => { kind: 'found', address: 'https://design-world-git-fix-cookie-dialog-placed-bef-88cb6a-laststance.vercel.app/' }
 * ```
 */
export function previewLocationOf(
  gh: GitHubCli,
  repo: string,
  branch: string,
): PreviewLocation {
  let named: string | null
  let whyNotNamed = 'no pull request of the branch holds its comment'
  // GitHub that refuses or fails is a reason to fall back, which the sentence of a long branch names
  try {
    named = addressNamedOnPullRequests(gh, repo, branch)
  } catch (error) {
    named = null
    whyNotNamed = `GitHub did not answer: ${error instanceof Error ? error.message : String(error)}`
  }
  // Vercel's own word for the address comes before any address made from the branch's name
  if (named !== null) {
    return { kind: 'found', address: named }
  }
  const name = branch.toLowerCase().replaceAll(/[^a-z0-9]+/gu, '-')
  const label = `${VERCEL_PROJECT}-git-${name}-${VERCEL_TEAM}`
  const address = `https://${label}.vercel.app/`
  // A label that fits is the address as Vercel's documentation gives it
  if (label.length <= HOST_LABEL_MAX_CHARACTERS) {
    return { kind: 'found', address }
  }
  return {
    kind: 'not-found',
    problem: `No address that Vercel named was found for the preview of ${branch} (${whyNotNamed}), and ${address}, the address the branch's name makes, has a first label of ${label.length} characters: over ${HOST_LABEL_MAX_CHARACTERS}, Vercel shortens it by a rule its documentation does not give, so the preview was not read.`,
  }
}
