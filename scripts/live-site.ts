/** What an address of the deployed site answered, as far as the checks read it. */
export interface LiveAnswer {
  readonly status: number
  /** Where a redirect leads, or `null` without one. */
  readonly location: string | null
  /** The answer's Content-Security-Policy, or `null` without one. */
  readonly policy: string | null
  readonly body: string
}

/** The address of the production site. */
export const PRODUCTION_ADDRESS = 'https://design-world-two.vercel.app'

/** Where Vercel sends a reader of a protected deployment who is not signed in. */
const VERCEL_SIGN_IN = 'https://vercel.com/sso-api?'

/** The status of an answer that asks for a sign-in. */
const UNAUTHORIZED = 401

/** The status of a page that is there. */
const OK = 200

/** The status of an address that holds nothing. */
const NOT_FOUND = 404

/**
 * Says what is wrong with the production site as it answers: its home page and its licence page are there under their
 * titles, an address nobody wrote holds nothing, and a specimen page lets the site alone frame it.
 *
 * The live check calls it after each production deployment (`scripts/check-live-site.ts`).
 *
 * @param answers - What the home page, the licence page, an address nobody wrote and a specimen page's address
 * answered.
 * @returns One sentence for each thing that is wrong; none when all is well.
 *
 * @example
 * ```ts
 * productionProblems({ home, licence, missing, specimen }) // => []
 * ```
 */
export function productionProblems(answers: {
  readonly home: LiveAnswer
  readonly licence: LiveAnswer
  readonly missing: LiveAnswer
  readonly specimen: LiveAnswer
}): string[] {
  const { home, licence, missing, specimen } = answers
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
