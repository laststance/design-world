/**
 * The daily rebuild: asks Vercel for a new production build of `main`, so that what the site says of each source (seen
 * on a day, or seen over 180 days ago) is as of today and not as of the last merge. It writes nothing and builds
 * nothing itself: Vercel builds, and the Live workflow reads the site once that build is deployed.
 *
 * Run by the Rebuild workflow once a day (`pnpm rebuild:daily`), with the project's deploy hook in the environment as
 * `VERCEL_DEPLOY_HOOK`. Without the hook it asks nobody and says so.
 */
import { pathToFileURL } from 'node:url'

/** How a deploy hook of Vercel begins: the address is itself the secret, so it is sent nowhere else. */
const DEPLOY_HOOK_START = 'https://api.vercel.com/v1/integrations/deploy/'

/** What the daily rebuild does with the hook it was given: ask Vercel at that address, or ask nobody. */
type RebuildRequest =
  | { readonly kind: 'ask'; readonly address: string }
  | { readonly kind: 'no-hook'; readonly notice: string }

/**
 * Decides what the daily rebuild does with the deploy hook it was given: asks Vercel at that address, or, without a
 * hook, asks nobody and says what stays stale.
 *
 * The script's own run calls it with the environment's `VERCEL_DEPLOY_HOOK`.
 *
 * @param hook - The deploy hook's address, or nothing while the repository has no such secret.
 * @returns The address to ask, or the notice of a run without a hook.
 * @throws When the hook is an address that is no deploy hook of Vercel: a secret is sent to no other place.
 *
 * @example
 * ```ts
 * rebuildRequest(undefined).kind // => 'no-hook'
 * rebuildRequest('https://api.vercel.com/v1/integrations/deploy/prj_AbC123/dEf456').kind // => 'ask'
 * ```
 */
export function rebuildRequest(hook: string | undefined): RebuildRequest {
  const address = (hook ?? '').trim()
  // A repository without the secret gets an empty value
  if (address === '') {
    return {
      kind: 'no-hook',
      notice:
        'No deploy hook is set, so no rebuild was asked for: the states of the sources on the site stay as of the last merge to main. Make a deploy hook for the branch main in the Vercel project (Settings, Git, Deploy Hooks) and keep its address as the repository secret VERCEL_DEPLOY_HOOK.',
    }
  }
  // The address is a secret: it goes to Vercel's deploy hooks and nowhere else
  if (!address.startsWith(DEPLOY_HOOK_START)) {
    throw new Error(
      `The secret VERCEL_DEPLOY_HOOK is no deploy hook of Vercel (${DEPLOY_HOOK_START}…): nothing was sent to it.`,
    )
  }
  return { kind: 'ask', address }
}

/**
 * Asks Vercel for the rebuild, or says that no hook is set.
 *
 * @throws When the hook is no deploy hook, or Vercel does not take the request.
 */
async function askForRebuild(): Promise<void> {
  const request = rebuildRequest(process.env.VERCEL_DEPLOY_HOOK)
  // Without a hook the run says so as a warning of the workflow, and ends well: the owner sets the hook once
  if (request.kind === 'no-hook') {
    console.log(`::warning::${request.notice}`)
    return
  }
  const answer = await fetch(request.address, { method: 'POST' })
  // Vercel answers a hook it takes with 2xx
  if (!answer.ok) {
    throw new Error(
      `Vercel answered the deploy hook with ${answer.status}: no rebuild was started.`,
    )
  }
  console.log('Vercel was asked for a new production build of main.')
}

// Only as the script that was started: a test imports the module for its rules alone
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  askForRebuild().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
