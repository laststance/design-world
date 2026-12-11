/** Milliseconds allowed for each request. */
const REQUEST_TIMEOUT_MS = 30_000

/** Milliseconds between two requests, so that a site is asked one page at a time and slowly. */
const PAUSE_MS = 300

/**
 * Fetches one address as text, with the address the answer came from once every redirect was followed, and fails on
 * any answer but 200.
 *
 * {@link textOf} calls it, and `scripts/check-japanese-names.ts`, whose check tells a page moved by its server from a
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
  const response = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (a check of copied words)' },
    redirect: 'follow',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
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
 * `scripts/make-namethatui-runs.ts` calls it for NameThatUI's index, and {@link withHtmlOf} for each page.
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
 * {@link withHtmlOf} calls it after each page, and `scripts/check-japanese-names.ts` after each page it asks for.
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
 * The two scripts that hash the runs of a site's pages call it: `scripts/make-namethatui-runs.ts` for NameThatUI's names
 * and `scripts/make-vocab-design-runs.ts` for the vocab.design pages the entries cite.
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
