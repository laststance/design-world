/**
 * The live check: asks the production site what it answers (its home page, its licence page, an address nobody wrote,
 * a specimen page's frame rule and the search meaning files), and fails on anything a reader, or the stage, would trip
 * over.
 *
 * Run it with `pnpm live`. The Live workflow runs it each time Vercel reports the production deployment of a commit of
 * `main` as done: no check of the repository's files can read what a host really serves. Vercel deploys `main` alone
 * (`git.deploymentEnabled` in `vercel.json`), so there is no other deployment to ask.
 */
import { parseArgs } from 'node:util'

import {
  LIVE_MEANING_FILES,
  PRODUCTION_ADDRESS,
  productionProblems,
} from './live-site.ts'
import type { LiveAnswer, LiveBinaryAnswer } from './live-site.ts'

/**
 * Asks an address for its answer, following no redirect.
 *
 * @param address - The address.
 * @returns The answer's status, its Content-Security-Policy and its body.
 */
async function answerOf(address: string): Promise<LiveAnswer> {
  const response = await fetch(address, { redirect: 'manual' })
  return {
    status: response.status,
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
 * Reads the production site and says what is wrong with it.
 *
 * @returns The problems; none when all is well.
 * @throws When the command line holds an argument (the check takes none), or the production site cannot be reached.
 */
async function liveProblems(): Promise<string[]> {
  // The check has one site to read and takes no argument: a word given by habit (`production`, `preview`) is refused
  parseArgs({ args: process.argv.slice(2), options: {}, strict: true })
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
