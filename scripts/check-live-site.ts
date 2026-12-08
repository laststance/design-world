/**
 * The live check: asks the deployed site what it answers, and fails on anything a reader, or the stage, would trip
 * over. `production` reads the production site (its home page, its licence page, an address nobody wrote, a specimen
 * page's frame rule); `preview <branch>` reads the preview of a branch, which must ask for a sign-in.
 *
 * Run it with `pnpm live production` or `pnpm live preview <branch>`. The Live workflow runs it each time Vercel
 * reports a deployment as done: no check of the repository's files can read what a host really serves.
 */
import {
  LIVE_MEANING_FILES,
  previewAddress,
  previewProblems,
  PRODUCTION_ADDRESS,
  productionProblems,
} from './live-site.ts'
import type { LiveAnswer, LiveBinaryAnswer } from './live-site.ts'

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
 * Reads the production site, or the preview of the branch given, and says what is wrong with it.
 *
 * @returns The problems; none when all is well.
 * @throws When the site cannot be reached at all.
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
  const address = previewAddress(branch)
  const meaningAddress = `${address}${LIVE_MEANING_FILES.english.path.slice(1)}`
  const japaneseMeaningAddress = `${address}${LIVE_MEANING_FILES.japanese.path.slice(1)}`
  return [
    ...previewProblems(address, await answerOf(address)),
    ...previewProblems(meaningAddress, await answerOf(meaningAddress)),
    ...previewProblems(
      japaneseMeaningAddress,
      await answerOf(japaneseMeaningAddress),
    ),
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
