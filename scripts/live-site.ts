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
 * Gives the address of a branch's preview on Vercel: the project, `git`, the branch's name in lowercase with every
 * character that is no letter or digit as a hyphen, and the team.
 *
 * The live check calls it with the branch of the commit Vercel has just deployed.
 *
 * @param branch - The branch's name.
 * @returns The preview's address, with its closing slash.
 *
 * @example
 * ```ts
 * previewAddress('feat/step-6') // => 'https://design-world-git-feat-step-6-laststance.vercel.app/'
 * ```
 */
export function previewAddress(branch: string): string {
  const name = branch.toLowerCase().replaceAll(/[^a-z0-9]+/gu, '-')
  return `https://design-world-git-${name}-laststance.vercel.app/`
}
