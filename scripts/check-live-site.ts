/**
 * The live check: asks the deployed site what it answers, and fails on anything a reader, or the stage, would trip
 * over. `production` reads the production site (its home page, its licence page, an address nobody wrote, a specimen
 * page's frame rule); `preview <branch>` reads the preview of a branch, which must ask for a sign-in, at the address
 * Vercel's comment on a pull request of the branch names ({@link previewLocationOf}).
 *
 * Run it with `pnpm live production` or `pnpm live preview <branch>` (the second asks GitHub through `gh`, with
 * `GH_TOKEN` or its own login). The Live workflow runs it each time Vercel reports a deployment as done: no check of
 * the repository's files can read what a host really serves.
 */
import { runGitHubCli } from './github-cli.ts'
import {
  LIVE_MEANING_FILES,
  previewLocationOf,
  previewProblems,
  PRODUCTION_ADDRESS,
  productionProblems,
  unreachablePreviewProblem,
} from './live-site.ts'
import type { LiveAnswer, LiveBinaryAnswer } from './live-site.ts'
import { repositoryOf } from './pull-request-qa.ts'

/**
 * Asks an address for its answer, following no redirect.
 *
 * @param address - The address.
 * @returns The answer's status, where it redirects to, its Content-Security-Policy and its body.
 */
async function answerOf(address: string): Promise<LiveAnswer> {
  const response = await fetch(address, { redirect: 'manual' })
  return {
    status: response.status,
    location: response.headers.get('location'),
    policy: response.headers.get('content-security-policy'),
    body: await response.text(),
  }
}

/**
 * Asks an address for its raw binary body, following no redirect.
 *
 * @param address - The address.
 * @returns The answer's status and raw body bytes.
 */
async function binaryAnswerOf(address: string): Promise<LiveBinaryAnswer> {
  const response = await fetch(address, { redirect: 'manual' })
  return {
    status: response.status,
    bytes: new Uint8Array(await response.arrayBuffer()),
  }
}

/**
 * Asks an address of a branch's preview and says what is wrong with its answer, or that it gave none.
 *
 * @param branch - The branch whose preview it is.
 * @param address - The address.
 * @returns The problems; none when the address asks a reader who is not signed in to sign in.
 */
async function previewProblemsAt(
  branch: string,
  address: string,
): Promise<string[]> {
  // A host that does not exist, or a network that fails, throws: the run says which branch and which address
  try {
    return previewProblems(address, await answerOf(address))
  } catch (error) {
    return [unreachablePreviewProblem(branch, address, error)]
  }
}

/**
 * Reads the production site, or the preview of the branch given, and says what is wrong with it.
 *
 * @returns The problems; none when all is well.
 * @throws When the production site cannot be reached at all, or GitHub does not answer for a preview.
 */
async function liveProblems(): Promise<string[]> {
  const [kind, branch = ''] = process.argv.slice(2)
  // The production site, at its own address
  if (kind === 'production') {
    return productionProblems({
      home: await answerOf(`${PRODUCTION_ADDRESS}/`),
      licence: await answerOf(`${PRODUCTION_ADDRESS}/licence`),
      missing: await answerOf(`${PRODUCTION_ADDRESS}/an-address-nobody-wrote`),
      specimen: await answerOf(`${PRODUCTION_ADDRESS}/specimens/a-variant`),
      meaning: await binaryAnswerOf(
        `${PRODUCTION_ADDRESS}${LIVE_MEANING_FILES.english.path}`,
      ),
      japaneseMeaning: await binaryAnswerOf(
        `${PRODUCTION_ADDRESS}${LIVE_MEANING_FILES.japanese.path}`,
      ),
    })
  }
  const location = previewLocationOf(
    runGitHubCli,
    repositoryOf(process.env.GITHUB_REPOSITORY, runGitHubCli),
    branch,
  )
  // No address to ask: the run says why, and fails
  if (location.kind === 'not-found') {
    return [location.problem]
  }
  const { address } = location
  const meaningAddress = `${address}${LIVE_MEANING_FILES.english.path.slice(1)}`
  const japaneseMeaningAddress = `${address}${LIVE_MEANING_FILES.japanese.path.slice(1)}`
  return [
    ...(await previewProblemsAt(branch, address)),
    ...(await previewProblemsAt(branch, meaningAddress)),
    ...(await previewProblemsAt(branch, japaneseMeaningAddress)),
  ]
}

liveProblems()
  .then((problems) => {
    // Each problem on a line of its own; a site with none says so
    console.log(
      problems.length === 0
        ? 'The live site answers as it should.'
        : problems.join('\n'),
    )
    process.exitCode = problems.length === 0 ? 0 : 1
  })
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
