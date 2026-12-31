import { headLineOf } from '../../lib/head-line.ts'

import type { WorkedExample } from './home-view.ts'

/**
 * Shows one of the worked examples in place of the one the server drew: the site is static, so the page itself picks
 * another on each arrival (#1157). The still leaves its lazy loading only once it has the picked address, so that the
 * browser never fetches the server's still beside it.
 *
 * Its own source is the inline line right after the example's markup ({@link RANDOM_EXAMPLE_LINE}), so it reads nothing
 * from outside its body: the examples come from the JSON that stands before the markup ({@link examplesJson}).
 *
 * @param page - The page's document.
 *
 * @example
 * ```ts
 * showRandomExample(document) // the block reads "popup that blocks the page", Modal
 * ```
 */
export function showRandomExample(page: Document): void {
  const list = page.querySelector('[data-home-examples]')
  const examples: readonly WorkedExample[] = JSON.parse(
    list?.textContent ?? '[]',
  )
  const example = examples[Math.floor(Math.random() * examples.length)]
  const block = page.querySelector('[data-home-example]')
  const description = block?.querySelector('.home-example-description')
  const link = block?.querySelector('a')
  const name = block?.querySelector('.home-example-name')
  const still = block?.querySelector('img')
  // Without an example, or with a part of the block missing, the server's example stays whole
  if (!example || !description || !link || !name || !still) {
    return
  }
  description.textContent = `"${example.description}"`
  link.setAttribute('href', example.address)
  name.textContent = example.name
  still.setAttribute('src', example.still)
  still.setAttribute('loading', 'eager')
}

/**
 * The inline script right after the example's markup in `HomePage.astro`: {@link showRandomExample} applied to the page
 * as the parser reaches it, before the browser paints the example. A module script would run after the first paint. It
 * is short and holds no data: a browser on a slow line draws the markup before it, and shows the server's example, for
 * as long as the script itself is still on its way.
 */
export const RANDOM_EXAMPLE_LINE = headLineOf(showRandomExample.toString())

/**
 * Writes the examples as the JSON that stands before the example's markup, so that all of it has come by the time the
 * browser can draw the example.
 *
 * `HomePage.astro` calls it while the page builds.
 *
 * @param examples - The examples to pick from.
 * @returns The JSON. A `<` in a word of the catalog is escaped, so that no phrase can end the script element early.
 *
 * @example
 * ```ts
 * examplesJson([]) // => '[]'
 * ```
 */
export function examplesJson(examples: readonly WorkedExample[]): string {
  return JSON.stringify(examples).replaceAll('<', String.raw`\u003c`)
}
