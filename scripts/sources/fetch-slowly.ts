import { isBehindKnownBotWall } from '../../lib/source-links.ts'

/** Milliseconds allowed for each request. */
const REQUEST_TIMEOUT_MS = 30_000

/** Milliseconds between two requests, so that a site is asked one page at a time and slowly. */
const PAUSE_MS = 300

/**
 * Asks for one address, one way for every script of this module: redirects followed, a user agent that says what asks,
 * and a time limit.
 *
 * @param url - The address.
 * @returns The answer, its body not yet read.
 * @throws When no answer comes within {@link REQUEST_TIMEOUT_MS}.
 */
async function responseOf(url: string): Promise<Response> {
  return fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (a check of copied words)' },
    redirect: 'follow',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
}

/**
 * Fetches one address as text, with the address the answer came from once every redirect was followed, and fails on
 * any answer but 200.
 *
 * {@link textOf} calls it, and `scripts/sources/check-japanese-names.ts`, whose check tells a page moved by its server from a
 * page served under another page's name.
 *
 * @param url - The address.
 * @returns The text of the answer and the address that served it.
 * @throws When the answer is not 200, or none comes within {@link REQUEST_TIMEOUT_MS}.
 *
 * @example
 * ```ts
 * await servedTextOf('https://developer.mozilla.org/ja/docs/Web/CSS/position')
 * // => { text: '<!doctype html>…', served: 'https://developer.mozilla.org/ja/docs/Web/CSS/Reference/Properties/position' }
 * ```
 */
export async function servedTextOf(
  url: string,
): Promise<{ readonly text: string; readonly served: string }> {
  const response = await responseOf(url)
  // Any other answer is no page to read
  if (response.status !== 200) {
    throw new Error(`${url} answered ${response.status}.`)
  }
  // An answer that names no address came from the address asked
  return { text: await response.text(), served: response.url || url }
}

/**
 * Fetches one address as text, and fails on any answer but 200.
 *
 * `scripts/sources/make-namethatui-runs.ts` calls it for NameThatUI's index, and {@link withHtmlOf} for each page.
 *
 * @param url - The address.
 * @returns The text of the answer.
 * @throws When the answer is not 200, or none comes within {@link REQUEST_TIMEOUT_MS} ({@link servedTextOf}).
 *
 * @example
 * ```ts
 * await textOf('https://namethatui.com/llms.txt') // => '# Name That UI …'
 * ```
 */
export async function textOf(url: string): Promise<string> {
  return (await servedTextOf(url)).text
}

/**
 * Waits the pause between two requests, so that a site is asked one page at a time and slowly.
 *
 * {@link withHtmlOf} calls it after each page, and `scripts/sources/check-japanese-names.ts` after each page it asks for.
 *
 * @returns A promise that settles after {@link PAUSE_MS}.
 *
 * @example
 * ```ts
 * await pauseBetweenPages()
 * ```
 */
export async function pauseBetweenPages(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, PAUSE_MS)
  })
}

/**
 * Fetches the page of each item one at a time, with a pause between two, and hands each item back with its page's HTML.
 *
 * The two scripts that hash the runs of a site's pages call it: `scripts/sources/make-namethatui-runs.ts` for NameThatUI's names
 * and `scripts/sources/make-vocab-design-runs.ts` for the vocab.design pages the entries cite.
 *
 * @param items - The items, each with the address of its page.
 * @returns The same items in the same order, each with the HTML of its page.
 * @throws When a page does not answer 200 ({@link textOf}).
 *
 * @example
 * ```ts
 * await withHtmlOf([{ url: 'https://vocab.design/chip' }]) // => [{ url: 'https://vocab.design/chip', html: '<!doctype html>…' }]
 * ```
 */
export async function withHtmlOf<Item extends { readonly url: string }>(
  items: readonly Item[],
): Promise<(Item & { readonly html: string })[]> {
  const pages: (Item & { readonly html: string })[] = []
  // One page at a time, with a pause between two
  for (const item of items) {
    pages.push({ ...item, html: await textOf(item.url) })
    await pauseBetweenPages()
  }
  return pages
}

/** How many times a page that gave a passing answer (408, 429, 5xx) or none at all is asked again, as the link check does. */
const RETRIES = 2

/**
 * Tells a passing answer, which a second ask may not give, from a lasting one.
 *
 * @param status - The answer's HTTP status.
 * @returns Whether the status is 408, 429 or 5xx.
 */
function isPassingStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500
}

/**
 * Asks for one address until the answer is a lasting one, at most {@link RETRIES} times more, with a pause between two
 * asks, so that one passing failure among the hundreds of pages of a weekly check names no page wrongly.
 *
 * @param url - The address.
 * @returns The first lasting answer, or the last answer once the asks are spent.
 * @throws When no answer comes on the last ask.
 */
async function lastingResponseOf(url: string): Promise<Response> {
  // Each ask but the last goes again after a pause on a passing answer or none
  for (let ask = 0; ask < RETRIES; ask += 1) {
    const response = await responseOf(url).catch(() => undefined)
    // A lasting answer ends the asking
    if (response !== undefined && !isPassingStatus(response.status)) {
      return response
    }
    await response?.body?.cancel()
    await pauseBetweenPages()
  }
  return responseOf(url)
}

/**
 * Fetches one address as text unless the bot wall of a host that the link check names answered in its place
 * ({@link isBehindKnownBotWall}), and fails on any other answer but 200.
 *
 * {@link withHtmlUnlessWalledOf} calls it for each page, and `scripts/sources/make-namethatui-runs.ts` under `--check` for
 * NameThatUI's index, which the weekly runner may not read.
 *
 * @param url - The address.
 * @returns The text of the answer, or `undefined` when a known wall answered.
 * @throws When the answer is neither 200 nor a known wall, or none comes within {@link REQUEST_TIMEOUT_MS}.
 *
 * @example
 * ```ts
 * await textUnlessWalledOf('https://namethatui.com/llms.txt') // => undefined on a runner that Cloudflare challenges
 * ```
 */
export async function textUnlessWalledOf(
  url: string,
): Promise<string | undefined> {
  const response = await lastingResponseOf(url)
  const wall = {
    status: response.status,
    cfMitigated: response.headers.get('cf-mitigated'),
    wafAction: response.headers.get('x-amzn-waf-action'),
  }
  // A known wall's answer is no page and no failure: the caller names it as not read
  if (isBehindKnownBotWall(url, wall)) {
    await response.body?.cancel()
    return undefined
  }
  // Any other answer is no page to read
  if (response.status !== 200) {
    throw new Error(`${url} answered ${response.status}.`)
  }
  return response.text()
}

/**
 * Fetches the page of each item one at a time, with a pause between two, as {@link withHtmlOf} does, and sets apart the
 * pages that a known bot wall kept away.
 *
 * The two scripts that hash a site's pages call it under `--check`, on the weekly Source links run (#606).
 *
 * @param items - The items, each with the address of its page.
 * @returns The items whose page was read, each with its HTML, and the addresses a wall kept away.
 * @throws When a page answers neither 200 nor a known wall ({@link textUnlessWalledOf}).
 *
 * @example
 * ```ts
 * await withHtmlUnlessWalledOf([{ url: 'https://vocab.design/chip' }])
 * // => { pages: [{ url: 'https://vocab.design/chip', html: '<!doctype html>…' }], unread: new Set() }
 * ```
 */
export async function withHtmlUnlessWalledOf<
  Item extends { readonly url: string },
>(
  items: readonly Item[],
): Promise<{
  readonly pages: (Item & { readonly html: string })[]
  readonly unread: Set<string>
}> {
  const pages: (Item & { readonly html: string })[] = []
  const unread = new Set<string>()
  // One page at a time, with a pause between two
  for (const item of items) {
    const html = await textUnlessWalledOf(item.url)
    // A page behind a known wall is set apart, and every other joins the pages read
    if (html === undefined) {
      unread.add(item.url)
    } else {
      pages.push({ ...item, html })
    }
    await pauseBetweenPages()
  }
  return { pages, unread }
}
